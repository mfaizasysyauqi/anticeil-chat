import { Pencil, Search } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { useTranslation } from '@/core/i18n/index';
import type { UserSettingsModalProps } from '@/features/user-settings/domain/entities/index';

interface UserSettingsSidebarHeaderProps {
  currentUser: UserSettingsModalProps['currentUser'];
  currentUserName: string;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onOpenEditProfile?: () => void;
}

export function UserSettingsSidebarHeader({
  currentUser,
  currentUserName,
  searchQuery,
  setSearchQuery,
  onOpenEditProfile,
}: UserSettingsSidebarHeaderProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 mb-2">
          {/* User Profile Card Header in Sidebar (Discord 1:1 Parity) */}
          {currentUser && (
            <div
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onOpenEditProfile?.();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenEditProfile?.();
                }
              }}
              className="flex items-center gap-3 px-1 py-1.5 rounded-lg hover:bg-sidebar-accent/50 cursor-pointer transition-colors group select-none"
            >
              <CommunityAvatar
                name={currentUserName}
                email={currentUser?.email}
                imageUrl={currentUser?.imageUrl}
                size={36}
                showStatus={false}
                className="shrink-0 rounded-full ring-1 ring-border/50"
              />
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-sm font-bold text-foreground truncate leading-tight">
                  <DisplayNameText name={currentUserName} userId={currentUser?.id} />
                </span>
                <div className="flex items-center gap-1 text-2xs text-muted-foreground group-hover:text-foreground font-medium transition-colors mt-0.5">
                  <span className="group-hover:underline">{t('Edit Profiles')}</span>
                  <Pencil className="w-2.5 h-2.5 shrink-0 opacity-70 group-hover:opacity-100" />
                </div>
              </div>
            </div>
          )}

          {/* Discord-style Search Bar in Sidebar */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search')}
              className="h-8 pl-8 text-xs bg-sidebar-accent/50 border-sidebar-border text-foreground placeholder:text-muted-foreground rounded-lg focus-visible:ring-1 focus-visible:ring-primary"
            />
          </div>
    </div>
  );
}
