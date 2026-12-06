import {
	Alert,
	AlertDescription,
	AlertTitle,
} from '@morgan-wrestling/ui/components/ui/alert';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import { CheckIcon, CopyIcon, KeyRoundIcon } from 'lucide-react';
import { useState } from 'react';

/**
 * Shows a generated temporary password exactly once. It is held in component
 * state only: closing the dialog discards it, and the server never stores it
 * in plain text, so it can't be shown again.
 */
export function TempPasswordReveal({
	password,
	heading,
	onDismiss,
}: {
	password: string;
	heading: string;
	onDismiss?: () => void;
}) {
	const [copied, setCopied] = useState(false);

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(password);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			// Clipboard can be unavailable (insecure context); the password is
			// still selectable on screen.
		}
	};

	return (
		<Alert>
			<KeyRoundIcon />
			<AlertTitle>{heading}</AlertTitle>
			<AlertDescription className='flex flex-col gap-2'>
				<p>
					Share this temporary password securely. It is shown once and can't be
					retrieved later. They must choose a new password when they sign in.
				</p>
				<div className='flex items-center gap-2'>
					<code
						className='grow select-all rounded-md border bg-muted px-2.5 py-1.5 font-mono text-sm'
						data-testid='temp-password'
					>
						{password}
					</code>
					<Button type='button' variant='outline' size='sm' onClick={copy}>
						{copied ? <CheckIcon /> : <CopyIcon />}
						{copied ? 'Copied' : 'Copy'}
					</Button>
				</div>
				{onDismiss && (
					<Button
						type='button'
						variant='ghost'
						size='xs'
						className='self-start'
						onClick={onDismiss}
					>
						I've saved it, hide
					</Button>
				)}
			</AlertDescription>
		</Alert>
	);
}
