import { env } from 'cloudflare:workers';
import { createFileRoute } from '@tanstack/react-router';

const KEY_PATTERN = /^[a-f0-9]{64}\.(jpg|png|webp|gif)$/;

/**
 * Serves an uploaded image straight from the R2 bucket. Public on purpose:
 * images are site content. Keys are content hashes, so a response never
 * changes and can be cached forever. The strict key pattern means nothing but
 * a hash plus a known extension ever reaches the bucket (no listing, no
 * traversal).
 */
export const Route = createFileRoute('/media/$key')({
	server: {
		handlers: {
			GET: async ({ request, params }) => {
				if (!KEY_PATTERN.test(params.key)) {
					return new Response('Not found', { status: 404 });
				}
				const object = await env.MEDIA.get(params.key);
				if (!object) return new Response('Not found', { status: 404 });

				const headers = new Headers({
					'content-type':
						object.httpMetadata?.contentType ?? 'application/octet-stream',
					'cache-control': 'public, max-age=31536000, immutable',
					'x-content-type-options': 'nosniff',
					'content-disposition': 'inline',
					etag: object.httpEtag,
				});

				const ifNoneMatch = request.headers.get('if-none-match');
				if (
					ifNoneMatch
						?.split(',')
						.some((tag) => tag.trim().replace(/^W\//, '') === object.httpEtag)
				) {
					headers.delete('content-type');
					return new Response(null, { status: 304, headers });
				}
				return new Response(object.body, { headers });
			},
		},
	},
});
