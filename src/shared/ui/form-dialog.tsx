import * as React from 'react';
import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input, type InputProps } from '@/shared/ui/input';
import { cn } from '@/shared/utils';

export interface FormDialogHeaderProps {
  icon: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export function FormDialogHeader({
  icon,
  title,
  description,
  className,
  children,
}: FormDialogHeaderProps) {
  return (
    <DialogHeader className={cn('pb-2 text-left', className)}>
      <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
        {icon}
        <span>{title}</span>
      </DialogTitle>
      {description && (
        <DialogDescription className="text-xs text-muted-foreground">{description}</DialogDescription>
      )}
      {children}
    </DialogHeader>
  );
}

export interface FormFieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function FormField({ label, htmlFor, hint, className, children }: FormFieldProps) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-xs font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="text-2xs text-muted-foreground leading-relaxed">{hint}</p>}
    </div>
  );
}

export const FormInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => (
    <Input
      ref={ref}
      className={cn('text-xs focus-visible:ring-primary/40 focus-visible:border-primary/80', className)}
      {...props}
    />
  ),
);
FormInput.displayName = 'FormInput';

export const FormPrimaryButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Button>
>(({ className, type = 'button', ...props }, ref) => (
  <Button
    ref={ref}
    type={type}
    className={cn(
      'bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-8 px-4 cursor-pointer transition-all shadow-xs disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
FormPrimaryButton.displayName = 'FormPrimaryButton';

export interface FormActionsProps {
  onCancel: () => void;
  cancelLabel: React.ReactNode;
  submitLabel: React.ReactNode;
  submitType?: 'submit' | 'button';
  submitDisabled?: boolean;
  onSubmit?: () => void;
  className?: string;
}

export function FormActions({
  onCancel,
  cancelLabel,
  submitLabel,
  submitType = 'submit',
  submitDisabled = false,
  onSubmit,
  className,
}: FormActionsProps) {
  return (
    <DialogFooter className={cn('pt-2', className)}>
      <Button
        type="button"
        variant="outline"
        onClick={onCancel}
        className="text-xs h-8 px-3"
      >
        {cancelLabel}
      </Button>
      <FormPrimaryButton type={submitType} disabled={submitDisabled} onClick={onSubmit}>
        {submitLabel}
      </FormPrimaryButton>
    </DialogFooter>
  );
}
