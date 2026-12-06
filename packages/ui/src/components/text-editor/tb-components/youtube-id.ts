const HOSTS = new Set([
	'youtube.com',
	'www.youtube.com',
	'm.youtube.com',
	'youtu.be',
	'youtube-nocookie.com',
	'www.youtube-nocookie.com',
]);
const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Parses "90", "90s", "1m30s", "1h2m3s" into seconds. */
const parseTime = (raw: string | null): number => {
	if (!raw) return 0;
	if (/^\d+$/.test(raw)) return Number(raw);
	const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(raw);
	if (!m || !(m[1] || m[2] || m[3])) return 0;
	return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
};

export const parseYoutubeId = (
	input: string,
): { id: string; start: number } | null => {
	let url: URL;
	try {
		url = new URL(input.trim());
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	if (url.username || url.password) return null;
	const host = url.hostname.toLowerCase();
	if (!HOSTS.has(host)) return null;

	const parts = url.pathname.split('/').filter(Boolean);
	let id: string | undefined;
	if (host === 'youtu.be') {
		id = parts[0];
	} else if (parts[0] === 'watch') {
		id = url.searchParams.get('v') ?? undefined;
	} else if (parts[0] === 'shorts' || parts[0] === 'embed') {
		id = parts[1];
	}
	if (!id || !ID_RE.test(id)) return null;

	const start = parseTime(
		url.searchParams.get('t') ?? url.searchParams.get('start'),
	);
	return { id, start };
};
