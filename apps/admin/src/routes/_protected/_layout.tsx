import { MediaProvider } from '@morgan-wrestling/ui/components/text-editor/media-context';
import { SidebarProvider } from '@morgan-wrestling/ui/components/ui/sidebar';
import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { useAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { useMemo } from 'react';
import { AppSidebar } from '#/components/app-sidebar.tsx';
import { createMediaApi, MEDIA_QUERY_KEY } from '#/lib/media-opts';

const sidebarStateAtom = atomWithStorage<boolean>(
	'mw-admin-sidebar',
	true,
	undefined,
	{ getOnInit: true },
);

export const Route = createFileRoute('/_protected/_layout')({
	component: RouteComponent,
});

function RouteComponent() {
	const [open, onOpenChange] = useAtom(sidebarStateAtom);
	const queryClient = useQueryClient();
	const mediaApi = useMemo(
		() =>
			createMediaApi(() =>
				queryClient.invalidateQueries({ queryKey: MEDIA_QUERY_KEY }),
			),
		[queryClient],
	);
	return (
		<MediaProvider api={mediaApi}>
			<SidebarProvider open={open} onOpenChange={onOpenChange}>
				<AppSidebar />

				<main className='w-full h-screen overflow-hidden'>
					<Outlet />
				</main>
			</SidebarProvider>
		</MediaProvider>
	);
}
