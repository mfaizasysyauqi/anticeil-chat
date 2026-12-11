import { Settings, Eye } from 'lucide-react';
import { SettingsBadge, SettingsButton } from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';

interface OnboardingHeroProps {
  enabled: boolean;
  onOpenBuilder: () => void;
  onOpenPreview: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function OnboardingHero({
  enabled,
  onOpenBuilder,
  onOpenPreview,
  t,
}: OnboardingHeroProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center space-y-4 pt-4">
      {/* Status Pill */}
      <div className="flex items-center gap-2">
        <SettingsBadge tone={enabled ? 'primary' : 'default'} className="px-3 py-1 text-xs">
          <span
            className={cn(
              'size-2 rounded-full border',
              enabled
                ? 'border-primary bg-primary animate-pulse'
                : 'border-muted-foreground/60 bg-transparent'
            )}
          />
          {enabled ? t('Onboarding Aktif') : t('Onboarding Belum Aktif')}
        </SettingsBadge>
      </div>

      {/* Signpost SVG in Anticeil Teal tokens */}
      <div className="relative w-36 h-36 flex items-center justify-center">
        <svg className="w-32 h-32 drop-shadow-xl" viewBox="0 0 140 140" fill="none">
          {/* Wooden post in Teal/Emerald */}
          <path d="M64 40H76V130H64V40Z" fill="hsl(var(--accent-teal))" rx="4" />
          <path d="M67 40H73V130H67V40Z" fill="hsl(var(--success-700))" />

          {/* Top Sign pointing right */}
          <path
            d="M36 28H100L112 40L100 52H36C33.7909 52 32 50.2091 32 48V32C32 29.7909 33.7909 28 36 28Z"
            fill="hsl(var(--success-100))"
          />
          <circle cx="48" cy="40" r="3" fill="hsl(var(--accent-teal))" />
          <text x="90" y="44" fill="hsl(var(--accent-teal))" fontSize="16" fontWeight="bold">
            #
          </text>

          {/* Middle Sign pointing left */}
          <path
            d="M104 58H40L28 70L40 82H104C106.209 82 108 80.2091 108 78V62C108 59.7909 106.209 58 104 58Z"
            fill="hsl(var(--success-200))"
          />
          <circle cx="92" cy="70" r="3" fill="hsl(var(--success-700))" />
          <path
            d="M48 66C48 64.5 50 63 52 63C54 63 56 64.5 56 66C56 68 53 71 52 72C51 71 48 68 48 66Z"
            fill="hsl(var(--accent-teal))"
          />

          {/* Bottom Sign pointing right */}
          <path
            d="M42 88H96L108 100L96 112H42C39.7909 112 38 110.209 38 108V92C38 89.7909 39.7909 88 42 88Z"
            fill="hsl(var(--success-100))"
          />
          <circle cx="54" cy="100" r="3" fill="hsl(var(--accent-teal))" />
          <circle cx="86" cy="100" r="4" fill="hsl(var(--accent-teal))" />
          <circle cx="96" cy="100" r="2.5" fill="hsl(var(--accent-teal))" />
        </svg>
      </div>

      <div className="space-y-2 max-w-lg">
        <h2 className="text-xl md:text-2xl font-black text-foreground tracking-tight">
          {t('Welcome your new members with Onboarding!')}
        </h2>
        <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
          {t(
            'Customize channels and roles for your new members. Give them the perfect starting experience with rules and tailored questions.'
          )}
        </p>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <SettingsButton
          size="sm"
          variant="primary"
          onClick={onOpenBuilder}
          className="h-9 px-5"
        >
          <Settings className="w-4 h-4" />
          <span>{t('Atur Konfigurasi')}</span>
        </SettingsButton>

        <SettingsButton
          size="sm"
          variant="outline"
          onClick={onOpenPreview}
          className="h-9 px-4"
        >
          <Eye className="w-4 h-4" />
          <span>{t('Lihat Live Preview')}</span>
        </SettingsButton>
      </div>
    </div>
  );
}
