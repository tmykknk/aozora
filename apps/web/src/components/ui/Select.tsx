import { cn } from '@/lib/cn';
import type { ComponentProps } from 'react';

export function Select({
  className,
  variant = 'field',
  ...props
}: ComponentProps<'select'> & { variant?: 'field' | 'filter' }) {
  return (
    <select
      {...props}
      className={cn(
        'text-foreground',
        variant === 'filter'
          ? 'border-b border-border-strong bg-canvas px-2.5 py-1 text-xs'
          : 'w-full border border-border-default bg-surface px-control-x py-control-y text-sm',
        className,
      )}
    />
  );
}
