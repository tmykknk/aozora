import { cn } from '@/lib/cn';
import type { ComponentProps } from 'react';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      {...props}
      className={cn(
        'w-full border border-border-default bg-surface px-control-x py-control-y text-sm text-foreground',
        className,
      )}
    />
  );
}
