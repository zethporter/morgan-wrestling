import { authClient } from '@morgan-wrestling/auth/lib/auth-client';
import {
	Alert,
	AlertDescription,
	AlertTitle,
} from '@morgan-wrestling/ui/components/ui/alert';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from '@morgan-wrestling/ui/components/ui/card';
import { toast } from '@morgan-wrestling/ui/components/ui/toast';
import { useAppForm } from '@morgan-wrestling/ui/hooks/use-form';
import {
	createFileRoute,
	Link,
	redirect,
	useRouter,
} from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { InfoIcon, TriangleAlertIcon } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import { getSession } from '#/lib/auth-fns.ts';
import { changePasswordFn } from '#/lib/user-fns';

const changePasswordSchema = z
	.object({
		currentPassword: z
			.string()
			.min(1, { error: 'Enter your current password' }),
		newPassword: z
			.string()
			.min(10, { error: 'Use at least 10 characters' })
			.max(128, { error: 'Use at most 128 characters' }),
		confirmPassword: z.string(),
	})
	.refine((v) => v.newPassword === v.confirmPassword, {
		error: 'Passwords do not match',
		path: ['confirmPassword'],
	})
	.refine((v) => v.newPassword !== v.currentPassword, {
		error: 'Choose a password different from the current one',
		path: ['newPassword'],
	});

// Deliberately NOT under `_protected`: that route bounces flagged users here,
// so nesting it would loop. It does its own session check instead.
export const Route = createFileRoute('/change-password')({
	beforeLoad: async ({ location }) => {
		const session = await getSession();
		if (!session) {
			throw redirect({
				to: '/log-in',
				search: { redirect: location.href },
			});
		}
		return { mustChange: Boolean(session.user.mustChangePassword) };
	},
	component: RouteComponent,
});

function RouteComponent() {
	const router = useRouter();
	const { mustChange } = Route.useRouteContext();
	const changePassword = useServerFn(changePasswordFn);
	const [error, setError] = useState<string | null>(null);

	const form = useAppForm({
		defaultValues: {
			currentPassword: '',
			newPassword: '',
			confirmPassword: '',
		},
		validators: { onSubmit: changePasswordSchema },
		onSubmit: async ({ value }) => {
			setError(null);
			try {
				await changePassword({
					data: {
						currentPassword: value.currentPassword,
						newPassword: value.newPassword,
					},
				});
			} catch (e) {
				setError(e instanceof Error ? e.message : 'Could not change password');
				return;
			}
			toast.add({ type: 'success', description: 'Password changed' });
			await router.invalidate();
			await router.navigate({ to: '/' });
		},
	});

	return (
		<div className='w-full h-screen flex flex-col justify-center items-center p-4'>
			<Card className='w-full max-w-sm'>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
				>
					<CardHeader>
						<CardTitle>Change password</CardTitle>
						<CardDescription>
							Choose a new password of at least 10 characters
						</CardDescription>
					</CardHeader>
					<CardContent className='flex flex-col gap-3 py-4'>
						{mustChange && (
							<Alert>
								<InfoIcon />
								<AlertTitle>Password change required</AlertTitle>
								<AlertDescription>
									An administrator set a temporary password for your account.
									Enter it below as your current password, then choose your own.
								</AlertDescription>
							</Alert>
						)}
						{error && (
							<Alert variant='destructive' role='alert'>
								<TriangleAlertIcon />
								<AlertTitle>Could not change password</AlertTitle>
								<AlertDescription>{error}</AlertDescription>
							</Alert>
						)}
						<form.AppField name='currentPassword'>
							{(field) => (
								<field.FormInput
									label={mustChange ? 'Temporary password' : 'Current password'}
									type='password'
									autoComplete='current-password'
									autoFocus
								/>
							)}
						</form.AppField>
						<form.AppField name='newPassword'>
							{(field) => (
								<field.FormInput
									label='New password'
									type='password'
									autoComplete='new-password'
								/>
							)}
						</form.AppField>
						<form.AppField name='confirmPassword'>
							{(field) => (
								<field.FormInput
									label='Confirm new password'
									type='password'
									autoComplete='new-password'
								/>
							)}
						</form.AppField>
					</CardContent>
					<form.AppForm>
						<CardFooter className='flex flex-col gap-2'>
							<form.SubmitButton className='w-full'>
								Change password
							</form.SubmitButton>
							{mustChange ? (
								<Button
									type='button'
									variant='ghost'
									className='w-full'
									onClick={async () => {
										await authClient.signOut();
										await router.navigate({ to: '/log-in' });
									}}
								>
									Sign out
								</Button>
							) : (
								<Button
									variant='ghost'
									className='w-full'
									render={<Link to='/' />}
								>
									Cancel
								</Button>
							)}
						</CardFooter>
					</form.AppForm>
				</form>
			</Card>
		</div>
	);
}
