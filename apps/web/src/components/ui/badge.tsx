import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'brand' | 'muted';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-border bg-muted text-neutral-700',
  info: 'border-info-border bg-info-soft text-info',
  success: 'border-success-border bg-success-soft text-success',
  warning: 'border-warning-border bg-warning-soft text-warning',
  danger: 'border-danger-border bg-danger-soft text-danger',
  brand: 'border-brand-200 bg-brand-100 text-brand-700',
  muted: 'border-border bg-background text-muted-foreground',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-neutral-500',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  brand: 'bg-brand-600',
  muted: 'bg-neutral-400',
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  withDot?: boolean;
  className?: string;
}

export function Badge({ tone = 'neutral', children, withDot = true, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-caption font-medium',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {withDot ? (
        <span aria-hidden="true" className={cn('size-1.5 rounded-full', DOT_CLASSES[tone])} />
      ) : null}
      {children}
    </span>
  );
}
