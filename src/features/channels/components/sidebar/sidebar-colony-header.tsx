import React, { useRef, useState, useEffect } from 'react';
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
  Shield,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { SmartGifImage } from '@/components/ui/smart-gif-image';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { isAnimatedGifUrl } from '@/lib/upload';
import {
  userSettingsApi,
  DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
  DEFAULT_PERMISSIONS_SETTINGS,
} from '@/features/user-settings/api/user-settings-api';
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
  const [isColonyPrivacyOpen, setIsColonyPrivacyOpen] = useState(false);
  const [allowColonyActivityShare, setAllowColonyActivityShare] = useState(true);
  const [allowColonyActivityJoin, setAllowColonyActivityJoin] = useState(true);
  const [allowColonyDms, setAllowColonyDms] = useState(true);

  useEffect(() => {
    if (!isColonyPrivacyOpen || !activeColony?.id) return;
    const syncFromSettings = (settings: any) => {
      const ap = {
        ...DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
        ...(settings?.activityPrivacy || {}),
      };
      const perms = {
        ...DEFAULT_PERMISSIONS_SETTINGS,
        ...(settings?.permissions || {}),
      };
      const cid = activeColony.id;
      const shareOverride = ap.colonyPrivacyMap?.[cid];
      const defaultShare =
        ap.shareServerScope === 'none'
          ? false
          : ap.shareServerScope === 'small'
            ? (activeColony.membersCount || 1) <= 200
            : true;
      setAllowColonyActivityShare(shareOverride !== undefined ? shareOverride : defaultShare);

      const joinOverride = ap.activityJoinOverrides?.[cid];
      const isCommunityColony =
        activeColony.isPublic !== false && activeColony.visibility !== 'private';
      const defaultJoin =
        ap.allowFriendsJoinGame || (!isCommunityColony && ap.allowVoiceParticipantsJoinGame);
      setAllowColonyActivityJoin(joinOverride !== undefined ? joinOverride : Boolean(defaultJoin));

      const dmOverride = perms.colonyDmOverrides?.[cid];
      setAllowColonyDms(dmOverride !== undefined ? dmOverride : perms.allowDmsFromServerMembers);
    };
    syncFromSettings(userSettingsApi.getCachedSettings());
    userSettingsApi.getSettings().then(syncFromSettings).catch(() => {});
  }, [isColonyPrivacyOpen, activeColony?.id, activeColony?.membersCount, activeColony?.isPublic, activeColony?.visibility]);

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
                  <div className="w-5 h-5 rounded-[6px] bg-sidebar-accent border border-sidebar-border/60 flex items-center justify-center shrink-0 text-[10px] font-semibold text-foreground">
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
            {activeColony && activeColony.id !== 'anticeil' && (
              <DropdownMenuItem
                onClick={() => setIsColonyPrivacyOpen(true)}
                className="cursor-pointer"
              >
                <Shield className="w-4 h-4 mr-2" /> {t('Pengaturan Privasi')}
              </DropdownMenuItem>
            )}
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
                  ? 'relative z-10 hidden md:flex h-7 w-7 text-scrim-muted hover:text-scrim-foreground hover:bg-scrim/45 cursor-pointer shrink-0 ml-0.5'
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

      {activeColony && (
        <Dialog open={isColonyPrivacyOpen} onOpenChange={setIsColonyPrivacyOpen}>
          <DialogContent size="md" className="bg-background border-border">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <Shield className="w-4 h-4 text-primary" />
                <span>{t('Pengaturan Privasi Colony')} — {activeColony.name}</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                {t('Kelola privasi aktivitas, izin bergabung ke game, dan pesan langsung khusus untuk colony ini.')}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-card">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground">
                    {t('Bagikan aktivitas saya di colony ini')}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {t('Izinkan status aktivitas game dan streaming Anda terlihat oleh anggota colony ini.')}
                  </div>
                </div>
                <Switch
                  checked={allowColonyActivityShare}
                  onCheckedChange={(checked) => {
                    setAllowColonyActivityShare(checked);
                    void userSettingsApi.updateSettings({
                      activityPrivacy: { colonyPrivacyMap: { [activeColony.id]: checked } } as any,
                    });
                    toast.success(
                      checked
                        ? t('Aktivitas dibagikan ke {{name}}', { name: activeColony.name })
                        : t('Aktivitas tidak dibagikan ke {{name}}', { name: activeColony.name }),
                    );
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-card">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground">
                    {t('Izinkan Gabung Aktivitas di colony ini')}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {t('Aktifkan atau matikan bergabung langsung ke aktivitas game dari saluran suara colony ini.')}
                  </div>
                </div>
                <Switch
                  checked={allowColonyActivityJoin}
                  onCheckedChange={(checked) => {
                    setAllowColonyActivityJoin(checked);
                    void userSettingsApi.updateSettings({
                      activityPrivacy: { activityJoinOverrides: { [activeColony.id]: checked } } as any,
                    });
                    toast.success(
                      checked
                        ? t('Gabung Aktivitas diaktifkan untuk colony ini')
                        : t('Gabung Aktivitas dinonaktifkan untuk colony ini'),
                    );
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-card">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground">
                    {t('Izinkan DM dari anggota colony ini')}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {t('Izinkan pesan langsung masuk dari anggota lain di colony ini.')}
                  </div>
                </div>
                <Switch
                  checked={allowColonyDms}
                  onCheckedChange={(checked) => {
                    setAllowColonyDms(checked);
                    void userSettingsApi.updateSettings({
                      permissions: { colonyDmOverrides: { [activeColony.id]: checked } } as any,
                    });
                    toast.success(
                      checked
                        ? t('Pesan langsung dari anggota colony ini diizinkan')
                        : t('Pesan langsung dari anggota colony ini dibatasi'),
                    );
                  }}
                />
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
