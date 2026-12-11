import { ChevronRight, Palette } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { useTranslation } from '@/core/i18n/index';
import type { AccessibilitySettings } from '@/features/user-settings/data/datasources/user-settings-api';

export interface AccessibilityColorContrastSectionProps {
  saturationLevel: number;
  setSaturationLevel: (v: number) => void;
  applySaturationCustomColors: boolean;
  setApplySaturationCustomColors: (v: boolean) => void;
  enableHighContrast: boolean;
  setEnableHighContrast: (v: boolean) => void;
  syncContrastSettings: boolean;
  setSyncContrastSettings: (v: boolean) => void;
  roleColorsDisplay: 'names' | 'dot' | 'none';
  setRoleColorsDisplay: (v: 'names' | 'dot' | 'none') => void;
  officialMessagesStyle: 'default' | 'contrast' | 'plain';
  setOfficialMessagesStyle: (v: 'default' | 'contrast' | 'plain') => void;
  showOnOffIndicators: boolean;
  setShowOnOffIndicators: (v: boolean) => void;
  onNavigateSection?: (section: string) => void;
  persistAccessibility: (partial: Partial<AccessibilitySettings>) => void;
  persistAccessibilityDebounced: (partial: Partial<AccessibilitySettings>) => void;
}

export function AccessibilityColorContrastSection({
  saturationLevel,
  setSaturationLevel,
  applySaturationCustomColors,
  setApplySaturationCustomColors,
  enableHighContrast,
  setEnableHighContrast,
  syncContrastSettings,
  setSyncContrastSettings,
  roleColorsDisplay,
  setRoleColorsDisplay,
  officialMessagesStyle,
  setOfficialMessagesStyle,
  showOnOffIndicators,
  setShowOnOffIndicators,
  onNavigateSection,
  persistAccessibility,
  persistAccessibilityDebounced,
}: AccessibilityColorContrastSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="accessibility-color-contrast" className="scroll-mt-[230px] space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Color & Contrast')}</h2>
      </div>

      {/* Saturation */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-foreground">{t('Saturation')}</span>
          <span className="text-2xs text-success-text font-mono font-bold">{saturationLevel}%</span>
        </div>
        <div className="text-2xs text-muted-foreground leading-relaxed">
          {t(
            'Reduce the saturation of colors within the app, for those with color sensitivities. This does not affect the saturation of images, videos, role colors or other user content.',
          )}
        </div>
        <div className="pt-2">
          <input
            type="range"
            min="0"
            max="100"
            step="10"
            value={saturationLevel}
            onChange={(e) => {
              const val = Number(e.target.value);
              setSaturationLevel(val);
              persistAccessibilityDebounced({ saturationLevel: val });
            }}
            className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-xss text-muted-foreground font-mono mt-1">
            <span>0%</span>
            <span>20%</span>
            <span>40%</span>
            <span>60%</span>
            <span>80%</span>
            <span className="text-success-text font-bold">100%</span>
          </div>
        </div>
      </div>

      {/* Switches */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div>
            <div className="text-xs font-bold text-foreground">{t('Apply saturation setting to custom colors')}</div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('Apply the above setting to custom color choices, like role colors.')}
            </div>
          </div>
          <Switch
            checked={applySaturationCustomColors}
            onCheckedChange={(val) => {
              setApplySaturationCustomColors(val);
              persistAccessibility({ applySaturationCustomColors: val });
            }}
          />
        </div>

        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div>
            <div className="text-xs font-bold text-foreground">{t('Enable High Contrast Mode')}</div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('Enhance visibility with bold colors and sharp contrast.')}
            </div>
          </div>
          <Switch
            checked={enableHighContrast}
            onCheckedChange={(val) => {
              setEnableHighContrast(val);
              persistAccessibility({ enableHighContrast: val });
            }}
          />
        </div>

        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div>
            <div className="text-xs font-bold text-foreground">{t('Sync contrast settings')}</div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t("This allows Anticeil to use your computer's contrast theme. Learn more about contrast settings.")}
            </div>
          </div>
          <Switch
            checked={syncContrastSettings}
            onCheckedChange={(val) => {
              setSyncContrastSettings(val);
              persistAccessibility({ syncContrastSettings: val });
            }}
          />
        </div>
      </div>

      {/* Role Colors Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-border/50">
        <div className="flex-1">
          <div className="text-xs font-bold text-foreground">{t('Role Colors')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Choose how you would like role colors to be displayed.')}
          </div>
        </div>
        <div className="w-full sm:w-56 shrink-0">
          <FormDropdown
            size="sm"
            value={roleColorsDisplay}
            onChange={(val) => {
              setRoleColorsDisplay(val as any);
              persistAccessibility({ roleColorsDisplay: val as any });
            }}
            options={[
              { value: 'names', label: t('In names') },
              { value: 'dot', label: t('As dot next to names') },
              { value: 'none', label: t('None') },
            ]}
          />
        </div>
      </div>

      {/* Official Messages Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-border/50">
        <div className="flex-1">
          <div className="text-xs font-bold text-foreground">{t('Official Messages')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Choose how official developer messages look on verified colonies that support it.')}
          </div>
        </div>
        <div className="w-full sm:w-56 shrink-0">
          <FormDropdown
            size="sm"
            value={officialMessagesStyle}
            onChange={(val) => {
              setOfficialMessagesStyle(val as any);
              persistAccessibility({ officialMessagesStyle: val as any });
            }}
            options={[
              { value: 'default', label: t('Default') },
              { value: 'contrast', label: t('High Contrast') },
              { value: 'plain', label: t('Plain') },
            ]}
          />
        </div>
      </div>

      {/* Show on/off indicators */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
        <div>
          <div className="text-xs font-bold text-foreground">{t('Show on/off indicators')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('On forms, menus and settings, on/off toggles will have icons.')}
          </div>
        </div>
        <Switch
          checked={showOnOffIndicators}
          onCheckedChange={(val) => {
            setShowOnOffIndicators(val);
            persistAccessibility({ showOnOffIndicators: val });
          }}
        />
      </div>

      {/* Related Settings card */}
      <div className="space-y-2 pt-1">
        <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Related Settings')}
        </div>
        <div
          onClick={() => {
            onNavigateSection?.('appearance');
            setTimeout(() => {
              document.getElementById('appearance-theme')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }}
          className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card hover:bg-muted/40 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                {t('Appearance')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t('Change your app theme')}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
        </div>
      </div>
    </div>
  );
}
