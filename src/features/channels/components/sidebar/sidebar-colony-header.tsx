import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  Zap,
  UserPlus,
  Settings,
  Webhook,
  Plus,
  Camera,
  Edit2,
  Layers,
  ScrollText,
  ExternalLink,
  FolderPlus,
  PanelLeftClose,
  Trash2,
  LogOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { getColonyInitials } from '@/features/colonies/components/colony-icon';
import { buildInviteUrl } from '@/features/colonies/api/colonies-api';
import type { Colony } from '@/chat/chat-types';
import type { ColonySettingsSection } from '@/features/colony-settings';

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

  const isOwner = Boolean(
    activeColony?.role === 'owner' ||
    (currentUser?.id && activeColony?.ownerId && String(activeColony.ownerId) === String(currentUser.id)) ||
    currentUser?.role === 'owner' ||
    currentUser?.platformRole === 'ADMIN'
  );
  const isAdmin = Boolean(isOwner || activeColony?.role === 'admin' || currentUser?.role === 'admin');
  const isOwnerOrAdmin = isOwner || isAdmin;

  const isAnimatedSidebarBanner = Boolean(
    activeColony?.serverBannerUrl &&
      (activeColony.serverBannerUrl.toLowerCase().startsWith('data:image/gif') ||
        activeColony.serverBannerUrl.toLowerCase().split('?')[0].endsWith('.gif')),
  );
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
          <img
            src={activeColony.serverBannerUrl}
            alt={activeColony.name || 'Colony Banner'}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/20 to-black/35 pointer-events-none" />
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
                  ? 'w-full h-8 px-2 flex items-center justify-between rounded-md hover:bg-black/30 transition-colors cursor-pointer text-left focus:outline-none focus:ring-1 focus:ring-sidebar-ring group'
                  : 'w-full h-8 px-2 flex items-center justify-between rounded-md hover:bg-sidebar-accent/60 transition-colors cursor-pointer text-left focus:outline-none focus:ring-1 focus:ring-sidebar-ring group'
              }
            >
              <div className="flex items-center gap-2 min-w-0">
                {activeColony?.iconUrl ? (
                  <img
                    src={activeColony.iconUrl}
                    alt={activeColony.name}
                    className="w-5 h-5 rounded-[6px] object-cover shrink-0 border border-white/10"
                  />
                ) : activeColony ? (
                  <div className="w-5 h-5 rounded-[6px] bg-sidebar-accent border border-sidebar-border/60 flex items-center justify-center shrink-0 text-[10px] font-semibold text-foreground">
                    {getColonyInitials(activeColony.name)}
                  </div>
                ) : null}
                <span
                  className={
                    hasBanner
                      ? 'text-sm font-semibold truncate tracking-tight text-white drop-shadow-sm group-hover:text-white/90 transition-colors'
                      : 'text-sm font-semibold truncate tracking-tight text-foreground group-hover:text-primary transition-colors'
                  }
                >
                  {activeColony?.name || t('Colony')}
                </span>
              </div>
              <ChevronDown
                className={
                  hasBanner
                    ? 'w-4 h-4 text-white/85 group-hover:text-white shrink-0 ml-1 transition-colors drop-shadow-sm'
                    : 'w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0 ml-1 transition-colors'
                }
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            {/* Server Picture Action */}
            <DropdownMenuItem
              onClick={() => {
                serverIconQuickInputRef.current?.click();
              }}
              className="cursor-pointer font-medium text-primary focus:text-primary-foreground focus:bg-primary"
            >
              <Camera className="w-4 h-4 mr-2 text-current" /> {t('Ubah Foto Colony')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* Boost */}
            <DropdownMenuItem
              onClick={() => {
                onOpenServerSettings('boost');
              }}
              className="cursor-pointer font-medium text-primary focus:text-primary-foreground focus:bg-primary"
            >
              <Zap className="w-4 h-4 mr-2 text-current" /> {t('Colony Boost')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* Invite & Settings */}
            <DropdownMenuItem
              onClick={() => {
                const code = activeColony?.inviteCode;
                if (!code) {
                  toast.error(t('Kode undangan colony belum tersedia.'));
                  return;
                }
                navigator.clipboard.writeText(buildInviteUrl(code));
                toast.success(t('Link undangan berhasil disalin! 📋'));
              }}
              className="cursor-pointer"
            >
              <UserPlus className="w-4 h-4 mr-2" /> {t('Undang ke Colony')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                onOpenServerSettings('profile');
              }}
              className="cursor-pointer"
            >
              <Settings className="w-4 h-4 mr-2" /> {t('Pengaturan Colony')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* Channel & Category */}
            <DropdownMenuItem onClick={() => onOpenCreateChannel('CHANNELS', 'text')} className="cursor-pointer">
              <Plus className="w-4 h-4 mr-2" /> {t('Buat Channel')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOpenCreateCategory?.()} className="cursor-pointer">
              <FolderPlus className="w-4 h-4 mr-2" /> {t('Buat Kategori')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOpenCreateColony?.()} className="cursor-pointer">
              <Layers className="w-4 h-4 mr-2" /> {t('Buat Colony Baru')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* Notification & Privacy */}
            <DropdownMenuItem
              onClick={() => {
                onOpenServerSettings('audit-log');
              }}
              className="cursor-pointer"
            >
              <ScrollText className="w-4 h-4 mr-2" /> {t('Log Audit Colony')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                onOpenServerSettings('integrations');
              }}
              className="cursor-pointer"
            >
              <Webhook className="w-4 h-4 mr-2" /> {t('Integrasi & Bot')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* Per-server profile */}
            <DropdownMenuItem
              onClick={() => {
                onOpenServerSettings('profile');
              }}
              className="cursor-pointer"
            >
              <Edit2 className="w-4 h-4 mr-2" /> {t('Edit Profil Colony')}
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/templates" className="flex items-center">
                <ExternalLink className="w-4 h-4 mr-2" /> {t('Jelajahi Marketplace')}
              </Link>
            </DropdownMenuItem>

            {activeColony && activeColony.id !== 'anticeil' && (
              <>
                <DropdownMenuSeparator />
                {isOwnerOrAdmin ? (
                  <DropdownMenuItem
                    onClick={() => (onOpenDeleteColony ? onOpenDeleteColony(activeColony) : onOpenServerSettings('delete'))}
                    className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                  >
                    <Trash2 className="w-4 h-4 mr-2" /> {t('Hapus Colony')}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => onLeaveColony?.(activeColony)}
                    className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                  >
                    <LogOut className="w-4 h-4 mr-2" /> {t('Tinggalkan Colony')}
                  </DropdownMenuItem>
                )}
              </>
            )}
          </DropdownMenuContent>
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
                  ? 'relative z-10 hidden md:flex h-7 w-7 text-white/85 hover:text-white hover:bg-black/30 cursor-pointer shrink-0 ml-0.5'
                  : 'hidden md:flex h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent cursor-pointer shrink-0 ml-0.5'
              }
              title={t('Tutup Sidebar (Ctrl+B)')}
            >
              <PanelLeftClose className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right" className="text-xs">
            {t('Tutup Sidebar')} <kbd className="ml-1 text-[10px] text-muted-foreground font-mono">Ctrl+B</kbd>
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
};
