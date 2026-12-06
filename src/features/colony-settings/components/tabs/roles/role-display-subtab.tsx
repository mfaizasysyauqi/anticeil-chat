import React from 'react';
import { Check, Gem } from 'lucide-react';
import {
  SettingsField,
  SettingsInput,
  SettingsChoiceCard,
  SettingsCard,
  SettingsBadge,
  SettingsButton,
} from '@/components/ui/settings-ui';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { resolveCssVarHex } from '@/lib/color-utils';
import type { CommunityCustomRole } from '@/chat/chat-types';

export const DISCORD_ROLE_COLORS = [
  '#1abc9c', '#2ecc71', '#3498db', '#9b59b6', '#e91e63', '#f1c40f', '#e67e22', '#e74c3c',
  '#11806a', '#1f8b4c', '#206694', '#71368a', '#ad1457', '#c27c0e', '#a84300', '#992d22',
];

export interface RoleDisplaySubtabProps {
  roleName: string;
  setRoleName: (val: string) => void;
  roleColor: string;
  setRoleColor: (val: string) => void;
  roleIcon: string | null;
  setRoleIcon: (val: string | null) => void;
  roleStyle: 'solid' | 'gradient' | 'holographic';
  setRoleStyle: (val: 'solid' | 'gradient' | 'holographic') => void;
  hoist: boolean;
  setHoist: (val: boolean) => void;
  mentionable: boolean;
  setMentionable: (val: boolean) => void;
  activeRole: CommunityCustomRole | null;
  onUnlockWithBoosting?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function RoleDisplaySubtab({
  roleName,
  setRoleName,
  roleColor,
  setRoleColor,
  roleIcon,
  setRoleIcon,
  roleStyle,
  setRoleStyle,
  hoist,
  setHoist,
  mentionable,
  setMentionable,
  activeRole,
  onUnlockWithBoosting,
  t,
}: RoleDisplaySubtabProps) {
  const defaultRoleColor = resolveCssVarHex('--muted-foreground');
  return (
          <div className="space-y-6">
            {/* Role Name */}
            <SettingsField label={t('Role name')} required>
              <SettingsInput
                type="text"
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder={t('new role')}
                className="h-10 font-semibold"
              />
            </SettingsField>

            {/* Role Style NEW */}
            <SettingsField
              label={
                <span className="inline-flex items-center gap-2">
                  <span>{t('Role Style')}</span>
                  <SettingsBadge tone="primary" className="text-[9px] px-1.5 py-0">
                    {t('NEW')}
                  </SettingsBadge>
                </span>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['solid', 'gradient', 'holographic'] as const).map((style) => (
                  <SettingsChoiceCard
                    key={style}
                    selected={roleStyle === style}
                    onClick={() => setRoleStyle(style)}
                    className="p-3 flex flex-col items-center justify-center gap-1.5 capitalize text-xs font-semibold text-center"
                  >
                    <span className="text-xs">{t(style)}</span>
                  </SettingsChoiceCard>
                ))}
              </div>

              <SettingsCard padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-foreground">
                    {t('Make certain roles magical')}
                  </span>
                  <p className="text-[11px] text-muted-foreground">
                    {t('Unlock new role styles with Boosting.')}
                  </p>
                </div>
                <SettingsButton
                  variant="primary"
                  size="xs"
                  onClick={() => {
                    if (onUnlockWithBoosting) {
                      onUnlockWithBoosting();
                    } else {
                      toast.info(t('Buka Pengaturan Colony > Boost Perks untuk membuka gaya peran kustom.'));
                    }
                  }}
                  className="rounded-full"
                >
                  <Gem className="w-3 h-3" />
                  <span>{t('Unlock with Boosting')}</span>
                </SettingsButton>
              </SettingsCard>
            </SettingsField>

            {/* Role Color */}
            <SettingsField
              label={t('Role color')}
              required
              hint={t('Members use the color of the highest role they have on the roles list.')}
            >
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {/* Custom Color Picker */}
                <div className="flex items-center gap-1.5 mr-1">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(roleColor) ? roleColor : defaultRoleColor}
                    onChange={(e) => setRoleColor(e.target.value)}
                    className="size-9 rounded-xl border border-border cursor-pointer bg-transparent p-0.5"
                    title={t('Pilih Warna Custom')}
                  />
                  <SettingsInput
                    type="text"
                    value={roleColor}
                    onChange={(e) => setRoleColor(e.target.value)}
                    placeholder={defaultRoleColor}
                    className="w-20 font-mono"
                  />
                </div>

                {/* Clear / Default swatch */}
                <button
                  type="button"
                  onClick={() => setRoleColor(defaultRoleColor)}
                  className={cn(
                    'size-9 rounded-xl border bg-transparent flex items-center justify-center transition-transform cursor-pointer',
                    roleColor.toLowerCase() === defaultRoleColor.toLowerCase()
                      ? 'border-primary ring-1 ring-primary scale-105 text-primary'
                      : 'border-border text-muted-foreground hover:border-foreground/45',
                  )}
                  title={t('Clear / Default')}
                >
                  <Check className="w-4 h-4" />
                </button>

                {/* 16 Role Colors */}
                {DISCORD_ROLE_COLORS.map((col) => {
                  const isSelected =
                    roleColor.toLowerCase() === col.toLowerCase();
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setRoleColor(col)}
                      className={cn(
                        'size-9 rounded-xl border transition-all cursor-pointer',
                        isSelected
                          ? 'border-primary ring-2 ring-primary/50 scale-110'
                          : 'border-border/50 hover:scale-105',
                      )}
                      style={{ backgroundColor: col }}
                    />
                  );
                })}
              </div>
            </SettingsField>

            {/* Live Message Preview */}
            <SettingsCard padding="md" className="space-y-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                {t('Role Preview')}
              </span>
              <div className="flex items-start gap-3 p-2.5 rounded-lg border border-border/60 bg-transparent">
                <div className="size-9 rounded-full border border-border bg-transparent text-foreground flex items-center justify-center text-xs font-bold shrink-0">
                  {roleIcon || (roleName || activeRole?.name || 'R').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-xs font-bold"
                      style={{ color: roleColor || 'var(--muted-foreground)' }}
                    >
                      {roleName || activeRole?.name || t('Anggota Colony')}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-foreground/90 mt-0.5">
                    {t('Pratinjau warna dan tampilan peran ini di percakapan.')}
                  </p>
                </div>
              </div>
            </SettingsCard>

            {/* Display Separately Switch (Hoisted) */}
            <SettingsField
              label={t('Role Icon / Badge (Opsional)')}
              hint={t('Pilih ikon singkat/emoji yang tampil di samping lencana peran.')}
            >
              <div className="flex items-center gap-2">
                {['🛡️', '⭐', '🔥', '👑', '💎', '🚀'].map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setRoleIcon(roleIcon === icon ? null : icon)}
                    className={cn(
                      'size-8 rounded-lg border text-sm flex items-center justify-center transition-all cursor-pointer',
                      roleIcon === icon ? 'border-primary bg-primary/15' : 'border-border hover:border-foreground/40',
                    )}
                  >
                    {icon}
                  </button>
                ))}
                <SettingsInput
                  type="text"
                  value={roleIcon || ''}
                  onChange={(e) => setRoleIcon(e.target.value || null)}
                  placeholder={t('Emoji atau URL ikon')}
                  className="h-8 text-xs flex-1"
                />
              </div>
            </SettingsField>

            {/* Display Separately Switch (Hoisted) */}
            <div className="flex items-center justify-between gap-4 pt-2">
              <div>
                <span className="text-xs font-bold text-foreground block">
                  {t('Display role members separately from online members')}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {t('Menampilkan anggota peran ini dalam kategori khusus di daftar anggota.')}
                </span>
              </div>
              <Switch checked={hoist} onCheckedChange={setHoist} />
            </div>

            {/* Mentionable Switch */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-foreground block">
                  {t('Allow anyone to @mention this role')}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {t(
                    'Members with the "Mention @everyone, @here, and All Roles" permission will always be able to ping this role.',
                  )}
                </span>
              </div>
              <Switch checked={mentionable} onCheckedChange={setMentionable} />
            </div>
          </div>
  );
}
