import { cn } from '@/lib/cn';
import type { ComponentProps } from 'react';

type ButtonVariant = 'primary' | 'compact' | 'ghost' | 'link';
type ButtonProps = ComponentProps<'button'> & { variant?: ButtonVariant };

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary px-6 py-3 text-sm font-bold text-white hover:bg-primary-hover disabled:bg-primary',
  compact:
    'bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-hover disabled:bg-primary',
  ghost: 'px-4 py-2 text-sm text-foreground hover:text-primary',
  link: 'p-1 text-foreground-muted hover:text-primary',
};

export function Button({ className, variant = 'primary', type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} className={cn(variants[variant], className)} />;
}
