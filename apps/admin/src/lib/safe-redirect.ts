/**
 * Where to send someone after they log in or sign up. The `redirect` search
 * param is attacker-controllable (`/log-in?redirect=https://evil.example`), so
 * only same-site paths are honoured; anything else falls back to the dashboard.
 */
export const safeRedirect = (target: string | undefined): string =>
	target?.startsWith('/') && !target.startsWith('//') && !target.includes('\\')
		? target
		: '/';
