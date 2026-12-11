import type { RefObject } from 'react';
import { Search, ImagePlus, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { OwnedAnimatedItem } from '@/features/profile/presentation/components/select-image-types';

interface SelectImageGifTabProps {
  canUploadGif: boolean;
  ownedAnimatedItems: OwnedAnimatedItem[];
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  isAvatar: boolean;
  handleSelectRecent: (url: string) => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onOpenShop?: (category?: string) => void;
  onOpenChange: (open: boolean) => void;
}

export function SelectImageGifTab({
  canUploadGif,
  ownedAnimatedItems,
  searchQuery,
  setSearchQuery,
  isAvatar,
  handleSelectRecent,
  fileInputRef,
  onOpenShop,
  onOpenChange,
}: SelectImageGifTabProps) {
  const { t } = useTranslation();
  return (
            <div className="space-y-3">
              {canUploadGif && (
                <div className="p-3 rounded-xl border border-success/30 bg-success/10 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground">
                      {t('Upload GIF Kustom (Nectar / Royal)')}
                    </p>
                    <p className="text-2xs text-muted-foreground">
                      {t('Unggah file .gif langsung dari perangkat Anda tanpa batas item Shop.')}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5 mr-1.5" />
                    {t('Pilih File GIF')}
                  </Button>
                </div>
              )}

              {ownedAnimatedItems.length > 0 ? (
                <>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isAvatar ? t('Cari animated avatar milik Anda...') : t('Cari animated banner milik Anda...')}
                      className="w-full h-8 pl-8 pr-3 bg-muted/30 border border-border/80 rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                    {ownedAnimatedItems
                      .filter(
                        (it) =>
                          !searchQuery ||
                          it.name.toLowerCase().includes(searchQuery.toLowerCase())
                      )
                      .map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => handleSelectRecent(it.imageUrl)}
                          className={cn(
                            'relative aspect-video rounded-lg overflow-hidden border border-border/70 hover:border-primary hover:scale-105 transition-all cursor-pointer group shadow-xs',
                            isAvatar && 'aspect-square rounded-full'
                          )}
                          title={it.name}
                        >
                          <img
                            src={it.imageUrl}
                            alt={it.name}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-scrim/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-[9px] font-bold text-scrim-foreground text-center px-1 truncate">
                              {it.name}
                            </span>
                          </div>
                        </button>
                      ))}
                  </div>
                </>
              ) : (
                <div className="p-5 rounded-xl border border-border/70 bg-muted/20 text-center space-y-2.5">
                  <div className="size-10 rounded-full bg-primary/15 text-primary flex items-center justify-center mx-auto">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-foreground">
                      {isAvatar ? t('Belum Ada Animated Avatar Shop') : t('Belum Ada Animated Banner Shop')}
                    </p>
                    <p className="text-2xs text-muted-foreground leading-relaxed">
                      {canUploadGif
                        ? t('Anda dapat langsung mengunggah GIF kustom lewat tombol di atas, atau menelusuri koleksi animasi tambahan di Shop.')
                        : isAvatar
                          ? t('Avatar statis gratis diunggah. Upload GIF kustom tersedia melalui langganan Nectar/Royal, atau beli Animated Avatar di Shop.')
                          : t('Banner statis gratis diunggah. Upload GIF kustom tersedia melalui langganan Nectar/Royal, atau beli Animated Banner di Shop.')}
                    </p>
                  </div>
                  {onOpenShop && (
                    <Button
                      type="button"
                      size="sm"
                      variant={canUploadGif ? 'outline' : 'default'}
                      onClick={() => {
                        onOpenChange(false);
                        onOpenShop(isAvatar ? 'animated_avatar' : 'profile_banner');
                      }}
                      className="h-8 text-xs font-bold cursor-pointer"
                    >
                      {isAvatar ? t('Beli Animated Avatar di Shop') : t('Beli Animated Banner di Shop')}
                    </Button>
                  )}
                </div>
              )}
            </div>
  );
}
