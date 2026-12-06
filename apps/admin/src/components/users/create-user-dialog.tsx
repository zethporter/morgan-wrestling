import type { Role } from '@morgan-wrestling/auth/permissions';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@morgan-wrestling/ui/components/ui/dialog';
import { useAppForm } from '@morgan-wrestling/ui/hooks/use-form';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { z } from 'zod';
import { createUserFn } from '#/lib/user-fns';
import { RoleSelect } from './role-select';
import { TempPasswordReveal } from './temp-password';
import { useUserAction } from './use-user-action';

const schema = z.object({
	name: z.string().trim().min(1, { error: 'Enter a name' }).max(100),
	email: z.email({ error: 'Enter a valid email address' }),
});

export function CreateUserDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				{/* Mounted only while open so every opening starts blank and a
				    previous temporary password never lingers. */}
				{open && <CreateUserBody onDone={() => onOpenChange(false)} />}
			</DialogContent>
		</Dialog>
	);
}

function CreateUserBody({ onDone }: { onDone: () => void }) {
	const [role, setRole] = useState<Role>('user');
	const [created, setCreated] = useState<{
		email: string;
		tempPassword: string;
	} | null>(null);

	const create = useUserAction(
		useServerFn(createUserFn),
		{
			loading: 'Creating user…',
			success: 'User created',
			error: 'Could not create user',
		},
		(result, vars) =>
			setCreated({ email: vars.email, tempPassword: result.tempPassword }),
	);

	const form = useAppForm({
		defaultValues: { name: '', email: '' },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			await create.mutateAsync({
				name: value.name.trim(),
				email: value.email.trim(),
				role,
			});
		},
	});

	if (created) {
		return (
			<>
				<DialogHeader>
					<DialogTitle>User created</DialogTitle>
					<DialogDescription>{created.email}</DialogDescription>
				</DialogHeader>
				<TempPasswordReveal
					heading='Temporary password'
					password={created.tempPassword}
				/>
				<DialogFooter>
					<Button type='button' onClick={onDone}>
						Done
					</Button>
				</DialogFooter>
			</>
		);
	}

	return (
		<form
			className='contents'
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			<DialogHeader>
				<DialogTitle>Add user</DialogTitle>
				<DialogDescription>
					They sign in with their email and a temporary password you'll share,
					and choose their own on first sign-in.
				</DialogDescription>
			</DialogHeader>
			<div className='flex flex-col gap-3'>
				<form.AppField name='name'>
					{(field) => (
						<field.FormInput label='Name' autoComplete='off' autoFocus />
					)}
				</form.AppField>
				<form.AppField name='email'>
					{(field) => (
						<field.FormInput label='Email' type='email' autoComplete='off' />
					)}
				</form.AppField>
				<div className='flex flex-col gap-1.5'>
					<span className='text-sm font-medium'>Role</span>
					<RoleSelect value={role} onChange={setRole} />
				</div>
				{create.isError && (
					<p role='alert' className='text-sm text-destructive'>
						{create.error.message}
					</p>
				)}
			</div>
			<DialogFooter>
				<Button type='button' variant='outline' onClick={onDone}>
					Cancel
				</Button>
				<form.AppForm>
					<form.SubmitButton disabled={create.isPending}>
						Create user
					</form.SubmitButton>
				</form.AppForm>
			</DialogFooter>
		</form>
	);
}
