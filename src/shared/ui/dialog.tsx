import { XIcon } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as React from 'react';

import { Button } from '@/shared/ui/button';
import { cn, containsElement } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import { DIALOG_STYLES } from '@/core/theme/design-tokens';

export type DialogSize = 'sm' | 'md' | 'wide' | 'lg' | 'xl' | 'two-pane';

/**
 * 3-Tier Standard Dialog Sizes:
 * - 'sm': Dialog Kecil (Confirmations, Delete dialogs, Alerts, Mini Prompts)
 * - 'md': Dialog Sedang (Colony Komunitas, Forms, Feature dialogs - all dialogs smaller than Dialog Besar)
 * - 'wide': Dialog Sedang-Lebar (Detail & Form dialogs requiring max-w-lg)
 * - 'lg' / 'two-pane': Dialog Besar (User Settings, Edit Profile, Colony Settings, Channel Settings)
 */
export const dialogSizeClasses: Record<DialogSize, string> = {
  sm: DIALOG_STYLES.MODAL_SMALL_SIZE,
  md: DIALOG_STYLES.MODAL_MEDIUM_SIZE,
  wide: DIALOG_STYLES.MODAL_WIDE_SIZE,
  lg: cn(LAYOUT_DIALOG_SPACING.LARGE_CONTAINER, 'p-0'),
  xl: cn(LAYOUT_DIALOG_SPACING.LARGE_CONTAINER, 'p-0'),
  'two-pane': cn(LAYOUT_DIALOG_SPACING.TWO_PANE_CONTAINER, 'p-0'),
};

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    data-slot="dialog-overlay"
    tabIndex={-1}
    className={cn(
      'fixed inset-0 z-50 bg-backdrop outline-hidden data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = 'DialogOverlay';

function DialogContent({
  className,
  children,
  showCloseButton = true,
  showOverlay = true,
  overlayClassName,
  size,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & DialogContentProps) {
  const { t } = useTranslation();
  const isTwoPane =
    size === 'two-pane' ||
    size === 'lg' ||
    size === 'xl' ||
    (typeof className === 'string' &&
      (className.includes('TWO_PANE_CONTAINER') ||
        className.includes('MODAL_TWO_PANE') ||
        className.includes('MODAL_LARGE')));
  const resolvedSize: DialogSize = size ?? (isTwoPane ? 'two-pane' : 'md');

  return (
    <DialogPortal data-slot="dialog-portal">
      {showOverlay && <DialogOverlay className={overlayClassName} />}
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          isTwoPane
            ? 'fixed top-[50%] left-[50%] z-50 flex flex-col translate-x-[-50%] translate-y-[-50%] duration-200 outline-hidden data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]'
            : 'fixed top-[50%] left-[50%] z-50 flex flex-col max-h-[calc(100svh-2.5rem)] translate-x-[-50%] translate-y-[-50%] rounded-2xl border border-border bg-card p-5 sm:p-6 text-foreground shadow-2xl duration-200 outline-hidden overflow-hidden [&>form]:flex [&>form]:flex-col [&>form]:flex-1 [&>form]:min-h-0 [&>form]:overflow-hidden data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]',
          dialogSizeClasses[resolvedSize],
          className,
        )}
        {...props}
      >
        {/* Fallback hidden title and description to satisfy Radix accessibility requirements */}
        {!containsElement(children, [DialogTitle, DialogPrimitive.Title]) && (
          <DialogPrimitive.Title className="sr-only">{t('Dialog')}</DialogPrimitive.Title>
        )}
        {!containsElement(children, [DialogDescription, DialogPrimitive.Description]) && (
          <DialogPrimitive.Description className="sr-only">{t('Dialog description')}</DialogPrimitive.Description>
        )}
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="absolute top-5 right-5 sm:top-6 sm:right-6 z-20 flex size-6 items-center justify-center rounded-md text-muted-foreground/80 hover:text-foreground hover:bg-muted/80 transition-all focus:outline-none cursor-pointer disabled:pointer-events-none [&_svg]:size-4"
          >
            <XIcon />
            <span className="sr-only">{t('Close')}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        'flex flex-col gap-1 text-left pr-8 mb-2 shrink-0',
        className,
      )}
      {...props}
    />
  );
}

function DialogBody({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-body"
      className={cn(
        'flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar pr-1 py-1 space-y-3',
        className,
      )}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & DialogFooterProps) {
  const { t } = useTranslation();
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-3 mt-2 border-t border-border/40 shrink-0',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline" size="sm">{t('Close')}</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        'text-base leading-none font-semibold tracking-tight text-foreground',
        className,
      )}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-xs text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};

export * from './confirm-dialog';
export * from './small-dialog';
export * from './medium-dialog';
export * from './large-dialog';

export type DialogContentProps = {
  showCloseButton?: boolean;
  showOverlay?: boolean;
  overlayClassName?: string;
  size?: DialogSize;
};

export type DialogFooterProps = {
  showCloseButton?: boolean;
};
