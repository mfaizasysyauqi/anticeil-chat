import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { ActivityPrivacySettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface ActivityJoiningSectionProps {
  allowFriendsJoinGame: boolean;
  setAllowFriendsJoinGame: (value: boolean) => void;
  allowVoiceParticipantsJoinGame: boolean;
  setAllowVoiceParticipantsJoinGame: (value: boolean) => void;
  persistActivityPrivacy: (partial: Partial<ActivityPrivacySettings>) => void;
}

export function ActivityJoiningSection({
  allowFriendsJoinGame,
  setAllowFriendsJoinGame,
  allowVoiceParticipantsJoinGame,
  setAllowVoiceParticipantsJoinGame,
  persistActivityPrivacy,
}: ActivityJoiningSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="activity-joining" className="scroll-mt-6 space-y-4 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">
          {t('Activity Joining')}
        </h2>
        <div className="text-2xs text-muted-foreground mt-1">
          {t(
            "Some games allow users to join the game you're playing when viewing your activity.",
          )}
        </div>
      </div>

      {/* 2 Switches */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4 py-2 border-b border-border/40">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Allow friends to join my game')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Allows friends to join without sending a request.')}
            </div>
          </div>
          <Switch
            checked={allowFriendsJoinGame}
            onCheckedChange={(checked) => {
              setAllowFriendsJoinGame(checked);
              persistActivityPrivacy({ allowFriendsJoinGame: checked });
              toast.success(
                checked
                  ? t('Teman dapat bergabung ke game tanpa request')
                  : t('Teman harus mengirim request untuk bergabung'),
              );
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-4 py-2">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Allow voice channel participants to join my game')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t(
                'Allow anyone in a shared voice channel to join my game without sending a request. This feature only works in non-Community enabled colonies.',
              )}
            </div>
          </div>
          <Switch
            checked={allowVoiceParticipantsJoinGame}
            onCheckedChange={(checked) => {
              setAllowVoiceParticipantsJoinGame(checked);
              persistActivityPrivacy({ allowVoiceParticipantsJoinGame: checked });
              toast.success(
                checked
                  ? t('Peserta voice channel dapat bergabung ke game')
                  : t(
                      'Peserta voice channel tidak dapat bergabung otomatis',
                    ),
              );
            }}
          />
        </div>
      </div>

      {/* Footer Note */}
      <div className="text-2xs text-muted-foreground leading-relaxed pt-2">
        {t(
          'Looking for per-colony controls? Navigate to the colony, select the dropdown menu next to the colony name, then select Privacy Settings. From there, you can toggle on or off Activity Joining for just that colony.',
        )}
      </div>
    </div>
  );
}
