import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  PanelLeftClose,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { SmartGifImage } from '@/shared/ui/smart-gif-image';
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { isAnimatedGifUrl } from '@/shared/utils/upload';
import { getColonyInitials } from '@/features/colonies/components/colony-icon';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { ColonySettingsSection } from '@/features/colony-settings/index';
import { SidebarColonyHeaderMenu } from '@/features/channels/presentation/components/sidebar/sidebar-colony-header-menu';
import { SidebarColonyPrivacyDialog } from '@/features/channels/presentation/components/sidebar/sidebar-colony-privacy-dialog';

export interface SidebarColonyHeaderProps {
  activeColony: Colony | null;
  currentUser?: any;
  onUpdateColonyIcon?: (file: File) => Promise<void> | void;
  onOpenServerSettings: (section?: ColonySettingsSection) => void;
  onOpenCreateChannel: (category: string, type?: any) => void;
  onOpenCreateCategory?: () => void;
  onOpenCreateColony?: () => void;
  onOpenDeleteColony?: (colony: Colony) => void;
  onLeaveColony?: (colony: Colony) => void;
  onToggleCollapseSidebar?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export const SidebarColonyHeader: React.FC<SidebarColonyHeaderProps> = ({
  activeColony,
  currentUser,
  onUpdateColonyIcon,
  onOpenServerSettings,
  onOpenCreateChannel,
  onOpenCreateCategory,
  onOpenCreateColony,
  onOpenDeleteColony,
  onLeaveColony,
  onToggleCollapseSidebar,
  t,
}) => {
  const serverIconQuickInputRef = useRef<HTMLInputElement>(null);
  const [isColonyPrivacyOpen, setIsColonyPrivacyOpen] = useState(false);

  const isOwner = Boolean(
    activeColony?.role === 'owner' ||
    (currentUser?.id && activeColony?.ownerId && String(activeColony.ownerId) === String(currentUser.id)) ||
    currentUser?.role === 'owner' ||
    currentUser?.platformRole === 'ADMIN'
  );
  const isAdmin = Boolean(isOwner || activeColony?.role === 'admin' || currentUser?.role === 'admin');
  const isOwnerOrAdmin = isOwner || isAdmin;

  const isAnimatedSidebarBanner = isAnimatedGifUrl(activeColony?.serverBannerUrl);
  const hasBanner = Boolean(
    activeColony?.serverBannerUrl &&
      (activeColony?.boostTier || 0) >= (isAnimatedSidebarBanner ? 2 : 1),
  );

  return (
    <div
      className={
        hasBanner
          ? 'relative h-[136px] border-b border-sidebar-border px-2 pt-2 flex items-start justify-between gap-1 font-semibold shadow-2xs shrink-0 bg-sidebar z-10 overflow-hidden'
          : 'h-12 border-b border-sidebar-border px-2 flex items-center justify-between gap-1 font-semibold shadow-2xs shrink-0 bg-sidebar z-10'
      }
    >
      {hasBanner && activeColony?.serverBannerUrl && (
        <>
          <SmartGifImage
            src={activeColony.serverBannerUrl}
            alt={activeColony.name || 'Colony Banner'}
            showGifBadge={false}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-scrim via-scrim/30 to-scrim/50 pointer-events-none" />
        </>
      )}
      <div className="relative z-10 flex-1 min-w-0">
        <input
          type="file"
          ref={serverIconQuickInputRef}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file || !activeColony) return;
            if (onUpdateColonyIcon) {
              await onUpdateColonyIcon(file);
            }
            e.target.value = '';
          }}
          accept="image/*"
          className="hidden"
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={
                hasBanner
                  ? 'w-full h-8 px-2 flex items-center justify-between rounded-md hover:bg-scrim/45 transition-colors cursor-pointer text-left focus:outline-none focus:ring-1 focus:ring-sidebar-ring group'
                  : 'w-full h-8 px-2 flex items-center justify-between rounded-md hover:bg-sidebar-accent/60 transition-colors cursor-pointer text-left focus:outline-none focus:ring-1 focus:ring-sidebar-ring group'
              }
            >
              <div className="flex items-center gap-2 min-w-0">
                {activeColony?.iconUrl ? (
                  <img
                    src={activeColony.iconUrl}
                    alt={activeColony.name}
                    className="w-5 h-5 rounded-[6px] object-cover shrink-0 border border-scrim-border"
                  />
                ) : activeColony ? (
                  <div className="w-5 h-5 rounded-[6px] bg-sidebar-accent border border-sidebar-border/60 flex items-center justify-center shrink-0 text-xss font-semibold text-foreground">
                    {getColonyInitials(activeColony.name)}
                  </div>
                ) : null}
                <span
                  className={
                    hasBanner
                      ? 'text-sm font-semibold truncate tracking-tight text-scrim-foreground drop-shadow-sm group-hover:text-scrim-foreground/90 transition-colors'
                      : 'text-sm font-semibold truncate tracking-tight text-foreground group-hover:text-primary transition-colors'
                  }
                >
                  {activeColony?.name || t('Colony')}
                </span>
              </div>
              <ChevronDown
                className={
                  hasBanner
                    ? 'w-4 h-4 text-scrim-muted group-hover:text-scrim-foreground shrink-0 ml-1 transition-colors drop-shadow-sm'
                    : 'w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0 ml-1 transition-colors'
                }
              />
            </button>
          </DropdownMenuTrigger>
          <SidebarColonyHeaderMenu
            activeColony={activeColony}
            isOwnerOrAdmin={isOwnerOrAdmin}
            serverIconQuickInputRef={serverIconQuickInputRef}
            onOpenServerSettings={onOpenServerSettings}
            onOpenCreateChannel={onOpenCreateChannel}
            onOpenCreateCategory={onOpenCreateCategory}
            onOpenCreateColony={onOpenCreateColony}
            onOpenDeleteColony={onOpenDeleteColony}
            onLeaveColony={onLeaveColony}
            onOpenPrivacy={() => setIsColonyPrivacyOpen(true)}
            t={t}
          />
        </DropdownMenu>
      </div>

      {onToggleCollapseSidebar && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleCollapseSidebar}
              className={
                hasBanner
                  ? 'relative z-10 hidden md:flex h-7 w-7 text-scrim-muted hover:text-scrim-foreground hover:bg-scrim/45 cursor-pointer shrink-0 ml-0.5'
                  : 'hidden md:flex h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent cursor-pointer shrink-0 ml-0.5'
              }
              title={t('Tutup Sidebar (Ctrl+B)')}
            >
              <PanelLeftClose className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right" className="text-xs">
            {t('Tutup Sidebar')} <kbd className="ml-1 text-xss text-muted-foreground font-mono">Ctrl+B</kbd>
          </TooltipContent>
        </Tooltip>
      )}

      {activeColony && (
        <SidebarColonyPrivacyDialog
          open={isColonyPrivacyOpen}
          onOpenChange={setIsColonyPrivacyOpen}
          activeColony={activeColony}
          t={t}
        />
      )}
    </div>
  );
};
