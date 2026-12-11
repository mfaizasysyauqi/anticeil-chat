import { Gift, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { ShopBalance } from '@/features/shop/data/datasources/shop-api';
import type { FriendMember } from '@/features/friends/index';

export interface ShopItemGiftPanelProps {
  balance: ShopBalance;
  friendsList: FriendMember[];
  giftRecipientId: string;
  setGiftRecipientId: (id: string) => void;
  giftMessage: string;
  setGiftMessage: (message: string) => void;
  isSendingGift: boolean;
  onSend: () => void;
  onCancel: () => void;
}

export function ShopItemGiftPanel({
  balance,
  friendsList,
  giftRecipientId,
  setGiftRecipientId,
  giftMessage,
  setGiftMessage,
  isSendingGift,
  onSend,
  onCancel,
}: ShopItemGiftPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="p-3 rounded-xl border border-primary/30 bg-muted/30 space-y-2.5">
      <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
        <Gift className="w-3.5 h-3.5 text-primary" />
        <span>{t('Kirim Hadiah ke Teman')}</span>
      </div>
      <div className="text-2xs text-muted-foreground">
        {t('Menggunakan Dew Permanen ({{paid}} Dew tersedia).', {
          paid: (balance.paidDew ?? balance.dew ?? 0).toLocaleString(),
        })}
      </div>
      <select
        value={giftRecipientId}
        onChange={(e) => setGiftRecipientId(e.target.value)}
        className="w-full h-8 px-2.5 rounded-lg bg-background border border-border text-xs text-foreground"
      >
        <option value="">{t('Pilih teman penerima...')}</option>
        {friendsList.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name || f.username || f.id}
          </option>
        ))}
      </select>
      <input
        type="text"
        value={giftMessage}
        onChange={(e) => setGiftMessage(e.target.value)}
        placeholder={t('Pesan ucapan opsional...')}
        className="w-full h-8 px-2.5 rounded-lg bg-background border border-border text-xs text-foreground"
      />
      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCancel}
          className="h-7 text-xs cursor-pointer"
        >
          {t('Batal')}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isSendingGift || !giftRecipientId}
          onClick={onSend}
          className="h-7 text-xs font-bold bg-primary text-primary-foreground cursor-pointer"
        >
          {isSendingGift ? <Loader2 className="w-3 h-3 animate-spin" /> : t('Kirim Hadiah')}
        </Button>
      </div>
    </div>
  );
}
