import { ChevronRight, Gamepad2, Link2 } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { PermissionsSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface ConnectedGamesSectionProps {
  allowGameDmsAndInvites: boolean;
  setAllowGameDmsAndInvites: (val: boolean) => void;
  gameDmsVisibility: 'all' | 'game-players' | 'none';
  setGameDmsVisibility: (val: 'all' | 'game-players' | 'none') => void;
  persistPermissions: (partial: Partial<PermissionsSettings>) => void;
  onNavigateSection?: (section: string) => void;
}

export function ConnectedGamesSection({
  allowGameDmsAndInvites,
  setAllowGameDmsAndInvites,
  gameDmsVisibility,
  setGameDmsVisibility,
  persistPermissions,
  onNavigateSection,
}: ConnectedGamesSectionProps) {
  const { t } = useTranslation();
  return (
      <div id="permissions-connected-games" className="space-y-4 scroll-mt-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {t('Messaging in Connected Games')}
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed mt-1">
              {t('These are settings for external apps and games that use Anticeil to power their social experiences.')}
            </p>
          </div>
          {/* Game badge icon */}
          <div className="size-11 rounded-2xl bg-linear-to-br from-accent-indigo/20 via-accent-purple/20 to-accent-pink/20 border border-primary/30 flex items-center justify-center text-primary shadow-xs shrink-0">
            <Gamepad2 className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4 shadow-xs">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Allow friends from games to send direct messages and invites')}
            </div>
            <div className="text-2xs text-muted-foreground leading-relaxed">
              {t("Let friends from connected games send DMs and invite me to play games, even when the game we play isn't open.")}
            </div>
          </div>
          <Switch
            checked={allowGameDmsAndInvites}
            onCheckedChange={(val) => {
              setAllowGameDmsAndInvites(val);
              persistPermissions({ allowGameDmsAndInvites: val });
            }}
          />
        </div>

        {/* Show Direct Messages in games */}
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="p-4 border-b border-border/60">
            <div className="text-xs font-semibold text-foreground">
              {t('Show Direct Messages in games')}
            </div>
            <div className="text-2xs text-muted-foreground leading-relaxed mt-0.5">
              {t('Read and respond to DMs directly from game chats.')}
            </div>
          </div>

          <div className="divide-y divide-border/60">
            {[
              {
                id: 'all' as const,
                label: t('Show all DMs'),
              },
              {
                id: 'game-players' as const,
                label: t('Show only DMs from people who also play the game'),
              },
              {
                id: 'none' as const,
                label: t("Don't show any DMs"),
              },
            ].map((opt) => {
              const isSelected = gameDmsVisibility === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setGameDmsVisibility(opt.id);
                    persistPermissions({ gameDmsVisibility: opt.id });
                  }}
                  className={cn(
                    'w-full p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer',
                    isSelected ? 'bg-primary/5' : 'hover:bg-muted/40'
                  )}
                >
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    )}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-background" />}
                  </div>
                  <span className={cn('text-xs', isSelected ? 'font-bold text-foreground' : 'text-foreground/90 font-medium')}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Related Settings card */}
        <div className="space-y-2 pt-1">
          <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Related Settings')}
          </div>
          <button
            type="button"
            onClick={() => {
              if (onNavigateSection) {
                onNavigateSection('connected-authorized-apps');
              } else if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'connected-authorized-apps' } }));
              }
            }}
            className="w-full p-3.5 rounded-xl border border-border bg-card/60 hover:bg-card hover:border-primary/40 flex items-center justify-between text-left transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted text-foreground group-hover:text-primary transition-colors">
                <Link2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Authorized Apps')}
                </div>
                <div className="text-2xs text-muted-foreground">
                  {t('Manage your games in Authorized Apps')}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
          </button>
        </div>
      </div>
  );
}
