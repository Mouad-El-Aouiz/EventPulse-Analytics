import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { CONTROL_CLASSES } from './input';

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(CONTROL_CLASSES, 'h-10', className)} {...props}>
      {children}
    </select>
  );
}
