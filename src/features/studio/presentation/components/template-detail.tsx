import { useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Layers, Palette, Play } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import type { StudioTemplate } from '@/shared/api/studio/studio-api';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Switch } from '@/shared/ui/switch';
import { SubtitleStyleDialog } from './subtitle-style-dialog';
import { SubtitleSegmentsDialog } from './subtitle-segments-dialog';
import { SubtitleStage } from './subtitle-stage';
import { FieldLabel, Segmented } from './studio-ui';
import { SUBTITLE_STYLES } from './subtitle-style-presets';

const ASPECT_OPTIONS = [
  { value: '9:16', hint: '9:16' },
  { value: '16:9', hint: '16:9' },
  { value: '1:1', hint: '1:1' },
  { value: '4:5', hint: '4:5' },
] as const;

const SUBTITLE_POSITION_PRESETS = [
  { label: 'Bawah', value: 78 },
  { label: 'Tengah', value: 50 },
  { label: 'Atas', value: 12 },
] as const;

const SUBTITLE_ALIGN_OPTIONS = [
  { label: 'Kiri', value: 'left', icon: AlignLeft },
  { label: 'Tengah', value: 'center', icon: AlignCenter },
  { label: 'Kanan', value: 'right', icon: AlignRight },
] as const;

const SUBTITLE_ANIMATION_OPTIONS = [
  { value: 'none', hint: 'Tanpa' },
  { value: 'fade', hint: 'Fade' },
  { value: 'slide', hint: 'Slide' },
  { value: 'pop', hint: 'Pop' },
] as const;

const CAMERA_MOTION_OPTIONS = [
  { value: 'none', hint: 'Statis' },
  { value: 'zoom_in', hint: 'Zoom in' },
  { value: 'zoom_out', hint: 'Zoom out' },
] as const;

export interface TemplateDetailProps {
  template: StudioTemplate;
  videoFile: File | null;
  onVideoFile: (file: File | null) => void;
  clipStart: string;
  onClipStart: (value: string) => void;
  clipDuration: string;
  onClipDuration: (value: string) => void;
  aspect: string;
  onAspect: (value: string) => void;
  subtitles: boolean;
  onSubtitles: (value: boolean) => void;
  subtitleYPercent: number;
  onSubtitleYPercent: (value: number) => void;
  subtitleSegments: { start: string; end: string; position: string }[];
  onSubtitleSegments: (
    value: { start: string; end: string; position: string }[]
  ) => void;
  subtitleFontFamily: string;
  onSubtitleFontFamily: (value: string) => void;
  subtitleFontScale: string;
  onSubtitleFontScale: (value: string) => void;
  subtitleFontWeight: string;
  onSubtitleFontWeight: (value: string) => void;
  subtitleFontStyle: string;
  onSubtitleFontStyle: (value: string) => void;
  subtitleStyle: string;
  onSubtitleStyle: (value: string) => void;
  subtitleMaxWords: string;
  onSubtitleMaxWords: (value: string) => void;
  subtitleHighlight: boolean;
  onSubtitleHighlight: (value: boolean) => void;
  subtitleAlign: 'left' | 'center' | 'right';
  onSubtitleAlign: (value: 'left' | 'center' | 'right') => void;
  subtitleAnimation: string;
  onSubtitleAnimation: (value: string) => void;
  cameraMotion: string;
  onCameraMotion: (value: string) => void;
  uploadPercent: number | null;
  startPending: boolean;
  onStart: () => void;
  headerAction?: React.ReactNode;
}

export function TemplateDetail({
  template,
  videoFile,
  onVideoFile,
  clipStart,
  onClipStart,
  clipDuration,
  onClipDuration,
  aspect,
  onAspect,
  subtitles,
  onSubtitles,
  subtitleYPercent,
  onSubtitleYPercent,
  subtitleSegments,
  onSubtitleSegments,
  subtitleFontFamily,
  onSubtitleFontFamily,
  subtitleFontScale,
  onSubtitleFontScale,
  subtitleFontWeight,
  onSubtitleFontWeight,
  subtitleFontStyle,
  onSubtitleFontStyle,
  subtitleStyle,
  onSubtitleStyle,
  subtitleMaxWords,
  onSubtitleMaxWords,
  subtitleHighlight,
  onSubtitleHighlight,
  subtitleAlign,
  onSubtitleAlign,
  subtitleAnimation,
  onSubtitleAnimation,
  cameraMotion,
  onCameraMotion,
  uploadPercent,
  startPending,
  onStart,
  headerAction,
}: TemplateDetailProps) {
  const { t } = useTranslation();
  const [styleDialogOpen, setStyleDialogOpen] = useState(false);
  const [segmentsDialogOpen, setSegmentsDialogOpen] = useState(false);

  const usesManualTiming = (template.definition?.steps || []).some(
    (step) => step.params?.action === 'cut_clip'
  );

  const usesCutting = (template.definition?.steps || []).some(
    (step) =>
      step.params?.action === 'cut_clip' || step.params?.action === 'cut_selected_clips'
  );

  const styleSummary = [
    t(SUBTITLE_STYLES.find((option) => option.value === subtitleStyle)?.hint || subtitleStyle),
    subtitleFontFamily,
    subtitleFontScale === '0.8' ? t('Kecil') : subtitleFontScale === '1.3' ? t('Besar') : t('Sedang'),
  ].join(' · ');

  return (
    <div className="rounded-xl border border-border bg-card">
      <header className="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-2.5">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold">{template.name}</h2>
          {template.description && (
            <p className="truncate text-2xs text-muted-foreground">{template.description}</p>
          )}
        </div>
        {headerAction}
      </header>

      <div className="space-y-3 p-3">
        <section className="space-y-1.5">
          <FieldLabel>{t('File video')}</FieldLabel>
          <Input
            thin
            type="file"
            accept="video/*"
            onChange={(event) => onVideoFile(event.target.files?.[0] || null)}
          />
          {videoFile && (
            <p className="truncate text-2xs text-muted-foreground">{videoFile.name}</p>
          )}
        </section>

        <section className="space-y-1.5">
          <FieldLabel hint={t('TikTok, Reels, Shorts, YouTube')}>{t('Rasio video')}</FieldLabel>
          <Segmented options={ASPECT_OPTIONS} value={aspect} onChange={onAspect} />
        </section>

        {usesCutting && (
          <section className="space-y-1.5">
            <FieldLabel hint={t('Zoom halus saat klip dipotong')}>
              {t('Gerak kamera')}
            </FieldLabel>
            <Segmented
              options={CAMERA_MOTION_OPTIONS}
              value={cameraMotion}
              onChange={onCameraMotion}
            />
          </section>
        )}

        {usesManualTiming && (
          <section className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <FieldLabel>{t('Mulai detik ke-')}</FieldLabel>
              <Input
                thin
                type="number"
                min={0}
                value={clipStart}
                onChange={(event) => onClipStart(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <FieldLabel>{t('Durasi klip (detik)')}</FieldLabel>
              <Input
                thin
                type="number"
                min={1}
                value={clipDuration}
                onChange={(event) => onClipDuration(event.target.value)}
              />
            </div>
          </section>
        )}

        <section className="space-y-2 rounded-lg bg-muted/30 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold">{t('Subtitle')}</p>
              <p className="text-2xs text-muted-foreground">
                {t('Teks dari transkrip ditempel di klip.')}
              </p>
            </div>
            <Switch checked={subtitles} onCheckedChange={onSubtitles} />
          </div>

          {subtitles && (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <FieldLabel>{t('Posisi subtitle')}</FieldLabel>
                <SubtitleStage
                  aspect={aspect}
                  yPercent={subtitleYPercent}
                  onChange={onSubtitleYPercent}
                  style={subtitleStyle}
                  fontFamily={subtitleFontFamily}
                  fontScale={subtitleFontScale}
                  fontWeight={subtitleFontWeight}
                  fontStyle={subtitleFontStyle}
                  maxWords={subtitleMaxWords}
                  highlight={subtitleHighlight}
                  align={subtitleAlign}
                  animation={subtitleAnimation}
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {SUBTITLE_POSITION_PRESETS.map((preset) => (
                    <Button
                      key={preset.value}
                      type="button"
                      variant={subtitleYPercent === preset.value ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => onSubtitleYPercent(preset.value)}
                    >
                      {t(preset.label)}
                    </Button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {SUBTITLE_ALIGN_OPTIONS.map((option) => {
                    const AlignIcon = option.icon;
                    return (
                      <Button
                        key={option.value}
                        type="button"
                        variant={subtitleAlign === option.value ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => onSubtitleAlign(option.value)}
                      >
                        <AlignIcon className="size-3.5" />
                        {t(option.label)}
                      </Button>
                    );
                  })}
                </div>
                <div className="space-y-1">
                  <FieldLabel>{t('Animasi subtitle')}</FieldLabel>
                  <Segmented
                    options={SUBTITLE_ANIMATION_OPTIONS}
                    value={subtitleAnimation}
                    onChange={onSubtitleAnimation}
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-between"
                  onClick={() => setStyleDialogOpen(true)}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Palette className="size-3.5 shrink-0" />
                    <span className="truncate">{styleSummary}</span>
                  </span>
                  <span className="shrink-0 text-2xs text-muted-foreground">{t('Ubah')}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-between"
                  onClick={() => setSegmentsDialogOpen(true)}
                >
                  <span className="flex items-center gap-2">
                    <Layers className="size-3.5" />
                    {t('Posisi per bagian')}
                  </span>
                  <span className="text-2xs text-muted-foreground">
                    {subtitleSegments.length > 0
                      ? t('{{count}} bagian', { count: subtitleSegments.length })
                      : t('Opsional')}
                  </span>
                </Button>
              </div>
            </div>
          )}
        </section>

        <p className="text-2xs text-muted-foreground">
          {usesManualTiming
            ? t('Timing manual dipakai oleh step pemotongan tunggal.')
            : t('Batas klip ditentukan otomatis dari momen yang dipilih Atlas.')}
        </p>

        <Button size="sm" loading={startPending} onClick={onStart} className="w-full">
          <Play />
          {t('Jalankan template')}
        </Button>

        {uploadPercent !== null && (
          <div className="space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>
            <p className="text-2xs text-muted-foreground">
              {t('Mengunggah video... {{percent}}%', { percent: uploadPercent })}
            </p>
          </div>
        )}
      </div>

      <SubtitleStyleDialog
        open={styleDialogOpen}
        onOpenChange={setStyleDialogOpen}
        aspect={aspect}
        yPercent={subtitleYPercent}
        value={subtitleStyle}
        onChange={onSubtitleStyle}
        fontFamily={subtitleFontFamily}
        onFontFamily={onSubtitleFontFamily}
        fontScale={subtitleFontScale}
        onFontScale={onSubtitleFontScale}
        fontWeight={subtitleFontWeight}
        onFontWeight={onSubtitleFontWeight}
        fontStyle={subtitleFontStyle}
        onFontStyle={onSubtitleFontStyle}
        maxWords={subtitleMaxWords}
        onMaxWords={onSubtitleMaxWords}
        highlight={subtitleHighlight}
        onHighlight={onSubtitleHighlight}
      />

      <SubtitleSegmentsDialog
        open={segmentsDialogOpen}
        onOpenChange={setSegmentsDialogOpen}
        segments={subtitleSegments}
        onChange={onSubtitleSegments}
      />
    </div>
  );
}
