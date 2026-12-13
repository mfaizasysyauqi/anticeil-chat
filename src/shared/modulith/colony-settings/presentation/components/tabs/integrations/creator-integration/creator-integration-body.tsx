import type { Dispatch, SetStateAction } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  SettingsBadge,
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsSelectContent,
  SettingsSelectTrigger,
} from '@/shared/ui/settings-ui';
import { Select, SelectItem, SelectValue } from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { sanitizeHref } from '@/shared/utils/index';
import type { ColonyChannel, ColonyCreatorIntegration } from '@/core/types';
import type { TranslateFn } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/integrations-shared.ts';

export interface CreatorRoleOption {
  id: string;
  name: string;
  color?: string;
}

interface CreatorIntegrationConnectedCardProps {
  isConnected: boolean;
  configState: ColonyCreatorIntegration | undefined;
  isTwitch: boolean;
  t: TranslateFn;
}

export function CreatorIntegrationConnectedCard({
  isConnected,
  configState,
  isTwitch,
  t,
}: CreatorIntegrationConnectedCardProps) {
  return (
    <>
      {isConnected && (
        <SettingsCard padding="sm" className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {configState?.avatarUrl ? (
              <img
                src={configState.avatarUrl}
                alt={configState.displayTitle || ''}
                className="size-9 rounded-full object-cover border border-border shrink-0"
              />
            ) : (
              <CheckCircle2 className="size-5 text-success shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                <span>{configState?.displayTitle || configState?.accountName || configState?.channelName}</span>
                {configState?.verifiedOnline && (
                  <SettingsBadge tone="success">{t('Terverifikasi')}</SettingsBadge>
                )}
              </div>
              <div className="text-2xs text-muted-foreground truncate">
                {t('{{count}} anggota disinkronkan', { count: configState?.syncedMembersCount ?? 0 })}
                {isTwitch && typeof configState?.syncedEmotesCount === 'number'
                  ? ` • ${t('{{count}} emote colony', { count: configState.syncedEmotesCount })}`
                  : ''}
              </div>
            </div>
          </div>
          {sanitizeHref(configState?.channelUrl) && (
            <a
              href={sanitizeHref(configState?.channelUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-2xs font-semibold text-primary hover:underline shrink-0"
            >
              {t('Buka Kanal')}
            </a>
          )}
        </SettingsCard>
      )}
    </>
  );
}

interface CreatorIntegrationFormFieldsProps {
  isTwitch: boolean;
  channelLocked?: boolean;
  channelInput: string;
  setChannelInput: Dispatch<SetStateAction<string>>;
  roleId: string;
  setRoleId: Dispatch<SetStateAction<string>>;
  roles: CreatorRoleOption[];
  graceDays: string;
  setGraceDays: Dispatch<SetStateAction<string>>;
  channels: ColonyChannel[];
  notifChannelId: string;
  setNotifChannelId: Dispatch<SetStateAction<string>>;
  syncEmotes: boolean;
  setSyncEmotes: Dispatch<SetStateAction<boolean>>;
  customEmoteName: string;
  setCustomEmoteName: Dispatch<SetStateAction<string>>;
  customEmoteUrl: string;
  setCustomEmoteUrl: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
}

export function CreatorIntegrationFormFields({
  isTwitch,
  channelLocked = false,
  channelInput,
  setChannelInput,
  roleId,
  setRoleId,
  roles,
  graceDays,
  setGraceDays,
  channels,
  notifChannelId,
  setNotifChannelId,
  syncEmotes,
  setSyncEmotes,
  customEmoteName,
  setCustomEmoteName,
  customEmoteUrl,
  setCustomEmoteUrl,
  t,
}: CreatorIntegrationFormFieldsProps) {
  return (
    <>
      <SettingsField
        label={t(
          isTwitch ? 'Username Twitch / URL Kanal' : 'Handle YouTube (@nama) / URL',
        )}
      >
        <SettingsInput
          value={channelInput}
          readOnly={channelLocked}
          onChange={(e) => setChannelInput(e.target.value)}
          placeholder={t(
            isTwitch
              ? 'cth. shroud atau https://twitch.tv/shroud'
              : 'cth. @MrBeast atau https://youtube.com/@handle',
          )}
        />
      </SettingsField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SettingsField label={t('Peran Target Sinkronisasi')}>
          <Select value={roleId} onValueChange={setRoleId}>
            <SettingsSelectTrigger>
              <SelectValue />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="__auto__" className="text-xs">
                {t(isTwitch ? 'Buat / Gunakan "Twitch Subscriber"' : 'Buat / Gunakan "YouTube Member"')}
              </SelectItem>
              {roles
                .filter((r) => r.id !== 'role-owner' && r.id !== 'everyone')
                .map((r) => (
                  <SelectItem key={r.id} value={r.id} className="text-xs">
                    {r.name}
                  </SelectItem>
                ))}
            </SettingsSelectContent>
          </Select>
        </SettingsField>

        <SettingsField label={t('Masa Tenggang (Hari)')}>
          <Select value={graceDays} onValueChange={setGraceDays}>
            <SettingsSelectTrigger>
              <SelectValue />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              {['1', '3', '7', '14', '30'].map((d) => (
                <SelectItem key={d} value={d} className="text-xs">
                  {d} {t('Hari')}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </SettingsField>
      </div>

      {channels.length > 0 && (
        <SettingsField label={t('Saluran Pengumuman Live / Video')}>
          <Select value={notifChannelId} onValueChange={setNotifChannelId}>
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('Pilih Saluran')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              {channels.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  #{c.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </SettingsField>
      )}

      {isTwitch && (
        <div className="space-y-3 rounded-lg border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-foreground">{t('Sinkronkan Emote Twitch ke Colony')}</div>
              <div className="text-2xs text-muted-foreground">
                {t('Impor emote publik kanal Twitch atau tambahkan emote kustom secara langsung.')}
              </div>
            </div>
            <Switch checked={syncEmotes} onCheckedChange={setSyncEmotes} />
          </div>

          {syncEmotes && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <SettingsInput
                value={customEmoteName}
                onChange={(e) => setCustomEmoteName(e.target.value)}
                placeholder={t('Nama emote opsional (cth: hype)')}
                className="h-8 text-xs"
              />
              <SettingsInput
                value={customEmoteUrl}
                onChange={(e) => setCustomEmoteUrl(e.target.value)}
                placeholder={t('URL gambar emote (https://...)')}
                className="h-8 text-xs"
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
