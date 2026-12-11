import { Gamepad2, ChevronRight } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { RegisteredGame } from '@/features/user-settings/data/datasources/games-apps-api';
import type { ActivityPrivacySettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface ActivityShareSectionProps {
  shareMyActivity: boolean;
  setShareMyActivity: (value: boolean) => void;
  shareWhenOnline: boolean;
  setShareWhenOnline: (value: boolean) => void;
  shareWhenStreaming: boolean;
  setShareWhenStreaming: (value: boolean) => void;
  persistActivityPrivacy: (partial: Partial<ActivityPrivacySettings>) => void;
  registeredGames: RegisteredGame[];
  onNavigateSection?: (section: string) => void;
}

export function ActivityShareSection({
  shareMyActivity,
  setShareMyActivity,
  shareWhenOnline,
  setShareWhenOnline,
  shareWhenStreaming,
  setShareWhenStreaming,
  persistActivityPrivacy,
  registeredGames,
  onNavigateSection,
}: ActivityShareSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="activity-what-i-share" className="scroll-mt-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold text-foreground">
          {t('What Activity I Share')}
        </h2>
      </div>

      {/* 3 Switches */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4 py-2 border-b border-border/40">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Share my activity')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t(
                'Share activity information from games and connected apps I use, including when and how I engage.',
              )}
            </div>
          </div>
          <Switch
            checked={shareMyActivity}
            onCheckedChange={(checked) => {
              setShareMyActivity(checked);
              persistActivityPrivacy({ shareMyActivity: checked });
              toast.success(
                checked
                  ? t('Aktivitas akan dibagikan')
                  : t('Aktivitas tidak akan dibagikan'),
              );
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-4 py-2 border-b border-border/40">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Share when I come online')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t(
                'Allow friends to receive a push notification when you come online.',
              )}
            </div>
          </div>
          <Switch
            checked={shareWhenOnline}
            onCheckedChange={(checked) => {
              setShareWhenOnline(checked);
              persistActivityPrivacy({ shareWhenOnline: checked });
              toast.success(
                checked
                  ? t('Notifikasi online aktif')
                  : t('Notifikasi online nonaktif'),
              );
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-4 py-2">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Share when I start streaming')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t(
                'Allow members that you interact with the most to get a notification when you start streaming in small colonies.',
              )}
            </div>
          </div>
          <Switch
            checked={shareWhenStreaming}
            onCheckedChange={(checked) => {
              setShareWhenStreaming(checked);
              persistActivityPrivacy({ shareWhenStreaming: checked });
              toast.success(
                checked
                  ? t('Notifikasi streaming aktif')
                  : t('Notifikasi streaming nonaktif'),
              );
            }}
          />
        </div>
      </div>

      {/* Related Settings Card leading to Registered Games */}
      <div className="pt-2 space-y-2">
        <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Related Settings')}
        </div>
        <div
          onClick={() => onNavigateSection?.('registered_games')}
          className="flex items-center justify-between p-3.5 rounded-xl border border-border/80 bg-card hover:bg-muted transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-muted/70 flex items-center justify-center text-muted-foreground group-hover:text-foreground">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-foreground">
                {t('Registered App')}
              </div>
              <div className="text-2xs text-muted-foreground mt-0.5">
                {registeredGames.length > 0
                  ? t(
                      'Saat ini terdapat {{count}} game/aplikasi terdaftar (termasuk {{name}}). Kelola izin per aplikasi di sini.',
                      { count: registeredGames.length, name: registeredGames[0].name },
                    )
                  : t('Kelola daftar game dan aplikasi yang dapat membagikan aktivitas secara individual.')}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {registeredGames[0] && (
              <div
                className="w-7 h-7 rounded-lg bg-muted border border-border flex items-center justify-center text-sm shadow-sm"
                title={registeredGames[0].name}
              >
                {registeredGames[0].icon || '🎮'}
              </div>
            )}
            <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
          </div>
        </div>
      </div>
    </div>
  );
}
