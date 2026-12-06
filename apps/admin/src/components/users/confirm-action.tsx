import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@morgan-wrestling/ui/components/ui/alert-dialog';
import { Button } from '@morgan-wrestling/ui/components/ui/button';
import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';

/** A button that asks "are you sure?" before running a consequential action. */
export function ConfirmAction({
	label,
	icon,
	title,
	description,
	confirmLabel,
	variant = 'outline',
	disabled,
	pending,
	onConfirm,
}: {
	label: string;
	icon?: ReactNode;
	title: string;
	description: ReactNode;
	confirmLabel: string;
	variant?: ComponentProps<typeof Button>['variant'];
	disabled?: boolean;
	pending?: boolean;
	onConfirm: () => void;
}) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button
				type='button'
				variant={variant}
				size='sm'
				disabled={disabled || pending}
				onClick={() => setOpen(true)}
			>
				{icon}
				{label}
			</Button>
			<AlertDialog open={open} onOpenChange={setOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{title}</AlertDialogTitle>
						<AlertDialogDescription>{description}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							variant={variant === 'destructive' ? 'destructive' : 'default'}
							onClick={() => {
								setOpen(false);
								onConfirm();
							}}
						>
							{confirmLabel}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
