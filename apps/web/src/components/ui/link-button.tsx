import type { ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import type { VariantProps } from 'class-variance-authority';
import { buttonVariants } from './button';
import { cn } from '@/lib/utils';

interface LinkButtonProps extends LinkProps, VariantProps<typeof buttonVariants> {
  icon?: ReactNode;
}

export function LinkButton({
  className,
  variant,
  size,
  icon,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link className={cn(buttonVariants({ variant, size }), className)} {...props}>
      {icon}
      {children}
    </Link>
  );
}
