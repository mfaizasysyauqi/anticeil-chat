import { Plus, ArrowLeft } from 'lucide-react';
import { SettingsButton } from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { CommunityCustomRole } from '@/features/chat/domain/entities/chat-types';

interface RolesSidebarProps {
  serverRoles: CommunityCustomRole[];
  activeRoleId: string | null;
  onBack: () => void;
  onCreateRole: () => void;
  onSelectRole: (role: CommunityCustomRole) => void;
  onSelectEveryone: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function RolesSidebar({
  serverRoles,
  activeRoleId,
  onBack,
  onCreateRole,
  onSelectRole,
  onSelectEveryone,
  t,
}: RolesSidebarProps) {
  return (
    <div className="w-full md:w-56 shrink-0 space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('Back')}</span>
        </button>

        <SettingsButton
          variant="outline"
          size="icon-sm"
          onClick={onCreateRole}
          title={t('Buat Peran')}
        >
          <Plus className="w-3.5 h-3.5" />
        </SettingsButton>
      </div>

      {/* Roles list */}
      <div className="space-y-1">
        {serverRoles.map((r) => {
          const isSelected = activeRoleId === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRole(r)}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors text-left cursor-pointer',
                isSelected
                  ? 'border-primary text-primary font-bold bg-transparent'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/60',
              )}
            >
              <span
                className="size-2.5 rounded-full shrink-0"
                style={{ backgroundColor: r.color || 'var(--muted-foreground)' }}
              />
              <span className="truncate">{r.name}</span>
            </button>
          );
        })}

        <div className="pt-2 mt-2 border-t border-border/60">
          <button
            type="button"
            onClick={onSelectEveryone}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors text-left cursor-pointer',
              activeRoleId === 'everyone'
                ? 'border-primary text-primary font-bold bg-transparent'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/60',
            )}
          >
            <span className="size-2.5 rounded-full bg-muted-foreground/60 shrink-0" />
            <span className="truncate">@everyone</span>
          </button>
        </div>
      </div>
    </div>
  );
}
