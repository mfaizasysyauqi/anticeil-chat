import { Lock, Mail, Globe, ExternalLink } from 'lucide-react';
import { SettingsBadge, SettingsChoiceCard } from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';

interface AccessJoinMethodSectionProps {
  joinMethod: 'invite_only' | 'apply' | 'discoverable';
  onJoinMethodChange: (method: 'invite_only' | 'apply' | 'discoverable') => void;
  pendingCount: number;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AccessJoinMethodSection({
  joinMethod,
  onJoinMethodChange,
  pendingCount,
  t,
}: AccessJoinMethodSectionProps) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          {t('How can people join your colony?')}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {t('Keep your colony private, or open it up for more people to join.')}{' '}
          <button
            type="button"
            onClick={() =>
              toast.info(
                t('Invite Only membutuhkan tautan undangan, Apply to Join menyaring anggota via formulir & persetujuan moderator, sedangkan Discoverable membuka akses publik via Eksplorasi.'),
              )
            }
            className="text-primary hover:underline cursor-pointer inline-flex items-center gap-0.5 font-medium"
          >
            {t('Learn More')} <ExternalLink className="w-3 h-3 inline" />
          </button>
        </p>
      </div>

      {/* 3 Option Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(
          [
            {
              id: 'invite_only',
              icon: <Lock className="w-4 h-4 text-primary" />,
              title: t('Invite Only'),
              desc: t('People can join your colony directly with an invite'),
              badge: 0,
            },
            {
              id: 'apply',
              icon: <Mail className="w-4 h-4 text-primary" />,
              title: t('Apply to Join'),
              desc: t('People must submit an application and be approved to join'),
              badge: pendingCount,
            },
            {
              id: 'discoverable',
              icon: <Globe className="w-4 h-4 text-primary" />,
              title: t('Discoverable'),
              desc: t('Anyone can join your colony directly through Colony Discovery'),
              badge: 0,
            },
          ] as const
        ).map((opt) => {
          const isSelected = joinMethod === opt.id;
          return (
            <SettingsChoiceCard
              key={opt.id}
              selected={isSelected}
              onClick={() => onJoinMethodChange(opt.id)}
              className="p-4 flex flex-col justify-between relative"
            >
              {opt.badge > 0 && (
                <SettingsBadge
                  tone="primary"
                  className="absolute -top-2 right-2 bg-background text-xss font-bold"
                >
                  {opt.badge}
                </SettingsBadge>
              )}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg border border-border bg-transparent flex items-center justify-center">
                    {opt.icon}
                  </div>
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border flex items-center justify-center transition-colors bg-transparent',
                      isSelected ? 'border-primary' : 'border-border',
                    )}
                  >
                    {isSelected && (
                      <div className="w-2 h-2 rounded-full bg-primary" />
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-foreground">
                    {opt.title}
                  </h4>
                  <p className="text-2xs text-muted-foreground leading-relaxed mt-1">
                    {opt.desc}
                  </p>
                </div>
              </div>
            </SettingsChoiceCard>
          );
        })}
      </div>
    </div>
  );
}
