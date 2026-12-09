import * as React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

export interface SettingsTableContainerProps
  extends React.HTMLAttributes<HTMLDivElement> {
  footer?: React.ReactNode;
}

export function SettingsTableContainer({
  className,
  footer,
  children,
  ...props
}: SettingsTableContainerProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-transparent overflow-hidden',
        className,
      )}
      {...props}
    >
      {children}
      {footer && (
        <div className="py-2.5 px-4 border-t border-border/60 bg-transparent text-[11px] text-muted-foreground flex items-center justify-between gap-2">
          {footer}
        </div>
      )}
    </div>
  );
}

export function SettingsTable({
  className,
  ...props
}: React.ComponentProps<typeof Table>) {
  return (
    <Table
      className={cn('w-full text-left text-xs text-muted-foreground', className)}
      {...props}
    />
  );
}

export function SettingsTableHeader({
  className,
  ...props
}: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="settings-table-header"
      className={cn(
        'bg-transparent text-[11px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border [&_tr]:border-b-0',
        className,
      )}
      {...props}
    />
  );
}

export function SettingsTableBody({
  className,
  ...props
}: React.ComponentProps<typeof TableBody>) {
  return (
    <TableBody
      className={cn('divide-y divide-border/60 bg-transparent', className)}
      {...props}
    />
  );
}

export function SettingsTableRow({
  className,
  ...props
}: React.ComponentProps<typeof TableRow>) {
  return (
    <TableRow
      className={cn(
        'border-b border-border/60 last:border-b-0 bg-transparent hover:bg-foreground/[0.025] transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function SettingsTableHead({
  className,
  ...props
}: React.ComponentProps<typeof TableHead>) {
  return (
    <TableHead
      className={cn(
        'py-3 px-4 text-left align-middle text-[11px] font-bold uppercase tracking-wider text-muted-foreground first:pl-4 last:pr-4 [&:has([role=checkbox])]:pl-4 [&:has([role=checkbox])]:pr-2',
        className,
      )}
      {...props}
    />
  );
}

export function SettingsTableCell({
  className,
  ...props
}: React.ComponentProps<typeof TableCell>) {
  return (
    <TableCell
      className={cn(
        'py-3 px-4 align-middle text-xs first:pl-4 last:pr-4 [&:has([role=checkbox])]:pl-4 [&:has([role=checkbox])]:pr-2',
        className,
      )}
      {...props}
    />
  );
}

export interface SettingsTableEmptyProps {
  colSpan: number;
  children: React.ReactNode;
  className?: string;
}

export function SettingsTableEmpty({
  colSpan,
  children,
  className,
}: SettingsTableEmptyProps) {
  return (
    <SettingsTableRow className="hover:bg-transparent">
      <SettingsTableCell
        colSpan={colSpan}
        className={cn('py-10 text-center text-xs text-muted-foreground', className)}
      >
        {children}
      </SettingsTableCell>
    </SettingsTableRow>
  );
}
