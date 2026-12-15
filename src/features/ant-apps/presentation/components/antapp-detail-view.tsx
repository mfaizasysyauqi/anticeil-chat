import { useEffect, useState } from 'react';
import { X, Share2, MoreHorizontal, Users, ShieldCheck, Check, Gamepad2, Globe, Edit3, Radio, CreditCard, Sparkles } from 'lucide-react';
import { TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { AppLogo } from '@/shared/ui/app-logo';
import { ScrollArea } from '@/shared/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { YouTubeBadgeIcon } from '@/shared/ui/antapp-app-bar';
import { LAYOUT_PAGE_SPACING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { useTranslation } from '@/core/i18n/index';
import { useAntAppDetail } from '@/features/ant-apps/presentation/hooks/use-antapp-detail';
import { AntAppDetailHero } from '@/features/ant-apps/presentation/components/antapp-detail-hero';
import { AntAppDetailOverview } from '@/features/ant-apps/presentation/components/antapp-detail-overview';
import { AntAppDetailSidebar } from '@/features/ant-apps/presentation/components/antapp-detail-sidebar';
import { AntAppDetailEditDialog } from '@/features/ant-apps/presentation/components/antapp-detail-edit-dialog';
import { AntAppPlansDialog } from '@/features/ant-apps/presentation/components/ant-app-plans-dialog';
import { catalogForApp, isAntAppPlanTier, type AntAppPlanTier } from '@/shared/contracts/ant-apps/app-plans';
import { flowBillingApi } from '@/shared/api/ant-apps/flow-billing-api';

export interface AntAppDetailViewProps {
  app: AntAppDefinition;
  allApps?: AntAppDefinition[];
  colonies?: any[];
  currentUser?: any;
  onBack: () => void;
  onLaunchStandalone: (app: AntAppDefinition) => void;
  onOpenSendToChannel: (app: AntAppDefinition) => void;
  onSelectOtherApp: (app: AntAppDefinition) => void;
  onAppUpdated?: (updatedApp: AntAppDefinition) => void;
  horizontalPadding?: string;
  verticalPadding?: string;
}

export function AntAppDetailView({
  app,
  allApps,
  colonies = [],
  currentUser,
  onBack,
  onLaunchStandalone,
  onOpenSendToChannel,
  onSelectOtherApp,
  onAppUpdated,
  horizontalPadding = LAYOUT_PAGE_SPACING.HORIZONTAL,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: AntAppDetailViewProps) {
  const { t } = useTranslation();
  const [isPlansOpen, setIsPlansOpen] = useState(false);
  const [currentPlanId, setCurrentPlanId] = useState<AntAppPlanTier | undefined>(undefined);

  useEffect(() => {
    if (!isPlansOpen) return;
    let active = true;
    void flowBillingApi.getBillingInfo().then((info) => {
      if (active && info && isAntAppPlanTier(info.planId)) setCurrentPlanId(info.planId);
    });
    return () => {
      active = false;
    };
  }, [isPlansOpen]);

  const {
    currentApp,
    canEdit,
    isCopied,
    isEditDialogOpen,
    setIsEditDialogOpen,
    isSaving,
    isUploadingLogo,
    isUploadingBanner,
    editForm,
    setEditForm,
    handleUploadAsset,
    colonyCountLabel,
    AppIcon,
    categoryLabel,
    appLinks,
    relatedApps,
    handleShare,
    handleSaveEdit,
  } = useAntAppDetail({ app, allApps, colonies, currentUser, onAppUpdated });

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <div className={cn('sticky top-0 z-30 h-12 border-b border-sidebar-border bg-background/95 backdrop-blur-md shrink-0 w-full flex items-center justify-between gap-3 overflow-hidden', horizontalPadding)}>
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {currentApp.id === 'watch-together' || currentApp.id === 'youtube' ? (
            <YouTubeBadgeIcon className="w-5 h-3.5 shrink-0" />
          ) : (
            <AppLogo
              icon={AppIcon}
              logoUrl={currentApp.logoUrl}
              title={currentApp.title}
              iconColor={currentApp.iconColor}
              className="size-6 rounded-md shadow-xs"
              paddingClassName={currentApp.logoUrl ? 'p-0' : 'p-1'}
            />
          )}

          <span className="text-sm font-bold text-foreground truncate tracking-wide">
            {currentApp.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <TopBarIconButton
            onClick={handleShare}
            title={isCopied ? t('Tersalin!') : t('Bagikan')}
            aria-label={t('Bagikan')}
          >
            {isCopied ? (
              <Check className="size-4 text-success-text" />
            ) : (
              <Share2 className="size-4" />
            )}
          </TopBarIconButton>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <TopBarIconButton title={t('Opsi lainnya')} aria-label={t('Opsi lainnya')}>
                <MoreHorizontal className="size-4" />
              </TopBarIconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {canEdit && (
                <DropdownMenuItem onClick={() => setIsEditDialogOpen(true)} className="gap-2 cursor-pointer text-xs">
                  <Edit3 className="size-3.5 text-primary" />
                  <span>{t('Edit Deskripsi & Info (DB)')}</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={handleShare} className="gap-2 cursor-pointer text-xs">
                <Share2 className="size-3.5 text-muted-foreground" />
                <span>{t('Salin Tautan Aktivitas')}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onOpenSendToChannel(currentApp)} className="gap-2 cursor-pointer text-xs">
                <Radio className="size-3.5 text-muted-foreground" />
                <span>{t('Buka di Saluran Lain')}</span>
              </DropdownMenuItem>
              {catalogForApp(currentApp.id) && (
                <DropdownMenuItem
                  onClick={() => setIsPlansOpen(true)}
                  className="gap-2 cursor-pointer text-xs"
                >
                  <Sparkles className="size-3.5 text-primary" />
                  <span>{t('Jelajahi paket')}</span>
                </DropdownMenuItem>
              )}
              {currentApp.manageSection && (
                <DropdownMenuItem
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent('anticeil_open_user_settings', {
                        detail: { section: currentApp.manageSection },
                      })
                    );
                  }}
                  className="gap-2 cursor-pointer text-xs"
                >
                  <CreditCard className="size-3.5 text-primary" />
                  <span>{t('Kelola Langganan')}</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => toast.info(t('AntApp ini terhubung langsung ke database aktif Anticeil.'))}
                className="gap-2 cursor-pointer text-xs"
              >
                <ShieldCheck className="size-3.5 text-success-text" />
                <span>{t('Status Keamanan: Terverifikasi')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <TopBarIconButton
            onClick={onBack}
            title={t('Tutup Detail')}
            aria-label={t('Tutup Detail')}
          >
            <X className="size-4" />
          </TopBarIconButton>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, 'space-y-6', verticalPadding)}>
          <AntAppDetailHero
            currentApp={currentApp}
            AppIcon={AppIcon}
            categoryLabel={categoryLabel}
            canEdit={canEdit}
            onOpenEditDialog={() => setIsEditDialogOpen(true)}
            onOpenSendToChannel={onOpenSendToChannel}
            onLaunchStandalone={onLaunchStandalone}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 lg:hidden">
            <div className="p-3 rounded-xl bg-card/60 border border-border/60 flex items-center gap-2.5">
              <Users className="size-4 text-primary shrink-0" />
              <div className="min-w-0">
                <span className="text-xss label-caps font-semibold text-muted-foreground block truncate">{t('Colony')}</span>
                <span className="text-xs font-bold text-foreground block truncate">{colonyCountLabel}</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-card/60 border border-border/60 flex items-center gap-2.5">
              <Gamepad2 className="size-4 text-success-text shrink-0" />
              <div className="min-w-0">
                <span className="text-xss label-caps font-semibold text-muted-foreground block truncate">{t('Kategori')}</span>
                <span className="text-xs font-bold text-foreground block truncate">{categoryLabel}</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-card/60 border border-border/60 flex items-center gap-2.5">
              <ShieldCheck className="size-4 text-info-text shrink-0" />
              <div className="min-w-0">
                <span className="text-xss label-caps font-semibold text-muted-foreground block truncate">{t('Pengembang')}</span>
                <span className="text-xs font-bold text-foreground block truncate">{t(currentApp.developer)}</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-card/60 border border-border/60 flex items-center gap-2.5">
              <Globe className="size-4 text-warning-text shrink-0" />
              <div className="min-w-0">
                <span className="text-xss label-caps font-semibold text-muted-foreground block truncate">{t('Bahasa')}</span>
                <span className="text-xs font-bold text-foreground block truncate">
                  {currentApp.supportedLanguages?.[0] || 'ID, EN'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 pt-1">
            <AntAppDetailOverview
              currentApp={currentApp}
              relatedApps={relatedApps}
              appLinks={appLinks}
              onSelectOtherApp={onSelectOtherApp}
              onOpenEditDialog={() => setIsEditDialogOpen(true)}
            />
            <AntAppDetailSidebar
              currentApp={currentApp}
              colonyCountLabel={colonyCountLabel}
              categoryLabel={categoryLabel}
              appLinks={appLinks}
            />
          </div>
        </div>
      </ScrollArea>

      {canEdit && (
        <AntAppDetailEditDialog
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
          form={editForm}
          setForm={setEditForm}
          isUploadingLogo={isUploadingLogo}
          isUploadingBanner={isUploadingBanner}
          onUploadAsset={handleUploadAsset}
          isSaving={isSaving}
          onSave={handleSaveEdit}
        />
      )}

      <AntAppPlansDialog
        open={isPlansOpen}
        onOpenChange={setIsPlansOpen}
        appId={currentApp.id}
        appTitle={currentApp.title}
        currentPlanId={currentPlanId}
        onManageSubscription={() => {
          setIsPlansOpen(false);
          window.dispatchEvent(
            new CustomEvent('anticeil_open_user_settings', {
              detail: { section: 'subscriptions' },
            })
          );
        }}
      />
    </div>
  );
}
