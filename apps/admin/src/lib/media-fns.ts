/**
 * Media library backend: images live in one R2 bucket, indexed by the `media`
 * table. Both apps bind it as `MEDIA` and serve it at `/media/<key>`.
 *
 * One-time setup (per Cloudflare account):
 *   bunx wrangler r2 bucket create morgan-wrestling-media
 * `wrangler dev` / the Vite Cloudflare plugin simulate R2 locally, so no bucket
 * is needed for development. Then apply the migration to Turso (`db:migrate`).
 *
 * `MEDIA_CAP_BYTES` (optional Worker var) overrides the storage cap.
 */

import { env as workerEnv } from 'cloudflare:workers';
import { eq, like, or, sql } from '@morgan-wrestling/db/sql';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { getDb, media, settings, teamPages, teams } from '#/db';
import { requirePermission } from './auth-fns';

/** Default cap, safely under the R2 free tier (10 GB). */
export const MEDIA_CAP_BYTES = 8 * 1024 ** 3;
export const MEDIA_MAX_FILE_BYTES = 10 * 1024 * 1024;

const capBytes = () => {
	const override = Number(workerEnv.MEDIA_CAP_BYTES);
	return Number.isFinite(override) && override > 0 ? override : MEDIA_CAP_BYTES;
};

type DetectedType = {
	contentType: string;
	ext: 'jpg' | 'png' | 'webp' | 'gif';
};

/** The real type from magic bytes; the declared type is never trusted. */
const sniffImage = (b: Uint8Array): DetectedType | null => {
	const ascii = (start: number, len: number) =>
		String.fromCharCode(...b.slice(start, start + len));
	if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
		return { contentType: 'image/jpeg', ext: 'jpg' };
	if (
		b.length >= 8 &&
		[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)
	)
		return { contentType: 'image/png', ext: 'png' };
	if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP')
		return { contentType: 'image/webp', ext: 'webp' };
	if (b.length >= 6 && (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a'))
		return { contentType: 'image/gif', ext: 'gif' };
	return null;
};

const toHex = (buffer: ArrayBuffer) =>
	Array.from(new Uint8Array(buffer), (v) =>
		v.toString(16).padStart(2, '0'),
	).join('');

type MediaRow = typeof media.$inferSelect;
const toItem = (row: MediaRow) => ({
	id: row.id,
	key: row.key,
	url: `/media/${row.key}`,
	filename: row.filename,
	contentType: row.contentType,
	size: row.size,
	width: row.width,
	height: row.height,
	alt: row.alt,
	createdAt: (row.createdAt ?? new Date(0)).toISOString(),
});
export type MediaItemDto = ReturnType<typeof toItem>;

const usedBytes = async (db: ReturnType<typeof getDb>) => {
	const [row] = await db
		.select({ total: sql<number>`coalesce(sum(${media.size}), 0)` })
		.from(media);
	return Number(row?.total ?? 0);
};

export const listMedia = createServerFn({ method: 'GET' }).handler(async () => {
	await requirePermission({ media: ['list'] });
	const db = getDb();
	const rows = await db
		.select()
		.from(media)
		.orderBy(sql`${media.createdAt} desc, ${media.id}`);
	return {
		items: rows.map(toItem),
		usage: { usedBytes: await usedBytes(db), capBytes: capBytes() },
	};
});

export const uploadMedia = createServerFn({ method: 'POST' })
	.validator((data: unknown) => {
		if (!(data instanceof FormData)) throw new Error('Expected form data');
		const file = data.get('file');
		if (!(file instanceof File)) throw new Error('Missing file');
		const dim = (name: string) => {
			const n = Number(data.get(name));
			if (!Number.isInteger(n) || n < 1 || n > 20000)
				throw new Error(`Invalid ${name}`);
			return n;
		};
		return { file, width: dim('width'), height: dim('height') };
	})
	.handler(async ({ data }) => {
		const session = await requirePermission({ media: ['create'] });
		const { file, width, height } = data;

		if (file.size > MEDIA_MAX_FILE_BYTES)
			throw new Error('Image is larger than 10 MB');
		const bytes = new Uint8Array(await file.arrayBuffer());
		if (bytes.length > MEDIA_MAX_FILE_BYTES)
			throw new Error('Image is larger than 10 MB');
		const type = sniffImage(bytes);
		if (!type)
			throw new Error('Only JPEG, PNG, WebP and GIF images are allowed');

		const key = `${toHex(await crypto.subtle.digest('SHA-256', bytes))}.${type.ext}`;
		const db = getDb();

		const [existing] = await db.select().from(media).where(eq(media.key, key));
		if (existing) return toItem(existing);

		if ((await usedBytes(db)) + bytes.length > capBytes())
			throw new Error('The media library is full');

		// Object first, row second: a failed put leaves nothing, and a failed insert
		// is rolled back by deleting the object, so a row never points at nothing.
		await workerEnv.MEDIA.put(key, bytes, {
			httpMetadata: { contentType: type.contentType },
		});
		try {
			const [row] = await db
				.insert(media)
				.values({
					id: crypto.randomUUID(),
					key,
					filename: file.name.slice(0, 200) || `image.${type.ext}`,
					contentType: type.contentType,
					size: bytes.length,
					width,
					height,
					createdBy: session.user.id,
					updatedBy: session.user.id,
				})
				.returning();
			return toItem(row);
		} catch (error) {
			// A concurrent identical upload may have inserted the row first; its
			// object is the same bytes at the same key, so keep it in that case.
			const [raced] = await db.select().from(media).where(eq(media.key, key));
			if (raced) return toItem(raced);
			await workerEnv.MEDIA.delete(key).catch(() => {});
			throw error;
		}
	});

export const updateMediaAlt = createServerFn({ method: 'POST' })
	.validator(z.object({ id: z.string().min(1), alt: z.string().max(500) }))
	.handler(async ({ data }) => {
		const session = await requirePermission({ media: ['update'] });
		const [row] = await getDb()
			.update(media)
			.set({ alt: data.alt, updatedBy: session.user.id, updatedAt: new Date() })
			.where(eq(media.id, data.id))
			.returning();
		if (!row) throw new Error('Image not found');
		return toItem(row);
	});

type MediaReference = { label: string; href: string };

/** Substring search across every stored document that can embed an image. */
const findUsage = async (key: string): Promise<MediaReference[]> => {
	const db = getDb();
	const needle = `%${key}%`;
	const refs: MediaReference[] = [];

	const [home] = await db
		.select({ id: settings.id })
		.from(settings)
		.where(
			or(
				like(settings.homeContent, needle),
				like(settings.homeContentMetadata, needle),
			),
		);
	if (home) refs.push({ label: 'Home page', href: '/home-page' });

	const teamRows = await db
		.select({ id: teams.id, name: teams.name })
		.from(teams)
		.where(
			or(
				like(teams.homeContent, needle),
				like(teams.homeContentMetadata, needle),
			),
		);
	for (const t of teamRows)
		refs.push({ label: `Team: ${t.name}`, href: `/teams/${t.id}` });

	const pageRows = await db
		.select({
			id: teamPages.id,
			teamId: teamPages.teamId,
			title: teamPages.title,
			teamName: teams.name,
		})
		.from(teamPages)
		.innerJoin(teams, eq(teams.id, teamPages.teamId))
		.where(
			or(
				like(teamPages.content, needle),
				like(teamPages.contentMetadata, needle),
			),
		);
	for (const p of pageRows)
		refs.push({
			label: `${p.teamName}: ${p.title}`,
			href: `/teams/${p.teamId}/pages/${p.id}`,
		});

	return refs;
};

export const deleteMedia = createServerFn({ method: 'POST' })
	.validator(z.object({ id: z.string().min(1), force: z.boolean().optional() }))
	.handler(
		async ({
			data,
		}): Promise<
			{ deleted: true } | { deleted: false; inUse: MediaReference[] }
		> => {
			await requirePermission({ media: ['delete'] });
			const db = getDb();
			const [row] = await db.select().from(media).where(eq(media.id, data.id));
			if (!row) return { deleted: true };

			if (!data.force) {
				const inUse = await findUsage(row.key);
				if (inUse.length > 0) return { deleted: false, inUse };
			}

			// Object first: if it fails the row survives and the delete can be retried;
			// the reverse order could orphan an object nothing references.
			await workerEnv.MEDIA.delete(row.key);
			await db.delete(media).where(eq(media.id, row.id));
			return { deleted: true };
		},
	);
