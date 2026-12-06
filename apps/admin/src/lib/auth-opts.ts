import { queryOptions } from '@tanstack/react-query';
import { getUserDetail, getUsersPage, type UsersPageParams } from './user-fns';

export const userPageQueryOptions = (params: UsersPageParams = {}) =>
	queryOptions({
		queryKey: ['users-page', params],
		queryFn: () => getUsersPage({ data: params }),
	});

export const userDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: ['user-detail', id],
		queryFn: () => getUserDetail({ data: { id } }),
	});
