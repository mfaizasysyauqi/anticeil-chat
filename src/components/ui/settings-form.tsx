import * as React from 'react';
import { Check, Search, X } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui/input';
import { SelectTrigger, SelectContent } from '@/components/ui/select';
import { FormDropdown, type FormDropdownProps } from '@/components/ui/form-dropdown';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';

export function SettingsFormLabel({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      className={cn(
        'text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1 select-none',
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {required && <span className="text-destructive">*</span>}
    </label>
  );
}

export interface SettingsFieldProps {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  action?: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function SettingsField({
  label,
  hint,
  error,
  action,
  htmlFor,
  required,
  className,
  children,
}: SettingsFieldProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {(label || action) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <SettingsFormLabel htmlFor={htmlFor} required={required}>
              {label}
            </SettingsFormLabel>
          )}
          {action}
        </div>
      )}
      {children}
      {error ? (
        <p className="text-[11px] text-destructive leading-relaxed">{error}</p>
      ) : (
        hint && (
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export const SettingsInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => (
    <Input
      ref={ref}
      className={cn(
        'h-9 rounded-lg border border-border bg-transparent px-3 text-xs text-foreground shadow-none placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:border-primary focus-visible:ring-0',
        className,
      )}
      {...props}
    />
  ),
);
SettingsInput.displayName = 'SettingsInput';

export interface SettingsSearchInputProps
  extends Omit<InputProps, 'value' | 'onChange'> {
  value: string;
  onValueChange: (value: string) => void;
  containerClassName?: string;
}

export function SettingsSearchInput({
  value,
  onValueChange,
  placeholder,
  containerClassName,
  className,
  ...props
}: SettingsSearchInputProps) {
  const { t } = useTranslation();
  const resolvedPlaceholder = placeholder ?? t('Cari...');
  return (
    <div className={cn('relative w-full', containerClassName)}>
      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
      <SettingsInput
        type="text"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={resolvedPlaceholder}
        className={cn('pl-9', value ? 'pr-8' : 'pr-3', className)}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={() => onValueChange('')}
          aria-label={t('Clear search')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export const SettingsTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-lg border border-border bg-transparent px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary transition-colors disabled:cursor-not-allowed disabled:opacity-50 resize-none',
      className,
    )}
    {...props}
  />
));
SettingsTextarea.displayName = 'SettingsTextarea';

export function SettingsSelectTrigger({
  className,
  ...props
}: React.ComponentProps<typeof SelectTrigger>) {
  return (
    <SelectTrigger
      className={cn(
        'h-9 rounded-lg border border-border bg-transparent hover:bg-transparent hover:border-foreground/45 text-xs font-medium text-foreground focus:ring-0 focus:border-primary',
        className,
      )}
      {...props}
    />
  );
}

export function SettingsSelectContent({
  className,
  ...props
}: React.ComponentProps<typeof SelectContent>) {
  return (
    <SelectContent
      className={cn('bg-popover border border-border text-popover-foreground', className)}
      {...props}
    />
  );
}

export function SettingsFormDropdown({
  triggerClassName,
  ...props
}: FormDropdownProps) {
  return (
    <FormDropdown
      triggerClassName={cn(
        'bg-transparent hover:bg-transparent border-border hover:border-foreground/45 text-foreground focus:border-primary focus:ring-0',
        triggerClassName,
      )}
      {...props}
    />
  );
}

export interface SettingsCheckboxProps {
  id?: string;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

export const SettingsCheckbox = React.forwardRef<
  HTMLButtonElement,
  SettingsCheckboxProps
>(({ id, checked = false, onCheckedChange, disabled = false, className, ...props }, ref) => (
  <button
    ref={ref}
    id={id}
    type="button"
    role="checkbox"
    aria-checked={checked}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      if (!disabled) onCheckedChange?.(!checked);
    }}
    className={cn(
      'size-4 shrink-0 rounded-[4px] border bg-transparent flex items-center justify-center transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-45 disabled:cursor-not-allowed',
      checked
        ? 'border-primary text-primary'
        : 'border-border hover:border-foreground/50 text-transparent',
      className,
    )}
    {...props}
  >
    {checked && <Check className="size-3 stroke-[2.75]" />}
  </button>
));
SettingsCheckbox.displayName = 'SettingsCheckbox';

export interface SettingsChoiceCardProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

export function SettingsChoiceCard({
  selected = false,
  className,
  type = 'button',
  children,
  ...props
}: SettingsChoiceCardProps) {
  return (
    <button
      type={type}
      className={cn(
        'w-full text-left rounded-xl border bg-transparent p-3.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        selected
          ? 'border-primary text-foreground ring-1 ring-primary/35'
          : 'border-border text-muted-foreground hover:border-foreground/45 hover:text-foreground',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
