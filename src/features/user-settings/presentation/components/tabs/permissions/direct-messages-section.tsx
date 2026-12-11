import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { Globe, RotateCcw } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { PermissionsSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface DirectMessagesSectionProps {
  allowDmsFromServerMembers: boolean;
  setAllowDmsFromServerMembers: (val: boolean) => void;
  colonyDmOverrides: Record<string, boolean>;
  setColonyDmOverrides: (overrides: Record<string, boolean>) => void;
  joinedColonies: Colony[];
  selectedColonyScope: string;
  setSelectedColonyScope: (scope: string) => void;
  isDmsLocked: boolean;
  enableMessageRequests: boolean;
  setEnableMessageRequests: (val: boolean) => void;
  persistPermissions: (partial: Partial<PermissionsSettings>) => void;
  renderGuardianLockBadge: (locked: boolean) => ReactNode;
  setInfoModalType: Dispatch<SetStateAction<'content-filter' | 'message-requests' | null>>;
}

export function DirectMessagesSection({
  allowDmsFromServerMembers,
  setAllowDmsFromServerMembers,
  colonyDmOverrides,
  setColonyDmOverrides,
  joinedColonies,
  selectedColonyScope,
  setSelectedColonyScope,
  isDmsLocked,
  enableMessageRequests,
  setEnableMessageRequests,
  persistPermissions,
  renderGuardianLockBadge,
  setInfoModalType,
}: DirectMessagesSectionProps) {
  const { t } = useTranslation();
  return (
      <div id="permissions-direct-messages" className="space-y-4 scroll-mt-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-foreground">
            {t('Direct Message (DM) Permissions')}
          </h2>

          {/* Real Colony / Server Scope Selector */}
          <Select value={selectedColonyScope} onValueChange={setSelectedColonyScope}>
            <SelectTrigger className="w-fit min-w-[200px] h-8 text-xs font-semibold bg-card border-border gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                <SelectValue placeholder={t('All colonies / colonies')} />
              </div>
            </SelectTrigger>
            <SelectContent align="end" className="w-64">
              <SelectItem value="all" className="text-xs font-semibold">
                {t('Semua Colony (Default)')}
              </SelectItem>
              {joinedColonies.map((col) => {
                const hasOverride = colonyDmOverrides[col.id] !== undefined;
                const effectiveAllowed = colonyDmOverrides[col.id] ?? allowDmsFromServerMembers;
                return (
                  <SelectItem key={col.id} value={col.id} className="text-xs">
                    <span className="flex items-center justify-between gap-2 w-full">
                      <span className="truncate max-w-[140px]">{col.name}</span>
                      {hasOverride && (
                        <span className="text-xss px-1.5 py-0.5 rounded bg-primary/15 text-primary font-semibold">
                          {effectiveAllowed ? t('Aktif') : t('Diblokir')}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          {(() => {
            const selectedColony =
              selectedColonyScope !== 'all'
                ? joinedColonies.find((c) => c.id === selectedColonyScope) || null
                : null;
            const hasPerColonyOverride =
              selectedColony !== null && colonyDmOverrides[selectedColony.id] !== undefined;
            const currentDmChecked = isDmsLocked
              ? false
              : selectedColony
                ? (colonyDmOverrides[selectedColony.id] ?? allowDmsFromServerMembers)
                : allowDmsFromServerMembers;

            return (
              <div className="p-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                    <span>
                      {selectedColony
                        ? `${t('Direct Messages')} • ${selectedColony.name}`
                        : t('Direct Messages')}
                    </span>
                    {hasPerColonyOverride && !isDmsLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...colonyDmOverrides };
                          delete next[selectedColony.id];
                          setColonyDmOverrides(next);
                          persistPermissions({ colonyDmOverrides: next });
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80 text-xss font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title={t('Kembalikan ke pengaturan default global')}
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>{t('Reset ke default')}</span>
                      </button>
                    )}
                    {renderGuardianLockBadge(isDmsLocked)}
                  </div>
                  <div className="text-2xs text-muted-foreground leading-relaxed">
                    {selectedColony
                      ? t('Izinkan anggota colony {{name}} mengirimi Anda pesan langsung (DM).', {
                          name: selectedColony.name,
                        })
                      : t('Allow DMs from other colony members')}
                  </div>
                </div>
                <Switch
                  checked={currentDmChecked}
                  disabled={isDmsLocked}
                  onCheckedChange={(val) => {
                    if (isDmsLocked) return;
                    if (selectedColony) {
                      const next = { ...colonyDmOverrides, [selectedColony.id]: val };
                      setColonyDmOverrides(next);
                      persistPermissions({ colonyDmOverrides: next });
                    } else {
                      setAllowDmsFromServerMembers(val);
                      persistPermissions({ allowDmsFromServerMembers: val });
                    }
                  }}
                />
              </div>
            );
          })()}

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Message requests')}
              </div>
              <div className="text-2xs text-muted-foreground leading-relaxed">
                {t('Filter messages from colony members you may not know.')}{' '}
                <button
                  type="button"
                  onClick={() => setInfoModalType('message-requests')}
                  className="text-primary hover:underline font-medium inline cursor-pointer"
                >
                  {t('Learn more')}
                </button>
              </div>
            </div>
            <Switch
              checked={enableMessageRequests}
              onCheckedChange={(val) => {
                setEnableMessageRequests(val);
                persistPermissions({ enableMessageRequests: val });
              }}
            />
          </div>
        </div>
      </div>
  );
}
