import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { AccessibilitySettings } from '@/features/user-settings/data/datasources/user-settings-api';

export interface AccessibilityVisualDensitySectionProps {
  uiDensity: 'compact' | 'default' | 'spacious';
  setUiDensity: (v: 'compact' | 'default' | 'spacious') => void;
  chatMessageDisplay: 'default' | 'compact';
  setChatMessageDisplay: (v: 'default' | 'compact') => void;
  spaceMessageGroups: number;
  setSpaceMessageGroups: (v: number) => void;
  zoomLevel: number;
  setZoomLevel: (v: number) => void;
  persistAccessibility: (partial: Partial<AccessibilitySettings>) => void;
  persistAccessibilityDebounced: (partial: Partial<AccessibilitySettings>) => void;
}

export function AccessibilityVisualDensitySection({
  uiDensity,
  setUiDensity,
  chatMessageDisplay,
  setChatMessageDisplay,
  spaceMessageGroups,
  setSpaceMessageGroups,
  zoomLevel,
  setZoomLevel,
  persistAccessibility,
  persistAccessibilityDebounced,
}: AccessibilityVisualDensitySectionProps) {
  const { t } = useTranslation();

  return (
    <div id="accessibility-visual-density" className="scroll-mt-[230px] space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Visual Density')}</h2>
      </div>

      {/* UI Density */}
      <div className="space-y-3">
        <div>
          <div className="text-xs font-bold text-foreground">{t('UI Density')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Adjust the space between colony, channel, and member lists.')}
          </div>
        </div>
        <div className="space-y-2">
          {[
            { id: 'compact', title: t('Compact') },
            { id: 'default', title: t('Default') },
            { id: 'spacious', title: t('Spacious') },
          ].map((d) => {
            const isSelected = uiDensity === d.id;
            return (
              <div
                key={d.id}
                onClick={() => {
                  setUiDensity(d.id as any);
                  persistAccessibility({ uiDensity: d.id as any });
                }}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer',
                  isSelected
                    ? 'bg-primary/5 border-primary'
                    : 'bg-card border-border/70 hover:bg-muted/30',
                )}
              >
                <div
                  className={cn(
                    'size-4 rounded-full border-2 flex items-center justify-center transition-all',
                    isSelected ? 'border-primary' : 'border-muted-foreground/50',
                  )}
                >
                  {isSelected && <div className="size-2 rounded-full bg-primary" />}
                </div>
                <span className="text-xs font-semibold text-foreground">{d.title}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chat Message Display */}
      <div className="space-y-3 pt-2">
        <div>
          <div className="text-xs font-bold text-foreground">{t('Chat Message Display')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Change the appearance of chat messages.')}
          </div>
        </div>
        <div className="space-y-2">
          {[
            { id: 'default', title: t('Default'), desc: t('Beautiful, spacious, and shows user avatars') },
            { id: 'compact', title: t('Compact'), desc: t('Fits more messages on screen at once, hides avatars') },
          ].map((m) => {
            const isSelected = chatMessageDisplay === m.id;
            return (
              <div
                key={m.id}
                onClick={() => {
                  setChatMessageDisplay(m.id as any);
                  persistAccessibility({ chatMessageDisplay: m.id as any });
                }}
                className={cn(
                  'flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer',
                  isSelected
                    ? 'bg-primary/5 border-primary'
                    : 'bg-card border-border/70 hover:bg-muted/30',
                )}
              >
                <div className="mt-0.5 shrink-0">
                  <div
                    className={cn(
                      'size-4 rounded-full border-2 flex items-center justify-center transition-all',
                      isSelected ? 'border-primary' : 'border-muted-foreground/50',
                    )}
                  >
                    {isSelected && <div className="size-2 rounded-full bg-primary" />}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-bold text-foreground">{m.title}</div>
                  <div className="text-2xs text-muted-foreground mt-0.5">{m.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Space Between Message Groups */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-foreground">{t('Space Between Message Groups')}</span>
          <span className="text-2xs text-success-text font-mono font-bold">{spaceMessageGroups}px</span>
        </div>
        <div className="text-2xs text-muted-foreground">{t('Adjust the spacing between message groups.')}</div>
        <div className="pt-2">
          <input
            type="range"
            min="0"
            max="24"
            step="4"
            value={spaceMessageGroups}
            onChange={(e) => {
              const val = Number(e.target.value);
              setSpaceMessageGroups(val);
              persistAccessibilityDebounced({ spaceMessageGroups: val });
            }}
            className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-xss text-muted-foreground font-mono mt-1">
            <span>0px</span>
            <span>4px</span>
            <span>8px</span>
            <span className="text-success-text font-bold">16px</span>
            <span>24px</span>
          </div>
        </div>
      </div>

      {/* Zoom Level */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-foreground">{t('Zoom level')}</span>
          <span className="text-2xs text-success-text font-mono font-bold">{zoomLevel}%</span>
        </div>
        <div className="text-2xs text-muted-foreground">
          {t('Adjust the size of the interface. You can also change this with ctrl +/-.')}
        </div>
        <div className="pt-2">
          <input
            type="range"
            min="50"
            max="200"
            step="5"
            value={zoomLevel}
            onChange={(e) => {
              const val = Number(e.target.value);
              setZoomLevel(val);
              persistAccessibilityDebounced({ zoomLevel: val });
            }}
            className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-xss text-muted-foreground font-mono mt-1">
            <span>50</span>
            <span>67</span>
            <span>75</span>
            <span>80</span>
            <span>90</span>
            <span className="text-success-text font-bold">100</span>
            <span>110</span>
            <span>125</span>
            <span>150</span>
            <span>175</span>
            <span>200</span>
          </div>
        </div>
      </div>
    </div>
  );
}
