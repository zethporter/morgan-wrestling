/**
 * "Ada Admin" -> "AA"; "Gus Guest (pending)" -> "GG". Words that don't start
 * with a letter or digit (e.g. "(pending)", "-") are ignored. Falls back to the
 * email's first letter, then "?".
 */
export function initials(name?: string | null, email?: string | null) {
	const words = (name ?? '')
		.split(/\s+/)
		.filter((w) => /^[\p{L}\p{N}]/u.test(w));
	if (words.length > 1) {
		return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
	}
	if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
	return (email?.[0] ?? '?').toUpperCase();
}
