import type { RefObject } from 'react';
import { Sparkles, Check, User, ImagePlus, Image as ImageIcon, Trash2 } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { CURATED_GIFS } from '@/shared/ui/profile/select-image-presets.ts';

interface SelectImagePickerTabProps {
  isAvatar: boolean;
  canUploadGif: boolean;
  recentUploads: string[];
  currentImageUrl?: string | null;
  fileInputRef: RefObject<HTMLInputElement>;
  handleSelectRecent: (url: string) => void;
  onOpenGifTab: () => void;
  onRemoveImage?: () => void;
}

export function SelectImagePickerTab({
  isAvatar,
  canUploadGif,
  recentUploads,
  currentImageUrl,
  fileInputRef,
  handleSelectRecent,
  onOpenGifTab,
  onRemoveImage,
}: SelectImagePickerTabProps) {
  const { t } = useTranslation();
  return (
            <>
              {/* 2 Big Action Cards (Upload Image & Choose GIF) */}
              <div className="grid grid-cols-2 gap-3">
                {/* 1. Upload Image Card */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-32 rounded-xl bg-card border border-border/80 hover:border-primary/60 flex flex-col items-center justify-center gap-1.5 px-3 transition-all cursor-pointer group shadow-xs relative"
                >
                  {canUploadGif && (
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-4xs font-black tracking-widest bg-success-solid/90 text-success-foreground shadow-xs">
                      {t('GIF READY')}
                    </span>
                  )}
                  <div className="size-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                    <ImagePlus className="size-5" />
                  </div>
                  <span className="text-xs font-bold text-foreground">
                    {canUploadGif ? t('Upload Image / GIF') : t('Upload Image')}
                  </span>
                  <span className="text-xss text-muted-foreground text-center leading-tight">
                    {canUploadGif
                      ? t('PNG, JPG, WebP, GIF')
                      : t('PNG/JPG/WebP gratis')}
                  </span>
                </button>

                {/* 2. Choose GIF Card (with Collage Visual like Discord) */}
                <button
                  type="button"
                  onClick={() => onOpenGifTab()}
                  className="h-32 rounded-xl border border-border/80 hover:border-primary/60 relative flex flex-col items-center justify-center gap-2 transition-all cursor-pointer group overflow-hidden shadow-xs"
                >
                  {/* 2x2 Collage Background */}
                  <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 opacity-50 group-hover:opacity-70 transition-opacity">
                    <img src={CURATED_GIFS[0].items[0].url} alt="" className="size-full object-cover" />
                    <img src={CURATED_GIFS[2].items[0].url} alt="" className="size-full object-cover" />
                    <img src={CURATED_GIFS[1].items[0].url} alt="" className="size-full object-cover" />
                    <img src={CURATED_GIFS[2].items[1].url} alt="" className="size-full object-cover" />
                  </div>
                  <div className="absolute inset-0 bg-scrim/60 backdrop-blur-2xs" />

                  {/* Top-right badge */}
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-4xs font-black tracking-widest bg-warning-solid/90 text-warning-foreground shadow-xs z-10">
                    {canUploadGif ? t('NECTAR / SHOP') : t('SHOP')}
                  </span>

                  {/* Centered label */}
                  <div className="relative z-10 flex flex-col items-center gap-1.5">
                    <div className="size-9 rounded-full bg-background/85 flex items-center justify-center text-accent-pink-text group-hover:scale-110 transition-transform shadow-xs">
                      <Sparkles className="size-5" />
                    </div>
                    <span className="text-xs font-bold text-scrim-foreground drop-shadow-sm">
                      {isAvatar ? t('Animated Avatars') : t('Animated Banners')}
                    </span>
                  </div>
                </button>
              </div>

              {currentImageUrl && onRemoveImage && (
                <button
                  type="button"
                  onClick={onRemoveImage}
                  className="h-9 w-full rounded-lg bg-destructive/10 text-destructive-text hover:bg-destructive/20 transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                  {isAvatar ? t('Hapus Avatar') : t('Hapus Banner')}
                </button>
              )}

              {/* Recent Avatars / Banners Section (FULLSTACK LIVE DATA) */}
              <div className="space-y-2 pt-1">
                <div>
                  <h3 className="text-xs font-bold text-foreground">
                    {isAvatar ? t('Recent Avatars') : t('Recent Banners')}
                  </h3>
                  <p className="text-2xs text-muted-foreground">
                    {isAvatar
                      ? t('Access your 6 most recent avatar uploads.')
                      : t('Access your 6 most recent banner uploads.')}
                  </p>
                </div>

                {/* 6 Real Slots */}
                <div className="grid grid-cols-6 gap-2 pt-1">
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const url = recentUploads[idx];
                    if (url) {
                      const isCurrent = currentImageUrl === url;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectRecent(url)}
                          className={cn(
                            'relative aspect-square border overflow-hidden transition-all hover:scale-105 cursor-pointer bg-muted/40 shadow-xs group',
                            isAvatar ? 'rounded-full' : 'rounded-lg',
                            isCurrent
                              ? 'border-primary ring-2 ring-primary/50'
                              : 'border-border/70 hover:border-border'
                          )}
                          title={t('Pilih item ini')}
                        >
                          <img src={url} alt={`Recent ${idx}`} className="size-full object-cover" />
                          {isCurrent && (
                            <div className="absolute inset-0 bg-primary/70 flex items-center justify-center">
                              <Check className="size-4 text-primary-foreground" />
                            </div>
                          )}
                        </button>
                      );
                    }

                    // Empty placeholder slot with silhouette (Discord Parity)
                    return (
                      <button
                        key={`empty-${idx}`}
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={cn(
                          'relative aspect-square border border-dashed border-border/70 bg-muted/20 hover:bg-muted/40 hover:border-primary/50 transition-all flex items-center justify-center cursor-pointer group',
                          isAvatar ? 'rounded-full' : 'rounded-lg'
                        )}
                        title={t('Unggah ke slot ini')}
                      >
                        {isAvatar ? (
                          <User className="size-5 text-muted-foreground/35 group-hover:text-primary/70 transition-colors" />
                        ) : (
                          <ImageIcon className="size-5 text-muted-foreground/35 group-hover:text-primary/70 transition-colors" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
  );
}
