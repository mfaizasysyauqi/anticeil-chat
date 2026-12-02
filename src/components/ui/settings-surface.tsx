import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export interface SettingsPageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function SettingsPageHeader({
  title,
  description,
  icon,
  badge,
  actions,
  className,
}: SettingsPageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-4',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {icon && <span className="shrink-0 text-foreground">{icon}</span>}
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            {title}
          </h2>
          {badge}
        </div>
        {description && (
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export interface SettingsSectionTitleProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function SettingsSectionTitle({
  title,
  description,
  badge,
  action,
  className,
}: SettingsSectionTitleProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3',
        className,
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            {title}
          </h3>
          {badge}
        </div>
        {description && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const settingsCardVariants = cva(
  'rounded-xl border bg-transparent text-foreground transition-colors',
  {
    variants: {
      tone: {
        default: 'border-border',
        primary: 'border-primary/60',
        destructive: 'border-destructive/50',
        warning: 'border-warning/50',
        success: 'border-success/50',
      },
      padding: {
        none: 'p-0',
        sm: 'p-3',
        md: 'p-4',
        lg: 'p-5',
      },
      interactive: {
        true: 'cursor-pointer hover:border-foreground/45 hover:bg-foreground/[0.02]',
        false: '',
      },
    },
    defaultVariants: {
      tone: 'default',
      padding: 'md',
      interactive: false,
    },
  },
);

export interface SettingsCardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof settingsCardVariants> {}

export function SettingsCard({
  tone,
  padding,
  interactive,
  className,
  ...props
}: SettingsCardProps) {
  return (
    <div
      className={cn(
        settingsCardVariants({ tone, padding, interactive }),
        className,
      )}
      {...props}
    />
  );
}

export function SettingsListCard({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-transparent divide-y divide-border/60 overflow-hidden',
        className,
      )}
      {...props}
    />
  );
}

export function SettingsListRow({
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        'p-4 flex items-center justify-between gap-4 bg-transparent transition-colors',
        interactive && 'cursor-pointer hover:bg-foreground/[0.025]',
        className,
      )}
      {...props}
    />
  );
}

const settingsBannerVariants = cva(
  'rounded-xl border bg-transparent p-3.5 text-xs flex items-start gap-2.5 leading-relaxed',
  {
    variants: {
      tone: {
        neutral: 'border-border text-muted-foreground',
        info: 'border-primary/50 text-primary',
        warning: 'border-warning/50 text-warning',
        destructive: 'border-destructive/50 text-destructive',
        success: 'border-success/50 text-success',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export interface SettingsBannerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof settingsBannerVariants> {
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function SettingsBanner({
  tone,
  icon,
  action,
  className,
  children,
  ...props
}: SettingsBannerProps) {
  return (
    <div className={cn(settingsBannerVariants({ tone }), className)} {...props}>
      {icon && <span className="shrink-0 mt-0.5">{icon}</span>}
      <div className="flex-1 min-w-0">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const settingsBadgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border bg-transparent px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0',
  {
    variants: {
      tone: {
        default: 'border-border text-muted-foreground',
        foreground: 'border-border text-foreground',
        primary: 'border-primary/60 text-primary',
        destructive: 'border-destructive/60 text-destructive',
        warning: 'border-warning/60 text-warning',
        success: 'border-success/60 text-success',
      },
    },
    defaultVariants: {
      tone: 'default',
    },
  },
);

export interface SettingsBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof settingsBadgeVariants> {}

export function SettingsBadge({
  tone,
  className,
  ...props
}: SettingsBadgeProps) {
  return (
    <span className={cn(settingsBadgeVariants({ tone }), className)} {...props} />
  );
}

export interface SettingsEmptyStateProps {
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  dashed?: boolean;
  className?: string;
}

export function SettingsEmptyState({
  icon,
  title,
  description,
  action,
  dashed = true,
  className,
}: SettingsEmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-xl border bg-transparent py-10 px-6 text-center space-y-2',
        dashed ? 'border-dashed border-border' : 'border-border',
        className,
      )}
    >
      {icon && (
        <div className="mx-auto size-10 rounded-xl border border-border bg-transparent flex items-center justify-center text-muted-foreground">
          {icon}
        </div>
      )}
      {title && (
        <p className="text-xs font-bold text-foreground">{title}</p>
      )}
      {description && (
        <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export interface SettingsToggleCardProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function SettingsToggleCard({
  icon,
  title,
  description,
  checked,
  onCheckedChange,
  disabled,
  className,
}: SettingsToggleCardProps) {
  return (
    <SettingsCard padding="md" className={cn('flex items-center justify-between gap-4', className)}>
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <div className="size-9 rounded-lg border border-border bg-transparent flex items-center justify-center shrink-0 text-muted-foreground">
            {icon}
          </div>
        )}
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-bold text-foreground flex items-center gap-2">
            {title}
          </div>
          {description && (
            <p className="text-xs text-muted-foreground leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className="data-[state=checked]:bg-primary shrink-0"
      />
    </SettingsCard>
  );
}
