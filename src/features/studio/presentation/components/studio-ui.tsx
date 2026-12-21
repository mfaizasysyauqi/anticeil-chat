import type { ReactNode } from 'react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { cn } from '@/shared/utils';

export interface SegmentedOption {
  value: string;
  hint: string;
}

export function FieldLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <p className="flex items-baseline justify-between gap-2 text-2xs font-medium text-muted-foreground">
      <span className="min-w-0 truncate">{children}</span>
      {hint && <span className="shrink-0 text-3xs text-muted-foreground/60">{hint}</span>}
    </p>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: readonly SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="grid gap-0.5 rounded-lg bg-muted/60 p-0.5"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = value === option.value;

        return (
          <Button
            key={option.value}
            type="button"
            size="xs"
            variant="ghost"
            className={cn(
              'h-7 min-w-0 justify-center rounded-md px-1.5 text-2xs font-medium',
              active
                ? 'bg-background text-foreground shadow-xs hover:bg-background'
                : 'text-muted-foreground hover:text-foreground',
            )}
            onClick={() => onChange(option.value)}
          >
            <span className="truncate">{t(option.hint)}</span>
          </Button>
        );
      })}
    </div>
  );
}

export function OptionSelect({
  value,
  onValueChange,
  options,
  placeholder,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SegmentedOption[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger size="sm" className={cn('w-full', className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-64">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} className="text-xs">
            {option.hint}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
