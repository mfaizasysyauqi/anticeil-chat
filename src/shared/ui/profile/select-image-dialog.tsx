import type { OwnedAnimatedItem } from '@/shared/ui/profile/select-image-types.ts';
export type { OwnedAnimatedItem } from '@/shared/ui/profile/select-image-types.ts';
import React, { useState, useRef, useEffect } from 'react';
import { X, ArrowLeft, Zap } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { profileApi } from '@/shared/api/profile/profile-api';
import { hasNectarThemeAccess } from '@/shared/contracts/billing/plan-entitlements';
import { SelectImagePickerTab } from '@/shared/ui/profile/select-image-picker-tab.tsx';
import { SelectImageGifTab } from '@/shared/ui/profile/select-image-gif-tab.tsx';

export interface SelectImageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'avatar' | 'banner';
  currentImageUrl?: string | null;
  onSelectImage: (previewUrl: string, file?: File) => void;
  onRemoveImage?: () => void;
  onOpenNectarUpgrade?: () => void;
  onOpenShop?: (category?: string) => void;
  ownedAnimatedItems?: OwnedAnimatedItem[];
  hasNectarAccess?: boolean;
}


export function SelectImageDialog({
  open,
  onOpenChange,
  mode,
  currentImageUrl,
  onSelectImage,
  onRemoveImage,
  onOpenNectarUpgrade,
  onOpenShop,
  ownedAnimatedItems = [],
  hasNectarAccess,
}: SelectImageDialogProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<'picker' | 'gif'>('picker');
  const [searchQuery, setSearchQuery] = useState('');
  const [recentUploads, setRecentUploads] = useState<string[]>([]);
  const [, setIsLoadingRecent] = useState(true);

  const isAvatar = mode === 'avatar';
  const canUploadGif = hasNectarAccess ?? hasNectarThemeAccess();

  // Load Real User Recent Uploads from Database
  useEffect(() => {
    if (!open) return;
    setActiveTab('picker');
    setSearchQuery('');

    // Load fullstack recent uploads from user profile
    setIsLoadingRecent(true);
    profileApi.getProfile()
      .then((data) => {
        const list = isAvatar ? data.recentAvatars || [] : data.recentBanners || [];
        const activeUrl = isAvatar
          ? (currentImageUrl || data.avatarUrl)
          : (currentImageUrl || data.bannerUrl);

        let merged = [...list];
        if (activeUrl && !merged.includes(activeUrl)) {
          merged = [activeUrl, ...merged];
        }
        setRecentUploads(merged.slice(0, 6));
      })
      .catch(() => {})
      .finally(() => {
        setIsLoadingRecent(false);
      });
  }, [open, isAvatar, currentImageUrl]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    if (isGif && !canUploadGif) {
      toast.info(
        isAvatar
          ? t('Upload GIF kustom membutuhkan langganan Nectar/Royal, atau pilih Animated Avatar dari Shop. Gambar statis gratis diunggah.')
          : t('Upload GIF kustom membutuhkan langganan Nectar/Royal, atau pilih Animated Banner dari Shop. Gambar statis gratis diunggah.')
      );
      setActiveTab('gif');
      return;
    }

    if (file.size > (isGif ? 10 : 8) * 1024 * 1024) {
      toast.error(t('Ukuran file maksimal 10 MB untuk GIF dan 8 MB untuk gambar statis.'));
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    onSelectImage(previewUrl, file);
    onOpenChange(false);
  };

  const handleSelectRecent = (url: string) => {
    onSelectImage(url);
    onOpenChange(false);
  };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-backdrop backdrop-blur-xs p-4 animate-in fade-in duration-150"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="relative w-full max-w-lg p-0 overflow-hidden bg-card text-card-foreground border border-border shadow-2xl rounded-2xl animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
          {activeTab === 'gif' ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('picker')}
                className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors cursor-pointer"
                title={t('Kembali')}
              >
                <ArrowLeft className="size-5" />
              </button>
              <div>
                <h2 className="text-base font-bold tracking-tight text-foreground">
                  {t('Choose a GIF')}
                </h2>
                <p className="text-2xs text-muted-foreground">
                  {canUploadGif
                    ? t('Unggah GIF kustom atau pilih item animasi dari Shop.')
                    : t('Pilih animasi GIF milik Anda dari Shop.')}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">
                {isAvatar ? t('Select an Image') : t('Select Profile Banner')}
              </h2>
              <p className="text-2xs text-muted-foreground">
                {isAvatar
                  ? canUploadGif
                    ? t('Unggah foto atau GIF kustom (Nectar/Royal aktif), atau pilih dari avatar terbaru Anda.')
                    : t('Unggah gambar statis gratis (GIF kustom via Nectar/Royal), atau pilih avatar terbaru.')
                  : canUploadGif
                    ? t('Unggah banner gambar atau GIF kustom (Nectar/Royal aktif), atau pilih banner terbaru Anda.')
                    : t('Unggah banner statis gratis (GIF kustom via Nectar/Royal), atau pilih banner terbaru Anda.')}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Hidden file input (Static images free; GIF unlocked for Nectar/Royal) */}
        <input
          type="file"
          ref={fileInputRef}
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={handleFileUpload}
        />

        <div className="px-5 py-4 space-y-4 max-h-[65vh] overflow-y-auto custom-scrollbar">
          {/* TAB 1: PICKER (Discord-Parity) */}
          {activeTab === 'picker' && (
            <SelectImagePickerTab
              isAvatar={isAvatar}
              canUploadGif={canUploadGif}
              recentUploads={recentUploads}
              currentImageUrl={currentImageUrl}
              fileInputRef={fileInputRef}
              handleSelectRecent={handleSelectRecent}
              onOpenGifTab={() => setActiveTab('gif')}
              onRemoveImage={
                onRemoveImage
                  ? () => {
                      onRemoveImage();
                      onOpenChange(false);
                    }
                  : undefined
              }
            />
          )}

          {/* TAB 2: ANIMATED BANNERS / AVATARS (NECTAR GIF UPLOAD OR SHOP ITEMS) */}
          {activeTab === 'gif' && (
            <SelectImageGifTab
              canUploadGif={canUploadGif}
              ownedAnimatedItems={ownedAnimatedItems}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              isAvatar={isAvatar}
              handleSelectRecent={handleSelectRecent}
              fileInputRef={fileInputRef}
              onOpenShop={onOpenShop}
              onOpenChange={onOpenChange}
            />
          )}

          {/* Bottom Callout Banner (Nectar Status / CTA) */}
          {canUploadGif ? (
            <div className="p-3 rounded-xl bg-success/10 border border-success/25 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Zap className="size-4 text-success-text fill-current shrink-0" />
                <span className="text-xs font-semibold text-foreground">
                  {t('Paket Nectar / Royal aktif — Upload GIF kustom terbuka')}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="h-7 text-xs font-bold shrink-0 rounded-lg cursor-pointer"
              >
                {t('Unggah GIF')}
              </Button>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-gradient-to-r from-primary/15 via-tier-nectar/15 to-tier-nectar-end/15 border border-primary/25 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Zap className="size-4 text-tier-royal-text fill-current shrink-0" />
                <span className="text-xs font-semibold text-foreground">
                  {isAvatar
                    ? t('Animate your avatar with Nectar')
                    : t('Animate your profile banner with Nectar')}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onOpenNectarUpgrade?.();
                }}
                className="h-7 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shrink-0 rounded-lg shadow-xs cursor-pointer"
              >
                {t('Get Nectar')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
