import { toast } from '@morgan-wrestling/ui/components/ui/toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';

interface Labels {
	loading: string;
	success: string;
	error: string;
}

/**
 * A server-fn mutation with the loading -> success/error toast every user
 * action shares, plus a refresh of the users list and the open user's detail.
 */
export function useUserAction<V, R>(
	fn: (opts: { data: V }) => Promise<R>,
	labels: Labels,
	onSuccess?: (result: R, vars: V) => void,
) {
	const queryClient = useQueryClient();
	const toastId = useId();

	return useMutation({
		mutationFn: (vars: V) => fn({ data: vars }),
		onMutate: () =>
			toast.add({ type: 'loading', description: labels.loading, id: toastId }),
		onSuccess: (result, vars) => {
			toast.update(toastId, { type: 'success', description: labels.success });
			onSuccess?.(result, vars);
		},
		onError: (e) =>
			toast.update(toastId, {
				type: 'error',
				title: labels.error,
				description: e instanceof Error ? e.message : String(e),
			}),
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ['users-page'] });
			void queryClient.invalidateQueries({ queryKey: ['user-detail'] });
		},
	});
}
