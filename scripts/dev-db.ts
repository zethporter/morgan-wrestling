#!/usr/bin/env bun
/**
 * Starts/stops the two local libsql servers (auth :8081, app :8080).
 *
 *   bun scripts/dev-db.ts up | down | status | reset
 *
 * Runtime, first match wins: `sqld` on PATH, rootless `podman`, `docker`.
 * (`turso dev` is just a wrapper around `sqld`, so it needs the same binary.)
 * Data persists in `.local/<name>/`; `reset` deletes only that directory.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DATABASES, type DbName, LOCAL_DIR } from './local-db';

const IMAGE =
	process.env.LIBSQL_IMAGE ?? 'ghcr.io/tursodatabase/libsql-server:latest';
const NAMES = Object.keys(DATABASES) as DbName[];

type Runtime = 'sqld' | 'podman' | 'docker';

const has = (bin: string, args: string[] = ['--version']) =>
	spawnSync(bin, args, { stdio: 'ignore' }).status === 0;

function pickRuntime(): Runtime {
	if (has('sqld')) return 'sqld';
	// `podman info` / `docker info` also prove the daemon/socket is reachable,
	// which `--version` alone does not.
	if (has('podman', ['info'])) return 'podman';
	if (has('docker', ['info'])) return 'docker';
	throw new Error(
		'No libsql runtime found. Install one of: `sqld`, rootless `podman`, or a usable `docker`.',
	);
}

const sh = (bin: string, args: string[]) =>
	spawnSync(bin, args, { encoding: 'utf8' });

async function healthy(port: number) {
	try {
		const res = await fetch(`http://127.0.0.1:${port}/health`);
		return res.ok;
	} catch {
		return false;
	}
}

async function waitHealthy(name: DbName, timeoutMs = 30_000) {
	const { port } = DATABASES[name];
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (await healthy(port)) return;
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`${name} database did not become healthy on :${port}`);
}

async function up() {
	const runtime = pickRuntime();
	mkdirSync(LOCAL_DIR, { recursive: true });

	for (const name of NAMES) {
		const { container, port } = DATABASES[name];
		if (await healthy(port)) {
			console.log(`${name}: already running on :${port}`);
			continue;
		}
		const dataDir = join(LOCAL_DIR, name);
		mkdirSync(dataDir, { recursive: true });

		if (runtime === 'sqld') {
			// Detached so it outlives this script; stop it with `down` (pkill by
			// its unique db path).
			spawn(
				'sqld',
				['--db-path', join(dataDir, 'data.sqld'), '--http-listen-addr', `127.0.0.1:${port}`],
				{ detached: true, stdio: 'ignore' },
			).unref();
		} else {
			sh(runtime, ['rm', '-f', container]); // clear a stopped leftover
			const r = sh(runtime, [
				'run',
				'-d',
				'--name',
				container,
				'-p',
				`127.0.0.1:${port}:8080`,
				// :Z relabels for SELinux; harmless elsewhere.
				'-v',
				`${dataDir}:/var/lib/sqld:Z`,
				IMAGE,
			]);
			if (r.status !== 0) {
				throw new Error(`Failed to start ${name}: ${r.stderr || r.stdout}`);
			}
		}
		await waitHealthy(name);
		console.log(`${name}: started on :${port}  (${runtime})`);
	}
}

function down() {
	const runtime = pickRuntime();
	for (const name of NAMES) {
		const { container } = DATABASES[name];
		if (runtime === 'sqld') {
			sh('pkill', ['-f', join(LOCAL_DIR, name, 'data.sqld')]);
		} else {
			sh(runtime, ['rm', '-f', container]);
		}
		console.log(`${name}: stopped`);
	}
}

async function status() {
	for (const name of NAMES) {
		const { port } = DATABASES[name];
		console.log(`${name}: ${(await healthy(port)) ? 'up' : 'down'} (:${port})`);
	}
}

async function reset() {
	down();
	// Only ever the gitignored local data directory.
	try {
		rmSync(LOCAL_DIR, { recursive: true, force: true });
	} catch (e) {
		// Data written by a container user mapped to a subuid: remove it from
		// inside the user namespace instead.
		if (pickRuntime() !== 'podman') throw e;
		const r = sh('podman', ['unshare', 'rm', '-rf', LOCAL_DIR]);
		if (r.status !== 0) throw e;
	}
	console.log('removed .local/');
	await up();
}

const commands = { up, down, status, reset } as const;
const cmd = process.argv[2] as keyof typeof commands | undefined;
if (!cmd || !(cmd in commands)) {
	console.error('usage: bun scripts/dev-db.ts up | down | status | reset');
	process.exit(1);
}
try {
	await commands[cmd]();
} catch (e) {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
}
