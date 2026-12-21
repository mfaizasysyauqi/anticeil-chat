import { useTranslation } from '@/core/i18n';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils';
import { SubtitleStage } from './subtitle-stage';
import { FieldLabel, OptionSelect, Segmented } from './studio-ui';
import {
  SUBTITLE_FONTS,
  SUBTITLE_STYLES,
  getStylePreview,
} from './subtitle-style-presets';

const FONT_SIZES = [
  { value: '0.8', hint: 'Kecil' },
  { value: '1', hint: 'Sedang' },
  { value: '1.3', hint: 'Besar' },
] as const;

const FONT_WEIGHTS = [
  { value: 'normal', hint: 'Normal' },
  { value: 'bold', hint: 'Tebal' },
] as const;

const FONT_STYLES = [
  { value: 'normal', hint: 'Normal' },
  { value: 'italic', hint: 'Miring' },
] as const;

const SUBTITLE_DENSITIES = [
  { value: '1', hint: 'Per kata' },
  { value: '3', hint: 'Ringkas' },
  { value: '0', hint: 'Penuh' },
] as const;

const FONT_OPTIONS = SUBTITLE_FONTS.map((font) => ({ value: font, hint: font }));

export interface SubtitleStyleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aspect: string;
  yPercent: number;
  value: string;
  onChange: (value: string) => void;
  fontFamily: string;
  onFontFamily: (value: string) => void;
  fontScale: string;
  onFontScale: (value: string) => void;
  fontWeight: string;
  onFontWeight: (value: string) => void;
  fontStyle: string;
  onFontStyle: (value: string) => void;
  maxWords: string;
  onMaxWords: (value: string) => void;
  highlight: boolean;
  onHighlight: (value: boolean) => void;
}

export function SubtitleStyleDialog({
  open,
  onOpenChange,
  aspect,
  yPercent,
  value,
  onChange,
  fontFamily,
  onFontFamily,
  fontScale,
  onFontScale,
  fontWeight,
  onFontWeight,
  fontStyle,
  onFontStyle,
  maxWords,
  onMaxWords,
  highlight,
  onHighlight,
}: SubtitleStyleDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('Gaya & font subtitle')}</DialogTitle>
          <DialogDescription>
            {t('Semua perubahan langsung tampil di pratinjau di bawah.')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          <SubtitleStage
            aspect={aspect}
            yPercent={yPercent}
            style={value}
            fontFamily={fontFamily}
            fontScale={fontScale}
            fontWeight={fontWeight}
            fontStyle={fontStyle}
            maxWords={maxWords}
            highlight={highlight}
            stageHeightClass="h-52"
          />

          <section className="space-y-1.5">
            <FieldLabel hint={`${SUBTITLE_STYLES.length} gaya`}>{t('Gaya')}</FieldLabel>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {SUBTITLE_STYLES.map((option) => {
                const preview = getStylePreview(option.value);
                const active = value === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onChange(option.value)}
                    aria-pressed={active}
                    className={cn(
                      'group overflow-hidden rounded-lg border text-left transition-colors cursor-pointer',
                      active
                        ? 'border-primary ring-1 ring-primary'
                        : 'border-border/60 hover:border-primary/40',
                    )}
                  >
                    <span className="relative flex h-12 w-full items-center justify-center overflow-hidden bg-gradient-to-br from-zinc-800 via-zinc-900 to-black px-1.5">
                      <span
                        className={cn(
                          'max-w-full truncate leading-tight',
                          preview.className,
                          '!text-xs',
                        )}
                        style={{ ...preview.style, fontFamily }}
                      >
                        {t('Contoh')}
                      </span>
                    </span>
                    <span className="block truncate px-1.5 py-1 text-2xs font-medium text-muted-foreground group-hover:text-foreground">
                      {t(option.hint)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <FieldLabel>{t('Font')}</FieldLabel>
              <OptionSelect
                value={fontFamily}
                onValueChange={onFontFamily}
                options={FONT_OPTIONS}
              />
            </div>
            <div className="space-y-1">
              <FieldLabel>{t('Ukuran')}</FieldLabel>
              <Segmented options={FONT_SIZES} value={fontScale} onChange={onFontScale} />
            </div>
            <div className="space-y-1">
              <FieldLabel>{t('Ketebalan')}</FieldLabel>
              <Segmented options={FONT_WEIGHTS} value={fontWeight} onChange={onFontWeight} />
            </div>
            <div className="space-y-1">
              <FieldLabel>{t('Gaya huruf')}</FieldLabel>
              <Segmented options={FONT_STYLES} value={fontStyle} onChange={onFontStyle} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <FieldLabel>{t('Kepadatan')}</FieldLabel>
              <Segmented options={SUBTITLE_DENSITIES} value={maxWords} onChange={onMaxWords} />
            </div>
          </section>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-2.5 py-2">
            <div className="min-w-0">
              <p className="text-2xs font-semibold text-foreground">
                {t('Highlight kata saat dibaca')}
              </p>
              <p className="text-3xs text-muted-foreground">
                {t('Kata yang sedang diucapkan berubah warna.')}
              </p>
            </div>
            <Switch checked={highlight} onCheckedChange={onHighlight} />
          </div>
        </DialogBody>

        <DialogFooter>
          <Button size="sm" onClick={() => onOpenChange(false)}>
            {t('Selesai')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
