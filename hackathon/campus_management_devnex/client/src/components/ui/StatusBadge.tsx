import { Badge, type BadgeVariant } from './Badge';

export type StatusKind =
  | 'active'
  | 'inactive'
  | 'expired'
  | 'scheduled'
  | 'unassigned';

const CONFIG: Record<StatusKind, { label: string; variant: BadgeVariant }> = {
  active: { label: 'Active', variant: 'success' },
  inactive: { label: 'Inactive', variant: 'default' },
  expired: { label: 'Expired', variant: 'danger' },
  scheduled: { label: 'Scheduled', variant: 'warning' },
  unassigned: { label: 'Unassigned', variant: 'danger' },
};

export interface StatusBadgeProps {
  status: StatusKind;
  className?: string;
}

/**
 * Semantic status pill for Active / Inactive / Expired / Scheduled / Unassigned states.
 */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const cfg = CONFIG[status];
  return (
    <Badge variant={cfg.variant} className={className}>
      {cfg.label}
    </Badge>
  );
}
