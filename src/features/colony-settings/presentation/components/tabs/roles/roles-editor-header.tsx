import { Trash2 } from 'lucide-react';
import { SettingsButton } from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { CommunityCustomRole } from '@/features/chat/domain/entities/chat-types';

export type RoleEditorTabId = 'display' | 'permissions' | 'links' | 'members';

interface RolesEditorHeaderProps {
  activeRole: CommunityCustomRole;
  roleEditorTab: RoleEditorTabId;
  setRoleEditorTab: (tab: RoleEditorTabId) => void;
  roleMembersCount: number;
  onDeleteRole: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function RolesEditorHeader({
  activeRole,
  roleEditorTab,
  setRoleEditorTab,
  roleMembersCount,
  onDeleteRole,
  t,
}: RolesEditorHeaderProps) {
  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground truncate">
          {t('Edit Role')} — {activeRole.name}
        </h2>

        {activeRole.id !== 'everyone' && (
          <SettingsButton
            variant="ghost"
            size="icon-sm"
            onClick={() => onDeleteRole(activeRole.id)}
            className="hover:text-destructive hover:border-destructive/40"
            title={t('Hapus Peran')}
          >
            <Trash2 className="w-4 h-4" />
          </SettingsButton>
        )}
      </div>

      {/* 4 Tabs Bar */}
      <div className="flex items-center gap-6 border-b border-border/60 text-xs font-semibold">
        {(
          [
            { id: 'display', label: t('Display') },
            { id: 'permissions', label: t('Permissions') },
            { id: 'links', label: t('Links') },
            { id: 'members', label: `${t('Manage Members')} (${roleMembersCount})` },
          ] as const
        ).map((tab) => {
          const isTabActive = roleEditorTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleEditorTab(tab.id)}
              className={cn(
                'pb-2.5 transition-colors cursor-pointer relative',
                isTabActive
                  ? 'text-primary font-bold'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span>{tab.label}</span>
              {isTabActive && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
