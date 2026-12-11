import { Users } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsCard,
  SettingsListCard,
  SettingsListRow,
} from '@/shared/ui/settings-ui';
import type { ColonyMember, CommunityCustomRole } from '@/features/chat/domain/entities/chat-types';

interface RolesOverviewProps {
  serverRoles: CommunityCustomRole[];
  members: ColonyMember[];
  onCreateRole: () => void;
  onSelectRole: (role: CommunityCustomRole) => void;
  onSelectEveryone: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function RolesOverview({
  serverRoles,
  members,
  onCreateRole,
  onSelectRole,
  onSelectEveryone,
  t,
}: RolesOverviewProps) {
  return (
    <div className="w-full space-y-6">
      <SettingsPageHeader title={t('Roles')} />

      {/* Center Hero Illustration Card */}
      <SettingsCard
        padding="lg"
        className="py-10 flex flex-col items-center justify-center text-center space-y-4"
      >
        <div className="size-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
          <Users className="w-6 h-6" />
        </div>

        <h3 className="text-base font-extrabold text-foreground">
          {t('Organize your members')}
        </h3>
        <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
          {t('Use roles to group your colony members and assign permissions.')}
        </p>

        <SettingsButton
          variant="primary"
          size="default"
          onClick={onCreateRole}
          className="px-5"
        >
          {t('Create Role')}
        </SettingsButton>
      </SettingsCard>

      {/* Default Permissions Card */}
      <SettingsCard
        interactive
        padding="md"
        onClick={onSelectEveryone}
        className="flex items-center justify-between group"
      >
        <div className="flex items-center gap-3.5">
          <div className="size-9 rounded-xl border border-border bg-transparent flex items-center justify-center text-muted-foreground group-hover:text-foreground transition-colors">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-foreground block">
              {t('Default Permissions')}
            </span>
            <span className="text-2xs text-muted-foreground">
              @everyone • {t('applies to all colony members')}
            </span>
          </div>
        </div>
        <span className="text-muted-foreground text-sm font-bold group-hover:text-foreground">
          &gt;
        </span>
      </SettingsCard>

      {/* Custom Roles List */}
      {serverRoles.length > 0 && (
        <div className="space-y-2">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
            {t('Peran Khusus')} ({serverRoles.length})
          </span>
          <SettingsListCard>
            {serverRoles.map((role) => (
              <SettingsListRow
                key={role.id}
                interactive
                onClick={() => onSelectRole(role)}
                className="p-3.5 group"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="size-3.5 rounded-full shrink-0 border border-border/40"
                    style={{ backgroundColor: role.color || 'var(--muted-foreground)' }}
                  />
                  <span className="text-xs font-bold text-foreground">
                    {role.name}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground">
                  <span className="text-2xs">
                    {members.filter((m) => m.role === role.name.toLowerCase()).length}{' '}
                    {t('anggota')}
                  </span>
                  <span className="text-xs font-bold">&gt;</span>
                </div>
              </SettingsListRow>
            ))}
          </SettingsListCard>
        </div>
      )}
    </div>
  );
}
