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

const signUpSchema = z
	.object({
		name: z.string().trim().min(1, { error: 'Name is required' }),
		email: z.email({ error: 'Enter a valid email address' }),
		password: z
			.string()
			.min(8, { error: 'Password must be at least 8 characters' }),
		confirmPassword: z.string(),
	})
	.refine((value) => value.password === value.confirmPassword, {
		error: 'Passwords do not match',
		path: ['confirmPassword'],
	});

const searchSchema = z.object({
	redirect: z.string().optional(),
});

export const Route = createFileRoute('/sign-up')({
	component: RouteComponent,
	validateSearch: searchSchema,
});

function RouteComponent() {
	const { redirect } = Route.useSearch();
	const form = useAppForm({
		defaultValues: {
			name: '',
			email: '',
			password: '',
			confirmPassword: '',
		},
		validators: {
			onSubmit: signUpSchema,
		},
		onSubmit: async ({ value }) => {
			// better-auth reports failure in the result rather than throwing.
			const { error } = await authClient.signUp.email({
				name: value.name,
				email: value.email,
				password: value.password,
			});
			if (error) {
				toast.add({
					type: 'error',
					description: error.message || 'Could not create the account.',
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
					<CardTitle>Create an account</CardTitle>
					<CardDescription>
						An administrator will need to give your account access before you
						can edit anything.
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
							name='name'
							children={(field) => (
								<field.FormInput
									label='Name'
									placeholder='Your name'
									autoComplete='name'
								/>
							)}
						/>
						<form.AppField
							name='email'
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
									placeholder='At least 8 characters'
									autoComplete='new-password'
								/>
							)}
						/>
						<form.AppField
							name='confirmPassword'
							children={(field) => (
								<field.FormInput
									label='Confirm password'
									type='password'
									placeholder='Repeat your password'
									autoComplete='new-password'
								/>
							)}
						/>
					</CardContent>
					<form.AppForm>
						<CardFooter className='flex flex-col gap-3 pt-4'>
							<form.SubmitButton className='w-full'>Sign up</form.SubmitButton>
							<p className='text-center text-muted-foreground text-sm'>
								Already have an account?{' '}
								<Link
									to='/log-in'
									search={{ redirect }}
									className='underline underline-offset-4'
								>
									Log in
								</Link>
							</p>
						</CardFooter>
					</form.AppForm>
				</form>
			</Card>
		</div>
	);
}
