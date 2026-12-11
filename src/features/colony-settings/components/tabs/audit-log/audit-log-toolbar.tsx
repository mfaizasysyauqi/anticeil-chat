import { RefreshCw, Download, Search } from 'lucide-react';
import { Select, SelectItem, SelectValue } from '@/shared/ui/select';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { SettingsSelectTrigger, SettingsSelectContent } from '@/shared/ui/settings-ui';

interface AuditLogToolbarProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  selectedUserFilter: string;
  setSelectedUserFilter: (value: string) => void;
  selectedActionFilter: string;
  setSelectedActionFilter: (value: string) => void;
  userOptions: Array<{ value: string; label: string }>;
  isLoading: boolean;
  hasFilteredLogs: boolean;
  onRefresh: () => void;
  onExport: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AuditLogToolbar({
  searchQuery,
  setSearchQuery,
  selectedUserFilter,
  setSelectedUserFilter,
  selectedActionFilter,
  setSelectedActionFilter,
  userOptions,
  isLoading,
  hasFilteredLogs,
  onRefresh,
  onExport,
  t,
}: AuditLogToolbarProps) {
  return (
    <div className="flex items-end gap-2.5 flex-wrap">
      <div className="flex flex-col gap-1">
        <span className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
          {t('Cari Log')}
        </span>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari tindakan, aktor, target...')}
            className="h-8 pl-8 w-44 text-xs"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
          {t('Filter by User')}
        </span>
        <Select value={selectedUserFilter} onValueChange={setSelectedUserFilter}>
          <SettingsSelectTrigger className="w-40 h-8">
            <SelectValue placeholder={t('All Users')} />
          </SettingsSelectTrigger>
          <SettingsSelectContent>
            <SelectItem value="all" className="text-xs">
              {t('All Users')}
            </SelectItem>
            {userOptions.map((u) => (
              <SelectItem key={u.value} value={u.value} className="text-xs">
                {u.label}
              </SelectItem>
            ))}
          </SettingsSelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
          {t('Filter by Action')}
        </span>
        <Select value={selectedActionFilter} onValueChange={setSelectedActionFilter}>
          <SettingsSelectTrigger className="w-44 h-8">
            <SelectValue placeholder={t('All Actions')} />
          </SettingsSelectTrigger>
          <SettingsSelectContent>
            <SelectItem value="all" className="text-xs">
              {t('All Actions')}
            </SelectItem>
            <SelectItem value="server" className="text-xs">
              {t('Colony Settings')}
            </SelectItem>
            <SelectItem value="roles" className="text-xs">
              {t('Roles & Permissions')}
            </SelectItem>
            <SelectItem value="moderation" className="text-xs">
              {t('Bans & Moderation')}
            </SelectItem>
            <SelectItem value="channels" className="text-xs">
              {t('Channels')}
            </SelectItem>
            <SelectItem value="expressions" className="text-xs">
              {t('Expressions & Sounds')}
            </SelectItem>
            <SelectItem value="invites" className="text-xs">
              {t('Invites')}
            </SelectItem>
            <SelectItem value="webhooks" className="text-xs">
              {t('Webhooks')}
            </SelectItem>
            <SelectItem value="apps" className="text-xs">
              {t('Aplikasi & Integrasi')}
            </SelectItem>
          </SettingsSelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
          title={t('Muat Ulang')}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span className="hidden xl:inline">{t('Refresh')}</span>
        </Button>
        {hasFilteredLogs && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExport}
            className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
            title={t('Ekspor JSON')}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{t('Ekspor')}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
