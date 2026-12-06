import { createFileRoute, redirect } from '@tanstack/react-router';
import { MediaLibrary } from '#/components/media/media-library';
import { checkPermission } from '#/lib/auth-fns';
import { mediaQueryOptions } from '#/lib/media-opts';

export const Route = createFileRoute('/_protected/_layout/images')({
	beforeLoad: async () => {
		const canListMedia = await checkPermission({ data: { media: ['list'] } });
		if (!canListMedia) {
			throw redirect({ to: '/' });
		}
	},
	// Awaited so the server renders the same state the client hydrates; a
	// fire-and-forget prefetch makes SSR output (skeleton) differ from the
	// client's (data) and React throws away the server HTML.
	loader: async ({ context }) => {
		await context.queryClient
			.ensureQueryData(mediaQueryOptions)
			.catch(() => undefined);
	},
	component: MediaLibrary,
});
