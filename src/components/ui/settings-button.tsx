import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Button, type ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const settingsButtonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-lg border bg-transparent font-semibold transition-colors cursor-pointer select-none whitespace-nowrap disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
  {
    variants: {
      variant: {
        outline:
          'border-border text-foreground hover:border-foreground/45 hover:bg-foreground/[0.03]',
        muted:
          'border-border text-muted-foreground hover:text-foreground hover:border-foreground/45 hover:bg-foreground/[0.03]',
        primary:
          'border-primary/70 text-primary hover:border-primary hover:bg-primary/5',
        destructive:
          'border-destructive/60 text-destructive hover:border-destructive hover:bg-destructive/5',
        warning:
          'border-warning/60 text-warning hover:border-warning hover:bg-warning/5',
        success:
          'border-success/60 text-success hover:border-success hover:bg-success/5',
        ghost:
          'border-transparent text-muted-foreground hover:text-foreground hover:border-border/70',
      },
      size: {
        default: 'h-9 px-3.5 text-xs',
        sm: 'h-8 px-3 text-xs',
        xs: 'h-7 px-2.5 text-[11px]',
        icon: 'size-8 p-0',
        'icon-sm': 'size-7 p-0',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'sm',
    },
  },
);

export interface SettingsButtonProps
  extends Omit<ButtonProps, 'variant' | 'size'>,
    VariantProps<typeof settingsButtonVariants> {}

export const SettingsButton = React.forwardRef<HTMLButtonElement, SettingsButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <Button
      ref={ref}
      type={type}
      variant="custom"
      size={size === 'icon' || size === 'icon-sm' ? undefined : size}
      className={cn(settingsButtonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
SettingsButton.displayName = 'SettingsButton';

export interface SettingsFilterOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
}

export interface SettingsFilterGroupProps<T extends string = string> {
  options: SettingsFilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SettingsFilterGroup<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: SettingsFilterGroupProps<T>) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border border-border bg-transparent p-1',
        className,
      )}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer',
              isActive
                ? 'border-primary text-primary font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/60',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
