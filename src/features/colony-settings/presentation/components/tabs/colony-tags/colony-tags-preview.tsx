import { SettingsCard } from '@/shared/ui/settings-ui';
import type { ServerTagBadge } from '@/features/colony-settings/presentation/components/tabs/colony-tags-badges';

interface ColonyTagsPreviewProps {
  activeBadge: ServerTagBadge;
  selectedColor: string;
  tagName: string;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonyTagsPreview({
  activeBadge,
  selectedColor,
  tagName,
  t,
}: ColonyTagsPreviewProps) {
  return (
    <div className="w-full sm:w-80 shrink-0 sticky top-2">
      <SettingsCard padding="md" className="rounded-2xl overflow-hidden">
        <div className="text-xss font-bold uppercase tracking-wider text-muted-foreground mb-3 px-1">
          {t('Pratinjau Obrolan Live')}
        </div>

        <div className="space-y-4">
          {/* Message 1: Roka */}
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-full border border-destructive/50 bg-transparent flex items-center justify-center text-xs font-bold text-destructive shrink-0">
              🐱
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-bold text-destructive">Roka</span>
                <span className="text-xss text-muted-foreground">14:20</span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {t('anyone down for aram')}
              </div>
            </div>
          </div>

          {/* Message 2: hongo */}
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-full border border-success/50 bg-transparent flex items-center justify-center text-xs font-bold text-success shrink-0">
              🐸
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-bold text-success">hongo</span>
                <span className="text-xss text-muted-foreground">14:21</span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {t('count me in')}
              </div>
            </div>
          </div>

          {/* Message 3: Lily (WITH SERVER TAG) */}
          <div className="flex items-start gap-3 p-2 -mx-1.5 rounded-xl border border-primary/40 bg-transparent">
            <div className="relative shrink-0">
              <div className="size-9 rounded-full border-2 border-primary bg-transparent flex items-center justify-center text-xs font-bold text-primary">
                🐰
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold text-primary">Lily</span>

                {/* LIVE SERVER TAG BADGE */}
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-transparent border border-border text-xss font-bold">
                  {activeBadge.icon(selectedColor, 'w-3.5 h-3.5')}
                  <span
                    className="tracking-wider uppercase font-black"
                    style={{ color: selectedColor }}
                  >
                    {tagName || t('TAG')}
                  </span>
                </span>

                <span className="text-xss text-muted-foreground ml-auto">14:22</span>
              </div>
              <div className="text-xs text-foreground font-medium mt-0.5">
                {t('check out our new server tag!')}
              </div>
            </div>
          </div>

          {/* Message 4: sharon */}
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-full border border-border bg-transparent flex items-center justify-center text-xs font-bold text-foreground shrink-0">
              🦊
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-xs font-bold text-foreground">sharon</span>
                <span className="text-xss text-muted-foreground">14:22</span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {t('woah look at that badge!')}
              </div>
            </div>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
