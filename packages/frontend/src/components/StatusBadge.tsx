import { cn } from '@/lib/utils';
import type { RequestStatus } from '@/lib/types';

const STYLES: Record<RequestStatus, string> = {
  Received: 'bg-secondary text-secondary-foreground',
  Ready: 'bg-primary text-primary-foreground',
  Downloaded: 'bg-success text-success-foreground',
};

/** A colored badge for a request status. */
export function StatusBadge({ status, testId }: { status: RequestStatus; testId?: string }) {
  return (
    <span
      data-testid={testId}
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        STYLES[status] ?? STYLES.Received,
      )}
    >
      {status}
    </span>
  );
}
