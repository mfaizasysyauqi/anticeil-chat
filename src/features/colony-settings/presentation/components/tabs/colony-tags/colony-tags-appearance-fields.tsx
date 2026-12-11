import type { Dispatch, RefObject, SetStateAction } from 'react';
import { ChevronDown, ChevronUp, Info, Pipette } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { SettingsBanner, SettingsField } from '@/shared/ui/settings-ui';
import type { ServerTagBadge, TagColorOption } from '@/features/colony-settings/presentation/components/tabs/colony-tags-badges';

interface ColonyTagsAppearanceFieldsProps {
  tagName: string;
  setTagName: Dispatch<SetStateAction<string>>;
  activeBadge: ServerTagBadge;
  selectedColor: string;
  setSelectedColor: Dispatch<SetStateAction<string>>;
  visibleBadges: ServerTagBadge[];
  selectedBadgeId: string;
  setSelectedBadgeId: Dispatch<SetStateAction<string>>;
  showAllBadges: boolean;
  setShowAllBadges: Dispatch<SetStateAction<boolean>>;
  colorOptions: TagColorOption[];
  colorPickerInputRef: RefObject<HTMLInputElement | null>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonyTagsAppearanceFields({
  tagName,
  setTagName,
  activeBadge,
  selectedColor,
  setSelectedColor,
  visibleBadges,
  selectedBadgeId,
  setSelectedBadgeId,
  showAllBadges,
  setShowAllBadges,
  colorOptions,
  colorPickerInputRef,
  t,
}: ColonyTagsAppearanceFieldsProps) {
  return (
    <>
      {/* Choose Name Section */}
      <SettingsField
        label={t('Nama Colony Tag')}
        action={
          <span className="text-2xs text-muted-foreground">
            {t('Maksimal 4 karakter huruf & angka.')}
          </span>
        }
      >
        <div className="relative flex items-center bg-transparent border border-border rounded-lg px-3.5 h-11 focus-within:border-primary transition-colors">
          <div className="mr-3 flex items-center justify-center shrink-0">
            {activeBadge.icon(selectedColor, 'w-5 h-5')}
          </div>
          <input
            type="text"
            value={tagName}
            maxLength={4}
            onChange={(e) => {
              const cleaned = e.target.value
                .replace(/[^a-zA-Z0-9]/g, '')
                .slice(0, 4)
                .toUpperCase();
              setTagName(cleaned);
            }}
            placeholder="ATLA"
            className="bg-transparent text-sm font-bold tracking-wider text-foreground placeholder:text-muted-foreground/40 focus:outline-none w-full uppercase"
          />
        </div>
      </SettingsField>

      <SettingsBanner icon={<Info className="w-4 h-4 text-muted-foreground" />}>
        {t(
          'Mengubah Colony Tag akan secara otomatis memperbarui lencana pada semua anggota komunitas.'
        )}
      </SettingsBanner>

      {/* Choose Badge Section */}
      <SettingsField
        label={t('Pilih Ikon Lencana (Badge)')}
        hint={t('Pilih simbol visual yang mewakili identitas komunitas Anda.')}
      >
        <div className="grid grid-cols-5 gap-2.5">
          {visibleBadges.map((badge) => {
            const isSelected = selectedBadgeId === badge.id;
            return (
              <button
                key={badge.id}
                type="button"
                onClick={() => setSelectedBadgeId(badge.id)}
                className={cn(
                  'h-14 rounded-xl flex items-center justify-center border bg-transparent transition-all cursor-pointer',
                  isSelected
                    ? 'border-primary ring-1 ring-primary/50 scale-105'
                    : 'border-border hover:border-foreground/45',
                )}
                title={badge.name}
              >
                {badge.icon(
                  isSelected ? selectedColor : 'var(--muted-foreground)',
                  'w-6 h-6 transition-transform',
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAllBadges((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-semibold pt-1 transition-colors cursor-pointer"
        >
          <span>{showAllBadges ? t('Tampilkan lebih sedikit') : t('Tampilkan semua lencana')}</span>
          {showAllBadges ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>
      </SettingsField>

      {/* Choose Color Section */}
      <SettingsField label={t('Pilih Warna Lencana & Tag')}>
        <div className="grid grid-cols-5 gap-2.5">
          {colorOptions.map((c) => {
            const isSelected =
              selectedColor.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedColor(c.hex)}
                className={cn(
                  'h-12 rounded-xl flex items-center justify-center border bg-transparent transition-all cursor-pointer',
                  isSelected
                    ? 'border-primary ring-1 ring-primary/50 scale-105'
                    : 'border-border hover:border-foreground/45',
                )}
                title={c.name}
              >
                {activeBadge.icon(c.hex, 'w-5 h-5')}
              </button>
            );
          })}

          {/* Custom Pipette Eyedropper */}
          <button
            type="button"
            onClick={() => colorPickerInputRef.current?.click()}
            className={cn(
              'h-12 rounded-xl flex items-center justify-center border bg-transparent transition-all cursor-pointer',
              !colorOptions.some(
                (c) => c.hex.toLowerCase() === selectedColor.toLowerCase(),
              )
                ? 'border-primary ring-1 ring-primary/50 scale-105'
                : 'border-border hover:border-foreground/45',
            )}
            title={t('Pilih Warna Kustom')}
          >
            <Pipette className="w-4 h-4 text-muted-foreground hover:text-foreground" />
          </button>
        </div>
      </SettingsField>
    </>
  );
}
