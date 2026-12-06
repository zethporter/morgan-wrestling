import { authClient } from '@morgan-wrestling/auth/lib/auth-client';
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
import { createFileRoute, Link } from '@tanstack/react-router';
import { z } from 'zod';
import { safeRedirect } from '#/lib/safe-redirect';

const loginSchema = z.object({
	username: z.email(),
	password: z.string().min(1, { error: 'Password is required' }),
});

const searchSchema = z.object({
	redirect: z.string().optional(),
});

export const Route = createFileRoute('/log-in')({
	component: RouteComponent,
	validateSearch: searchSchema,
});

function RouteComponent() {
	const { redirect } = Route.useSearch();
	const form = useAppForm({
		defaultValues: {
			username: '',
			password: '',
		},
		validators: {
			onSubmit: loginSchema,
		},
		onSubmit: async ({ value }) => {
			// better-auth reports failure in the result rather than throwing, so
			// without this a bad login did nothing at all.
			const { error } = await authClient.signIn.email({
				email: value.username,
				password: value.password,
			});
			if (error) {
				toast.add({
					type: 'error',
					description: error.message || 'Could not log in. Try again.',
				});
				return;
			}
			window.location.assign(safeRedirect(redirect));
		},
	});

	return (
		<div className='flex h-screen w-full flex-col items-center justify-center p-4'>
			<Card className='w-full max-w-sm'>
				<CardHeader>
					<CardTitle>Log in</CardTitle>
					<CardDescription>
						Please log in to edit the Morgan Wrestling site.
					</CardDescription>
				</CardHeader>
				<form
					noValidate
					onSubmit={(e) => {
						e.preventDefault();
						form.handleSubmit();
					}}
				>
					<CardContent className='flex flex-col gap-4'>
						<form.AppField
							name='username'
							children={(field) => (
								<field.FormInput
									label='Email'
									type='email'
									placeholder='you@example.com'
									autoComplete='email'
								/>
							)}
						/>
						<form.AppField
							name='password'
							children={(field) => (
								<field.FormInput
									label='Password'
									type='password'
									placeholder='Your password'
									autoComplete='current-password'
								/>
							)}
						/>
					</CardContent>
					<form.AppForm>
						<CardFooter className='flex flex-col gap-3 pt-4'>
							<form.SubmitButton className='w-full'>Log in</form.SubmitButton>
							<form.GoogleSignInButton
								onClick={async () =>
									await authClient.signIn.social({
										provider: 'google',
										callbackURL: redirect,
									})
								}
							/>
							<p className='text-center text-muted-foreground text-sm'>
								Need an account?{' '}
								<Link
									to='/sign-up'
									search={{ redirect }}
									className='underline underline-offset-4'
								>
									Sign up
								</Link>
							</p>
						</CardFooter>
					</form.AppForm>
				</form>
			</Card>
		</div>
	);
}
