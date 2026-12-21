import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';

export function PanelHeader({
  title,
  subtitle,
  onBack,
  actions,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 bg-card/40 px-4 py-3 md:px-6">
      <div className="flex min-w-0 items-start gap-2">
        {onBack && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            onClick={onBack}
            aria-label={t('Kembali')}
          >
            <ChevronLeft />
          </Button>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
          {subtitle && <p className="truncate text-2xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
    </div>
  );
}

export function MeetingMeta({
  createdAt,
  durationMs,
  segments,
}: {
  createdAt: string;
  durationMs: number;
  segments: number;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-muted-foreground tabular-nums">
      <span>{notetakerTime.formatMeetingDate(createdAt)}</span>
      {durationMs > 0 && (
        <>
          <span aria-hidden>·</span>
          <span>{notetakerTime.formatDuration(durationMs)}</span>
        </>
      )}
      <span aria-hidden>·</span>
      <span>{t('{{count}} potongan transkrip', { count: segments })}</span>
    </div>
  );
}

export function NotesSection({
  title,
  icon,
  children,
  actions,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <header className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="flex size-5 items-center justify-center rounded-md bg-primary/10 text-primary [&_svg]:size-3">
            {icon}
          </span>
          {title}
        </h3>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function TranscriptEntry({ offsetMs, text }: { offsetMs: number; text: string }) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="mt-0.5 shrink-0 rounded bg-muted/60 px-1.5 py-0.5 font-mono text-2xs leading-4 text-muted-foreground tabular-nums">
        {notetakerTime.formatTimestamp(offsetMs)}
      </span>
      <p className="min-w-0 leading-relaxed text-foreground">{text}</p>
    </div>
  );
}
