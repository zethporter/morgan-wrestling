import type { MediaUsage } from '@morgan-wrestling/ui/components/text-editor/media-context';
import { cn } from '@morgan-wrestling/ui/lib/utils';

export const formatBytes = (bytes: number) => {
	if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
	if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
	if (bytes < 1024) return `${bytes} B`;
	return `${Math.round(bytes / 1024)} KB`;
};

export const usagePercent = ({ usedBytes, capBytes }: MediaUsage) =>
	capBytes > 0 ? Math.min(100, (usedBytes / capBytes) * 100) : 100;

export function CapacityBar({ usage }: { usage: MediaUsage }) {
	const pct = usagePercent(usage);
	const tone =
		pct >= 95 ? 'bg-destructive' : pct >= 80 ? 'bg-amber-500' : 'bg-primary';
	return (
		<div className='flex flex-col gap-2 rounded-md border border-foreground/10 p-4'>
			<div className='flex flex-wrap items-baseline justify-between gap-2 text-sm'>
				<span className='font-medium'>
					{formatBytes(usage.usedBytes)} of {formatBytes(usage.capBytes)} used
				</span>
				<span className='tabular-nums'>{pct.toFixed(1)}%</span>
			</div>
			<div
				role='progressbar'
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(pct)}
				className='h-2 w-full overflow-hidden rounded-full bg-muted'
			>
				<div
					className={cn('h-full rounded-full transition-all', tone)}
					style={{ width: `${pct}%` }}
				/>
			</div>
			<p className='text-xs text-muted-foreground'>
				Free tier limit.{' '}
				{pct >= 100
					? 'Storage is full: delete images to upload more.'
					: 'Uploads are disabled once the limit is reached.'}
			</p>
		</div>
	);
}
