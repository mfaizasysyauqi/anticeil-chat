import { COLONY_LIMITS } from '@/core/types/index';

interface VoiceChannelSettingsProps {
  bitrate: number;
  setBitrate?: (val: number) => void;
  userLimit: number;
  setUserLimit?: (val: number) => void;
  maxBitrateKbps: number;
  t: (key: string, params?: Record<string, any>) => string;
}

export function VoiceChannelSettings({
  bitrate,
  setBitrate,
  userLimit,
  setUserLimit,
  maxBitrateKbps,
  t,
}: VoiceChannelSettingsProps) {
  return (
    <div className="space-y-6 pt-4 border-t border-border">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            {t('Bitrate')}
          </label>
          <span className="text-xs font-bold text-foreground font-mono">
            {Math.round((bitrate || 64000) / 1000)}kbps
          </span>
        </div>
        <div className="space-y-1">
          <input
            type="range"
            min={8}
            max={maxBitrateKbps}
            step={8}
            value={Math.round((bitrate || 64000) / 1000)}
            onChange={(e) => setBitrate?.(Number(e.target.value) * 1000)}
            className="w-full h-1.5 bg-transparent border border-border rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-xss text-muted-foreground font-mono">
            <span>8kbps</span>
            <span>{maxBitrateKbps}kbps</span>
          </div>
        </div>
        <p className="text-2xs text-muted-foreground leading-relaxed">
          {t(
            '8kbps - {{max}}kbps. Audio di atas 96kbps membutuhkan Colony Boost Level 1 (128kbps), Level 2 (256kbps), atau Level 3 (384kbps).',
            { max: `${maxBitrateKbps}kbps` }
          )}
        </p>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            {t('User Limit')}
          </label>
          <span className="text-xs font-bold text-foreground">
            {userLimit === 0
              ? t('Default ({{count}} Pengguna)', { count: COLONY_LIMITS.MAX_VOICE_USERS })
              : t('{{count}} Pengguna', { count: Math.min(userLimit, COLONY_LIMITS.MAX_VOICE_USERS) })}
          </span>
        </div>
        <div className="space-y-1">
          <input
            type="range"
            min={0}
            max={COLONY_LIMITS.MAX_VOICE_USERS}
            step={1}
            value={Math.min(userLimit || 0, COLONY_LIMITS.MAX_VOICE_USERS)}
            onChange={(e) => setUserLimit?.(Number(e.target.value))}
            className="w-full h-1.5 bg-transparent border border-border rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-xss text-muted-foreground">
            <span>{t('Default (25)')}</span>
            <span>{COLONY_LIMITS.MAX_VOICE_USERS} {t('Pengguna')}</span>
          </div>
        </div>
        <p className="text-2xs text-muted-foreground leading-relaxed">
          {t(
            'Membatasi jumlah pengguna yang dapat terhubung ke saluran suara ini secara bersamaan (maksimal 25 pengguna untuk kestabilan WebRTC Mesh).'
          )}
        </p>
      </div>
    </div>
  );
}
