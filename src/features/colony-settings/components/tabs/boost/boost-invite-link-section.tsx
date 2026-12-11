import { Gem } from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsInput,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';

interface BoostInviteLinkSectionProps {
  boostTier: number;
  customInviteVanity: string;
  onVanityChange: (value: string) => void;
  onUnlock: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function BoostInviteLinkSection({
  boostTier,
  customInviteVanity,
  onVanityChange,
  onUnlock,
  t,
}: BoostInviteLinkSectionProps) {
  return (
    <div className="space-y-3 max-w-xl">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-bold text-foreground">
          {t('Custom Invite Link')}
        </h3>
        <SettingsBadge tone="primary" className="font-extrabold">
          <Gem className="w-3 h-3" />
          {t('LVL 3')}
        </SettingsBadge>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        {t(
          "Bring others to your colony easily with your own customized invite link. Heads up though, anyone with the link can join and you'll need at least one text channel that is open to all colony members.",
        )}{' '}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            toast.info(t('Tautan undangan kustom vanity URL untuk colony tingkat 3.'));
          }}
          className="text-primary hover:underline font-semibold"
        >
          {t('Learn more.')}
        </a>
      </p>

      <div className="pt-2">
        {boostTier >= 3 ? (
          <div className="flex items-center gap-2 max-w-md">
            <span className="text-xs text-muted-foreground font-mono shrink-0">
              {typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com'}/invite/
            </span>
            <SettingsInput
              type="text"
              value={customInviteVanity}
              onChange={(e) =>
                onVanityChange(
                  e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                )
              }
              placeholder="nama-colony-kustom"
              className="font-semibold"
            />
          </div>
        ) : (
          <SettingsButton
            variant="primary"
            size="default"
            onClick={onUnlock}
            className="rounded-full px-5"
          >
            <Gem className="w-4 h-4" />
            <span>{t('Unlock with Boosting')}</span>
          </SettingsButton>
        )}
      </div>
    </div>
  );
}
