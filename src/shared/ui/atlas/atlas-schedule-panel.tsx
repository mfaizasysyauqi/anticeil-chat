import { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MinusCircle,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import type { AtlasSchedule, AtlasScheduleRun } from '@/shared/contracts/atlas-agent/index';
import type { AtlasScheduleState } from '@/shared/hooks/atlas/use-atlas-schedule';

const INTERVAL_PRESETS = [5, 15, 60, 360, 1440];

function intervalLabel(minutes: number, t: (key: string, params?: Record<string, any>) => string) {
  if (minutes >= 1440) return t('{{count}} hari', { count: Math.round(minutes / 1440) });
  if (minutes >= 60) return t('{{count}} jam', { count: Math.round(minutes / 60) });
  return t('{{count}} menit', { count: minutes });
}

function formatDate(value?: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}

export function AtlasSchedulePanel({
  schedule,
  modelId,
}: {
  schedule: AtlasScheduleState;
  modelId: string;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(1440);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrompt, setEditPrompt] = useState('');
  const [editInterval, setEditInterval] = useState(1440);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  const intervalOptions = useMemo(
    () => INTERVAL_PRESETS.filter((value) => value >= schedule.usage.minIntervalMinutes),
    [schedule.usage.minIntervalMinutes],
  );

  const handleCreate = async () => {
    const content = prompt.trim();
    if (!content || !schedule.canCreate || isSaving) return;
    setIsSaving(true);
    const ok = await schedule.createSchedule({
      title: title.trim(),
      prompt: content,
      intervalMinutes,
      modelId,
    });
    if (ok) {
      setTitle('');
      setPrompt('');
    }
    setIsSaving(false);
  };

  const startEdit = (item: AtlasSchedule) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditPrompt(item.prompt);
    setEditInterval(item.intervalMinutes);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editPrompt.trim() || isSaving) return;
    setIsSaving(true);
    const ok = await schedule.updateSchedule(id, {
      title: editTitle.trim(),
      prompt: editPrompt.trim(),
      intervalMinutes: editInterval,
    });
    if (ok) setEditingId(null);
    setIsSaving(false);
  };

  const handleDelete = async (id: string) => {
    setIsSaving(true);
    await schedule.deleteSchedule(id);
    setPendingDeleteId(null);
    setIsSaving(false);
  };

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">{t('Jadwal Atlas')}</h2>
        <p className="text-2xs text-muted-foreground">
          {t('Atlas menjalankan perintah ini otomatis sesuai jadwal, walaupun Anda sedang offline.')}
        </p>
      </div>

      <div className="rounded-xl border border-border/40 bg-card p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-2xs font-semibold text-foreground">
            <CalendarClock className="size-3.5 text-primary" />
            {schedule.planName}
          </span>
          <span className="text-2xs text-muted-foreground">
            {t('{{count}} / {{max}} jadwal aktif', {
              count: schedule.usage.activeCount,
              max: schedule.usage.maxItems,
            })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-xss text-muted-foreground">
          <span>
            {t('{{count}} / {{max}} run hari ini', {
              count: schedule.usage.runsToday,
              max: schedule.usage.maxRunsPerDay,
            })}
          </span>
          <span>
            {t('Interval minimum: {{interval}}', {
              interval: intervalLabel(schedule.usage.minIntervalMinutes, t),
            })}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border/40 bg-card p-3.5 space-y-2.5">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          placeholder={t('Judul jadwal (opsional)')}
          className="h-8 text-xs"
        />
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          maxLength={schedule.maxPromptChars}
          rows={2}
          placeholder={t('Perintah yang dijalankan Atlas, misalnya "Ringkas pesan penting semalam".')}
          className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <div className="flex items-center justify-between gap-2">
          <select
            value={intervalMinutes}
            onChange={(event) => setIntervalMinutes(Number(event.target.value))}
            className="h-7 rounded-md border border-border bg-background px-2 text-2xs text-foreground"
          >
            {intervalOptions.map((value) => (
              <option key={value} value={value}>
                {t('Setiap {{interval}}', { interval: intervalLabel(value, t) })}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            disabled={!prompt.trim() || !schedule.canCreate || isSaving}
            onClick={handleCreate}
            className="h-7 px-3 text-2xs cursor-pointer"
          >
            <Plus className="size-3.5" />
            {t('Buat jadwal')}
          </Button>
        </div>
        {!schedule.canCreate && (
          <p className="text-xss text-warning-text">
            {t('Batas jadwal aktif paket {{plan}} tercapai. Hapus jadwal lain atau upgrade paket.', {
              plan: schedule.planName,
            })}
          </p>
        )}
        {schedule.error && <p className="text-xss text-destructive">{t(schedule.error)}</p>}
      </div>

      <div className="space-y-2">
        {schedule.schedules.length === 0 && (
          <p className="rounded-xl border border-dashed border-border px-3.5 py-6 text-center text-2xs text-muted-foreground">
            {t('Belum ada jadwal. Buat jadwal pertama Anda di atas.')}
          </p>
        )}

        {schedule.schedules.map((item) => (
          <div key={item.id} className="rounded-xl border border-border/40 bg-card p-3 space-y-2">
            {editingId === item.id ? (
              <>
                <Input
                  value={editTitle}
                  onChange={(event) => setEditTitle(event.target.value)}
                  maxLength={120}
                  placeholder={t('Judul jadwal (opsional)')}
                  className="h-8 text-xs"
                />
                <textarea
                  value={editPrompt}
                  onChange={(event) => setEditPrompt(event.target.value)}
                  maxLength={schedule.maxPromptChars}
                  rows={2}
                  className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={editInterval}
                    onChange={(event) => setEditInterval(Number(event.target.value))}
                    className="h-7 rounded-md border border-border bg-background px-2 text-2xs text-foreground"
                  >
                    {intervalOptions.map((value) => (
                      <option key={value} value={value}>
                        {t('Setiap {{interval}}', { interval: intervalLabel(value, t) })}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-2xs cursor-pointer"
                      onClick={() => setEditingId(null)}
                    >
                      <X className="size-3.5" />
                      {t('Batal')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 px-2 text-2xs cursor-pointer"
                      disabled={!editPrompt.trim() || isSaving}
                      onClick={() => handleSaveEdit(item.id)}
                    >
                      <Check className="size-3.5" />
                      {t('Simpan')}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {item.title || t('Jadwal tanpa judul')}
                    </p>
                    <p className="text-2xs text-muted-foreground whitespace-pre-wrap break-words">
                      {item.prompt}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-1.5 py-0.5 text-xss ${
                      item.status === 'active'
                        ? 'border-success/30 bg-success/10 text-success-text'
                        : 'border-border bg-muted/40 text-muted-foreground'
                    }`}
                  >
                    {item.status === 'active' ? t('Aktif') : t('Dijeda')}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xss text-muted-foreground">
                    <Clock className="size-3" />
                    {t('Setiap {{interval}} · berikutnya {{next}}', {
                      interval: intervalLabel(item.intervalMinutes, t),
                      next: formatDate(item.nextRunAt),
                    })}
                  </span>

                  {pendingDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xss text-muted-foreground">{t('Hapus jadwal ini?')}</span>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="h-6 px-2 text-xss cursor-pointer"
                        disabled={isSaving}
                        onClick={() => handleDelete(item.id)}
                      >
                        {t('Ya, hapus')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xss cursor-pointer"
                        onClick={() => setPendingDeleteId(null)}
                      >
                        {t('Batal')}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={item.status === 'active' ? t('Jeda') : t('Aktifkan')}
                        className="size-6 cursor-pointer"
                        onClick={() => schedule.toggleStatus(item.id)}
                      >
                        {item.status === 'active' ? (
                          <Pause className="size-3" />
                        ) : (
                          <Play className="size-3" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={t('Edit')}
                        className="size-6 cursor-pointer"
                        onClick={() => startEdit(item)}
                      >
                        <Pencil className="size-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={t('Hapus')}
                        className="size-6 cursor-pointer text-destructive"
                        onClick={() => setPendingDeleteId(item.id)}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-2xs font-semibold text-muted-foreground label-caps">
            {t('Riwayat run')}
          </h3>
          {schedule.runs.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xss cursor-pointer"
              onClick={() => schedule.clearRuns()}
            >
              {t('Bersihkan riwayat')}
            </Button>
          )}
        </div>

        {schedule.runs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-3.5 py-4 text-center text-2xs text-muted-foreground">
            {t('Belum ada run. Hasil jadwal akan muncul di sini.')}
          </p>
        ) : (
          schedule.runs.map((run: AtlasScheduleRun) => (
            <div key={run.id} className="rounded-lg border border-border/40 bg-card px-3 py-2">
              <button
                type="button"
                onClick={() => setExpandedRunId((prev) => (prev === run.id ? null : run.id))}
                className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="flex min-w-0 items-center gap-1.5 text-2xs">
                  {run.status === 'success' && <CheckCircle2 className="size-3.5 shrink-0 text-success" />}
                  {run.status === 'error' && <XCircle className="size-3.5 shrink-0 text-destructive" />}
                  {run.status === 'skipped' && (
                    <MinusCircle className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate text-foreground">{run.title || t('Tanpa judul')}</span>
                  <span className="shrink-0 text-muted-foreground">{formatDate(run.createdAt)}</span>
                </span>
                {expandedRunId === run.id ? (
                  <ChevronUp className="size-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                )}
              </button>

              {expandedRunId === run.id && (
                <pre className="mt-2 whitespace-pre-wrap break-words rounded-md bg-muted/40 p-2 text-xss text-foreground">
                  {run.error || run.output || t('Tidak ada output.')}
                </pre>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
