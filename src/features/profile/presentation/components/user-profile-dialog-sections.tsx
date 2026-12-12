import { Award, ChevronRight, Droplet, Smile, X, Pencil, Phone, Video, UserPlus, UserMinus, ShieldBan, Trash2, MoreHorizontal, Copy, Check } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { ProfileSectionBox } from '@/features/profile/presentation/components/profile-card';
import { useTranslation } from '@/core/i18n/index';
import { openBadgesModal } from '@/features/badges/index';
import { shopNavigation } from '@/features/shop/presentation/utils/shop-navigation';
import { cn } from '@/shared/utils/index';
import type { UserPresenceStatus } from '@/shared/contracts/profile/profile-constants';
import type { UserProfileDialogModel } from '@/features/profile/presentation/components/use-user-profile-dialog';

const PRESENCE_OPTIONS: Array<{
  id: UserPresenceStatus;
  label: string;
  desc: string;
  dotColor: string;
}> = [
  {
    id: 'online',
    label: 'Online',
    desc: 'Bisa dihubungi dan aktif',
    dotColor: 'bg-status-online',
  },
  {
    id: 'idle',
    label: 'AFK',
    desc: 'Sedang jauh dari perangkat (AFK)',
    dotColor: 'bg-status-idle',
  },
  {
    id: 'dnd',
    label: 'Jangan Ganggu',
    desc: 'Sibuk / Jangan Ganggu (Bungkam semua notifikasi)',
    dotColor: 'bg-status-dnd',
  },
  {
    id: 'offline',
    label: 'Offline',
    desc: 'Tidak terlihat (Tampil offline bagi kawan)',
    dotColor: 'bg-status-offline',
  },
];

interface UserProfileSelfSectionsProps {
  model: UserProfileDialogModel;
  onClose: () => void;
}

export function UserProfileSelfSections({ model, onClose }: UserProfileSelfSectionsProps) {
  const { t } = useTranslation();
  const {
    badgesSummary,
    presence,
    handleSelectPresence,
    isEditingThought,
    setIsEditingThought,
    statusThoughtInput,
    setStatusThoughtInput,
    isSavingThought,
    handleSaveThought,
    currentThought,
  } = model;
  return (
    <>
            <>
              <div className="rounded-xl bg-card/60 border border-border/50 divide-y divide-border/40 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openBadgesModal();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Award className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>{t('Badges')}</span>
                    {Boolean(badgesSummary?.unseenCount) && (
                      <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                    )}
                  </span>
                  <span className="flex items-center gap-1.5 text-2xs text-muted-foreground">
                    {typeof badgesSummary?.unlockedCount === 'number' && (
                      <span>{badgesSummary.unlockedCount}</span>
                    )}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    shopNavigation.navigateToShop();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Droplet className="w-3.5 h-3.5 text-currency-dew-text shrink-0" />
                    <span>{(badgesSummary?.dewBalance ?? 0).toLocaleString()} Dew</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>

              <div>
                {isEditingThought ? (
                  <div className="flex items-center gap-1.5 bg-card/80 p-2 rounded-xl border border-primary/50 shadow-inner">
                    <Smile className="w-4 h-4 text-primary shrink-0" />
                    <Input
                      value={statusThoughtInput}
                      onChange={(e) => setStatusThoughtInput(e.target.value)}
                      placeholder={t('Apa yang sedang Anda pikirkan?')}
                      maxLength={100}
                      className="h-7 text-xs bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-1 text-foreground"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveThought();
                        if (e.key === 'Escape') setIsEditingThought(false);
                      }}
                    />
                    <Button
                      size="sm"
                      onClick={handleSaveThought}
                      disabled={isSavingThought}
                      className="h-6 px-2 text-xss bg-primary text-primary-foreground font-semibold shrink-0 cursor-pointer"
                    >
                      {isSavingThought ? '...' : t('Simpan')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setIsEditingThought(false)}
                      className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ) : currentThought ? (
                  <div
                    onClick={() => setIsEditingThought(true)}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-card/60 hover:bg-card/90 border border-border/50 text-xs text-foreground cursor-pointer transition-colors group/thought"
                    title={t('Klik untuk mengubah status')}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Smile className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate italic">"{currentThought}"</span>
                    </div>
                    <Pencil className="w-3 h-3 text-muted-foreground opacity-0 group-hover/thought:opacity-100 transition-opacity shrink-0" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingThought(true)}
                    className="w-full flex items-center gap-2 p-2 rounded-xl border border-dashed border-border/60 hover:border-primary/50 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors text-left"
                  >
                    <Smile className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>+ {t('Pasang status kustom...')}</span>
                  </button>
                )}
              </div>

              <ProfileSectionBox title={t('Status Kehadiran')}>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRESENCE_OPTIONS.map((opt) => {
                    const isSelected = presence === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectPresence(opt.id)}
                        title={t(opt.desc)}
                        className={cn(
                          'flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer text-left',
                          isSelected
                            ? 'bg-card border-primary/60 text-foreground shadow-xs ring-1 ring-primary/40'
                            : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground hover:bg-card/70',
                        )}
                      >
                        <span className={cn('w-2 h-2 rounded-full shrink-0', opt.dotColor)} />
                        <span className="truncate">{t(opt.label)}</span>
                      </button>
                    );
                  })}
                </div>
              </ProfileSectionBox>
            </>
    </>
  );
}

interface UserProfilePeerSectionsProps {
  model: UserProfileDialogModel;
  onStartCall?: (type: 'voice' | 'video', targetMember?: any) => void;
  onClose: () => void;
}

export function UserProfilePeerSections({ model, onStartCall, onClose }: UserProfilePeerSectionsProps) {
  const { t } = useTranslation();
  const {
    isFriend,
    localPendingSent,
    handleToggleFriend,
    isBlocked,
    handleToggleBlock,
    handleCopyId,
    isCopiedId,
    currentThought,
    peerMemberPayload,
  } = model;
  return (
    <>
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {onStartCall && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onStartCall('voice', peerMemberPayload);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-card/60 hover:bg-accent gap-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5 text-success-text" />
                        <span>{t('Suara')}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onStartCall('video', peerMemberPayload);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-card/60 hover:bg-accent gap-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5 text-accent-cyan-text" />
                        <span>{t('Video')}</span>
                      </Button>
                    </>
                  )}

                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant={isFriend ? 'secondary' : 'default'}
                        size="icon"
                        disabled={!isFriend && localPendingSent}
                        onClick={handleToggleFriend}
                        className="h-8 w-8 rounded-lg cursor-pointer"
                      >
                        {isFriend ? (
                          <UserMinus className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs font-semibold">
                      {isFriend ? t('Remove Friend') : localPendingSent ? t('Menunggu') : t('Add Friend')}
                    </TooltipContent>
                  </Tooltip>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-lg bg-card/60 hover:bg-accent cursor-pointer shrink-0"
                      title={t('Menu Aksi')}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 z-[150]">
                    <DropdownMenuItem onClick={handleCopyId} className="gap-2 text-xs cursor-pointer">
                      {isCopiedId ? (
                        <Check className="w-3.5 h-3.5 text-success-text" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{isCopiedId ? t('ID Pengguna Tersalin!') : t('Salin ID Pengguna')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleToggleBlock} className="gap-2 text-xs cursor-pointer">
                      <ShieldBan className="w-3.5 h-3.5" />
                      <span>{isBlocked ? t('Unblock') : t('Block')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        onClose();
                        window.dispatchEvent(new Event('anticeil_open_clear_dm_dialog'));
                      }}
                      className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Hapus Riwayat DM')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {currentThought && (
                <div className="bg-card/45 border border-border/50 rounded-xl px-3 py-2 text-xs text-foreground/85 flex items-center gap-2 shadow-2xs">
                  <span className="text-sm shrink-0">💬</span>
                  <span className="truncate italic">"{currentThought}"</span>
                </div>
              )}
            </>
    </>
  );
}
