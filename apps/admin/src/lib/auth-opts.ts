import { queryOptions } from '@tanstack/react-query';
import { getUsersPage, type UsersPageParams } from './user-fns';

export const userPageQueryOptions = (params: UsersPageParams = {}) =>
	queryOptions({
		queryKey: ['users-page', params],
		queryFn: () => getUsersPage({ data: params }),
	});
