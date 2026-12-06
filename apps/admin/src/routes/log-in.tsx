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
import { useAppForm } from '@morgan-wrestling/ui/hooks/use-form';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { EyeIcon, EyeOffIcon, TriangleAlertIcon } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';

const loginSchema = z.object({
	email: z.email({ error: 'Enter a valid email address' }),
	password: z.string().min(1, { error: 'Password is required' }),
});

const searchSchema = z.object({
	redirect: z.string().optional(),
	// Set by Better Auth when an OAuth sign-in is bounced back to this page.
	error: z.string().optional(),
});

export const Route = createFileRoute('/log-in')({
	component: RouteComponent,
	validateSearch: searchSchema,
});

/**
 * Only same-origin paths are valid post-login targets. `//host` and
 * `/\host` are protocol-relative tricks that browsers treat as another origin.
 */
function safeRedirect(target: string | undefined): string {
	if (!target || !target.startsWith('/')) return '/';
	if (target.startsWith('//') || target.startsWith('/\\')) return '/';
	return target;
}

interface LoginFailure {
	title: string;
	description: string;
}

function describeFailure(error: {
	code?: string;
	message?: string;
	status?: number;
}): LoginFailure {
	switch (error.code) {
		case 'BANNED_USER':
			return {
				title: 'Account disabled',
				description:
					'This account has been disabled. Contact an administrator if you think this is a mistake.',
			};
		case 'INVALID_EMAIL_OR_PASSWORD':
			return {
				title: 'Incorrect email or password',
				description: 'Check your details and try again.',
			};
		default:
			if (error.status === 429) {
				return {
					title: 'Too many attempts',
					description: 'Wait a minute before trying again.',
				};
			}
			return {
				title: 'Sign in failed',
				description: error.message || 'Something went wrong. Try again.',
			};
	}
}

/** Maps the `?error=` code Better Auth appends after a failed OAuth round-trip. */
function describeOAuthError(code: string | undefined): LoginFailure | null {
	if (!code) return null;
	if (code === 'signup_disabled' || code === 'account_not_found') {
		return {
			title: 'No account for that Google user',
			description:
				'Google sign-in only works for accounts an administrator has already created. Ask for one, then sign in with your email.',
		};
	}
	if (code === 'banned') {
		return describeFailure({ code: 'BANNED_USER' });
	}
	return {
		title: 'Google sign-in failed',
		description: 'Try again, or sign in with your email and password.',
	};
}

function RouteComponent() {
	const router = useRouter();
	const { redirect, error: oauthError } = Route.useSearch();
	const [failure, setFailure] = useState<LoginFailure | null>(() =>
		describeOAuthError(oauthError),
	);
	const [showPassword, setShowPassword] = useState(false);
	const target = safeRedirect(redirect);

	const form = useAppForm({
		defaultValues: {
			email: '',
			password: '',
		},
		validators: {
			onSubmit: loginSchema,
		},
		onSubmit: async ({ value }) => {
			setFailure(null);
			const { error } = await authClient.signIn.email({
				email: value.email,
				password: value.password,
			});

			if (error) {
				setFailure(describeFailure(error));
				return;
			}

			// `_protected` takes it from here: users flagged `mustChangePassword`
			// are sent on to /change-password.
			await router.invalidate();
			await router.navigate({ href: target });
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
						<CardTitle>Sign in</CardTitle>
						<CardDescription>
							Sign in to edit the Morgan Wrestling site
						</CardDescription>
					</CardHeader>
					<CardContent className='flex flex-col gap-3 py-4'>
						{failure && (
							<Alert variant='destructive' role='alert'>
								<TriangleAlertIcon />
								<AlertTitle>{failure.title}</AlertTitle>
								<AlertDescription>{failure.description}</AlertDescription>
							</Alert>
						)}
						<form.AppField name='email'>
							{(field) => (
								<field.FormInput
									label='Email'
									placeholder='Email'
									type='email'
									autoComplete='username'
									autoFocus
								/>
							)}
						</form.AppField>
						<form.AppField name='password'>
							{(field) => (
								<field.FormInput
									label='Password'
									placeholder='Password'
									type={showPassword ? 'text' : 'password'}
									autoComplete='current-password'
									suffix={
										<Button
											type='button'
											variant='ghost'
											size='icon-sm'
											aria-label={
												showPassword ? 'Hide password' : 'Show password'
											}
											onClick={() => setShowPassword((v) => !v)}
										>
											{showPassword ? <EyeOffIcon /> : <EyeIcon />}
										</Button>
									}
								/>
							)}
						</form.AppField>
					</CardContent>
					<form.AppForm>
						<CardFooter className='flex flex-col gap-2'>
							<form.SubmitButton className='w-full'>Sign in</form.SubmitButton>
							<form.GoogleSignInButton
								onClick={async () =>
									await authClient.signIn.social({
										provider: 'google',
										callbackURL: target,
										// Lands back here with `?error=...` (see describeOAuthError).
										errorCallbackURL: '/log-in',
									})
								}
							/>
						</CardFooter>
					</form.AppForm>
				</form>
			</Card>
		</div>
	);
}
