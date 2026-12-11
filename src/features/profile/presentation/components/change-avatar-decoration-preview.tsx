import { ShoppingBag } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';

interface SelectedDecorationData {
  name: string;
  paidOnly?: boolean;
  priceDew?: number;
  priceIdr?: number;
}

interface ChangeAvatarDecorationPreviewProps {
  avatarUrl?: string | null;
  selectedDecoration: string;
  selectedDecImageUrl: string | null;
  selectedDecData: SelectedDecorationData | undefined;
  isSelectedOwned: boolean;
  onShopRedirect: () => void;
  locale: string;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChangeAvatarDecorationPreview({
  avatarUrl,
  selectedDecoration,
  selectedDecImageUrl,
  selectedDecData,
  isSelectedOwned,
  onShopRedirect,
  locale,
  t,
}: ChangeAvatarDecorationPreviewProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 w-full">
      <div className="flex items-center justify-center gap-4">
        {/* Big Avatar Preview */}
        <div className="size-[170px] rounded-xl bg-background/80 flex items-center justify-center relative shadow-inner border border-border/60">
          <AnticeilAvatarMannequin
            size="xl"
            avatarUrl={avatarUrl}
            decorationId={selectedDecoration}
            decorationImageUrl={selectedDecImageUrl}
            playMode="always-once"
            playTrigger={selectedDecoration}
          />
        </div>

        {/* Vertical Column of 4 small avatars showing real scaling */}
        <div className="flex flex-col items-center justify-between h-[170px] py-1">
          {/* 44px */}
          <AnticeilAvatarMannequin
            size="lg"
            avatarUrl={avatarUrl}
            decorationId={selectedDecoration}
            decorationImageUrl={selectedDecImageUrl}
            playMode="always-once"
            playTrigger={selectedDecoration}
          />

          {/* 32px */}
          <AnticeilAvatarMannequin
            size="md"
            avatarUrl={avatarUrl}
            decorationId={selectedDecoration}
            decorationImageUrl={selectedDecImageUrl}
            playMode="always-once"
            playTrigger={selectedDecoration}
          />

          {/* 24px */}
          <AnticeilAvatarMannequin
            size="xs"
            avatarUrl={avatarUrl}
            decorationId={selectedDecoration}
            decorationImageUrl={selectedDecImageUrl}
            playMode="always-once"
            playTrigger={selectedDecoration}
          />

          {/* 20px */}
          <AnticeilAvatarMannequin
            size="xs"
            className="size-5"
            avatarUrl={avatarUrl}
            decorationId={selectedDecoration}
            decorationImageUrl={selectedDecImageUrl}
            playMode="always-once"
            playTrigger={selectedDecoration}
          />
        </div>
      </div>

      {/* Item info badge when locked */}
      {selectedDecData && !isSelectedOwned && selectedDecoration !== 'none' && (
        <div className="w-full max-w-[260px] p-2.5 rounded-xl bg-card border border-primary/30 flex items-center justify-between gap-2 shadow-xs">
          <div className="min-w-0">
            <div className="text-xs font-bold text-foreground truncate">{selectedDecData.name}</div>
            <div
              className={cn(
                'text-xss font-medium',
                selectedDecData.paidOnly || !selectedDecData.priceDew
                  ? 'text-currency-dew-paid-text'
                  : 'text-currency-dew-text',
              )}
            >
              {selectedDecData.priceDew
                ? `${selectedDecData.priceDew} ${selectedDecData.paidOnly ? t('Dew Permanen') : 'Dew'}`
                : selectedDecData.priceIdr
                  ? `Rp ${selectedDecData.priceIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}`
                  : `200 ${t('Dew Permanen')}`}
            </div>
          </div>
          <button
            type="button"
            onClick={onShopRedirect}
            className="px-2.5 py-1 rounded-lg text-xss font-bold bg-primary text-primary-foreground hover:opacity-90 transition-opacity flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ShoppingBag className="w-3 h-3" />
            <span>{t('Beli')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
