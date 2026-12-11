import type { RefObject } from 'react';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { AvatarDecorationRenderer } from '@/features/profile/presentation/components/avatar-decoration-renderer';

interface EditProfileAvatarSectionProps {
  avatarInputRef: RefObject<HTMLInputElement | null>;
  compressAndLoadImage: (
    file: File,
    maxWidth: number,
    maxHeight: number,
    onLoad: (dataUrl: string) => void,
  ) => void | Promise<void>;
  setProfileAvatarUrl: (url: string) => void;
  onSelectImage: (mode: 'avatar' | 'banner') => void;
  activeAvatar: string | null;
  currentUserName: string;
  onOpenAvatarDecoration: () => void;
  onHoverDecorationEnter: () => void;
  onHoverDecorationLeave: () => void;
  hoveredShopDecorationName: string | null;
  effectiveDecoration: string | null;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EditProfileAvatarSection({
  avatarInputRef,
  compressAndLoadImage,
  setProfileAvatarUrl,
  onSelectImage,
  activeAvatar,
  currentUserName,
  onOpenAvatarDecoration,
  onHoverDecorationEnter,
  onHoverDecorationLeave,
  hoveredShopDecorationName,
  effectiveDecoration,
  t,
}: EditProfileAvatarSectionProps) {
  return (
    <div className="space-y-1.5">
      <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
        {t('Avatar & Decoration')}
      </span>
      <input
        type="file"
        ref={avatarInputRef}
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            compressAndLoadImage(file, 256, 256, (dataUrl) => {
              setProfileAvatarUrl(dataUrl);
              toast.success(t('Foto avatar dipilih!'));
            });
          }
        }}
      />
      <div className="grid grid-cols-2 gap-2.5">
        <div
          onClick={() => onSelectImage('avatar')}
          className="aspect-square rounded-xl border border-border bg-muted/40 hover:border-primary/70 flex items-center justify-center cursor-pointer group relative transition-all"
          title={t('Pilih Avatar')}
        >
          <div className="size-16 sm:size-18 rounded-full overflow-hidden border border-border/80 bg-muted/40 flex items-center justify-center text-xl shadow-inner relative group-hover:scale-105 transition-transform">
            {activeAvatar ? (
              <img
                src={activeAvatar}
                alt="Avatar"
                className="size-full object-cover"
              />
            ) : (
              <div className="size-full flex items-center justify-center bg-sidebar-primary/20 text-sidebar-primary font-bold text-base select-none">
                {currentUserName ? currentUserName.slice(0, 2).toUpperCase() : 'U'}
              </div>
            )}
          </div>
        </div>

        <div
          onClick={onOpenAvatarDecoration}
          onMouseEnter={onHoverDecorationEnter}
          onMouseLeave={onHoverDecorationLeave}
          className="aspect-square rounded-xl border border-border bg-muted/40 hover:border-primary/70 flex items-center justify-center cursor-pointer group relative transition-all"
          title={hoveredShopDecorationName ? t('Contoh Toko: {{name}}', { name: hoveredShopDecorationName }) : t('Pilih Dekorasi Avatar')}
        >
          <div className="relative size-16 sm:size-18 rounded-full flex items-center justify-center">
            {effectiveDecoration && effectiveDecoration !== 'none' ? (
              <>
                <div className="size-full rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden">
                  <AnticeilAvatarMannequin
                    size="md"
                    statusDot={false}
                    className="size-full"
                  />
                </div>
                <AvatarDecorationRenderer decorationId={effectiveDecoration} />
              </>
            ) : (
              <div className="relative size-full rounded-full flex items-center justify-center">
                <div className="size-full rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden">
                  <AnticeilAvatarMannequin
                    size="md"
                    statusDot={false}
                    className="size-full"
                  />
                </div>

                <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                  <div className="size-7 rounded-full bg-secondary border border-border text-secondary-foreground flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                    <Plus className="w-4 h-4" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {hoveredShopDecorationName && (
            <div className="absolute bottom-1.5 inset-x-2 text-center pointer-events-none z-30">
              <span className="text-xss font-bold text-scrim-foreground bg-scrim/90 px-2 py-0.5 rounded-full border border-scrim-border truncate inline-block max-w-[90%] shadow-xs animate-in fade-in zoom-in-95 duration-150">
                {hoveredShopDecorationName}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
