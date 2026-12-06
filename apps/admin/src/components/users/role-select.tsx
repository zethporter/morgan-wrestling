import { ROLE_NAMES, type Role } from '@morgan-wrestling/auth/permissions';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@morgan-wrestling/ui/components/ui/select';
import { ROLE_DESCRIPTIONS } from './role-info';

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function RoleSelect({
	value,
	onChange,
	disabled,
	id,
}: {
	value: Role;
	onChange: (role: Role) => void;
	disabled?: boolean;
	id?: string;
}) {
	return (
		<Select
			value={value}
			onValueChange={(v) => v && onChange(v as Role)}
			disabled={disabled}
		>
			<SelectTrigger id={id} className='w-full' aria-label='Role'>
				<SelectValue>{(v: string) => capitalize(v)}</SelectValue>
			</SelectTrigger>
			<SelectContent>
				{ROLE_NAMES.map((role) => (
					<SelectItem key={role} value={role}>
						<span className='flex flex-col items-start'>
							<span>{capitalize(role)}</span>
							<span className='text-xs text-muted-foreground'>
								{ROLE_DESCRIPTIONS[role]}
							</span>
						</span>
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
