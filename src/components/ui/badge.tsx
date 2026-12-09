import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from '@radix-ui/react-slot';
import * as React from 'react';

import { cn } from '@/lib/utils';
import { LAYOUT_SIZES } from '@/core/constants/layout';

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-1.5 py-px text-xs font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground [a&]:hover:bg-primary/90',
        secondary:
          'bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90',
        destructive:
          'bg-destructive-50 text-destructive-700 border-destructive-600 dark:bg-destructive-950 dark:text-destructive-300 dark:border-destructive-400',
        success:
          'bg-success-50 text-success-700 border-success-600 dark:bg-success-950 dark:text-success-300 dark:border-success-400',
        warning:
          'bg-warning-50 text-warning-700 border-warning-600 dark:bg-warning-950 dark:text-warning-300 dark:border-warning-400',
        info: 'bg-info-50 text-info-700 border-info-600 dark:bg-info-950 dark:text-info-300 dark:border-info-400',
        accent: 'bg-accent text-accent-foreground border-border',
        outline:
          'border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground',
        ghost: '[a&]:hover:bg-accent [a&]:hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 [a&]:hover:underline',
        inverted: 'text-primary bg-primary/10',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Badge({
  className,
  variant = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span';

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export interface CountBadgeProps {
  count?: number | string | null;
  size?: 'sm' | 'md';
  placement?: 'inline' | 'corner';
  className?: string;
}

/**
 * Reusable theme-aware unread/notification count pill badge.
 * Uses semantic destructive theme tokens and LAYOUT_SIZES constants.
 */
function CountBadge({
  count,
  size = 'md',
  placement = 'inline',
  className,
}: CountBadgeProps) {
  if (count === null || count === undefined || count === '' || count === 0) {
    return null;
  }
  return (
    <span
      className={cn(
        'rounded-full bg-destructive text-destructive-foreground font-black flex items-center justify-center shrink-0 leading-none pointer-events-none select-none shadow-xs',
        size === 'sm' ? LAYOUT_SIZES.BADGE_COUNT_SM : LAYOUT_SIZES.BADGE_COUNT_MD,
        placement === 'corner' &&
          'absolute -bottom-1 -right-1 border-2 border-sidebar z-20 shadow-md tracking-tight',
        className,
      )}
    >
      {count}
    </span>
  );
}

export { Badge, badgeVariants, CountBadge };
