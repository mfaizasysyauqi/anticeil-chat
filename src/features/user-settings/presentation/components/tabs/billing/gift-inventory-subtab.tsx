import { useState, useEffect } from 'react';
import { Gift } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { giftsApi, type GiftItem } from '@/features/billing/data/datasources/gifts-api';
import { subscriptionsApi } from '@/features/billing/data/datasources/subscriptions-api';
import { GiftBadgeSection } from '@/features/user-settings/presentation/components/tabs/billing/gift-badge-section';
import { GiftPurchasedSection } from '@/features/user-settings/presentation/components/tabs/billing/gift-purchased-section';
import { GiftPurchaseDialog } from '@/features/user-settings/presentation/components/tabs/billing/gift-purchase-dialog';

export function GiftInventorySubtab() {
  const { t } = useTranslation();
  const [redeemCodeInput, setRedeemCodeInput] = useState('');
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [giftingCount, setGiftingCount] = useState(0);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [isPurchaseGiftOpen, setIsPurchaseGiftOpen] = useState(false);
  const [purchasingType, setPurchasingType] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const data = await giftsApi.getGiftsData();
      setGifts(data.gifts);
      setGiftingCount(data.giftingCount);
    } catch {
      const list = await giftsApi.getGifts();
      setGifts(list);
    }
  };

  useEffect(() => {
    loadData();

    // Auto-fill redeem code from URL if present (?redeem=CODE)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const codeParam = params.get('redeem');
      if (codeParam) {
        setRedeemCodeInput(codeParam.toUpperCase());
      }
    }
  }, []);

  const handleRedeemCode = async () => {
    if (!redeemCodeInput.trim()) {
      toast.error(t('Masukkan kode hadiah terlebih dahulu'));
      return;
    }
    setIsRedeeming(true);
    try {
      const res = await giftsApi.redeemCode(redeemCodeInput);
      if (res.success) {
        toast.success(t(res.message));
        setRedeemCodeInput('');
        await loadData();
      } else {
        toast.error(t(res.message));
      }
    } catch {
      toast.error(t('Gagal mengklaim kode hadiah'));
    } finally {
      setIsRedeeming(false);
    }
  };

  const handleBuyGiftMidtrans = async (
    type: 'nectar_basic' | 'nectar_boost' | 'royal_enterprise' | 'boost_1m' | 'nectar_1y',
  ) => {
    setPurchasingType(type);
    try {
      await subscriptionsApi.runGatewayCheckout({
        mayarPayload: { isGift: true, giftType: type },
        createMidtransToken: () => giftsApi.createGiftToken(type),
        verifyMidtransPayment: (orderId) => giftsApi.verifyGiftPayment(orderId),
        mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk membuat voucher hadiah.'),
        verifyLoadingMessage: t('Memverifikasi pembelian hadiah...'),
        pendingMessage: t('Menunggu penyelesaian pembayaran...'),
        errorMessage: t('Pembayaran dibatalkan atau terjadi kesalahan'),
        redirectMessage: t('Selesaikan pembayaran di tab baru, lalu cek status di tab Tagihan.'),
        onDone: () => {
          setPurchasingType(null);
          void loadData();
        },
        onVerified: async (verifyRes) => {
          toast.success(
            t('Hadiah berhasil dibeli! Kode voucher Anda: {{code}}', { code: verifyRes?.code || 'Tersedia di inventaris' }),
            { duration: 8000 },
          );
          setIsPurchaseGiftOpen(false);
          await loadData();
        },
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses pembelian hadiah'));
    } finally {
      setPurchasingType(null);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(t('Kode hadiah disalin ke clipboard!'));
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleCopyLink = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://dev-chat.anticeil.com';
    const link = `${origin}/?redeem=${code}`;
    navigator.clipboard.writeText(link);
    toast.success(t('Link klaim hadiah disalin ke clipboard! Bagikan ke teman Anda.'));
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">{t('Gift Inventory')}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t('Kirim hadiah langganan Nectar ke teman dan klaim kode voucher unik.')}
          </p>
        </div>
        <Button
          variant="teal"
          size="sm"
          onClick={() => setIsPurchaseGiftOpen(true)}
          className="h-9 font-semibold text-xs flex items-center gap-2 cursor-pointer shadow-sm"
        >
          <Gift className="w-4 h-4" />
          <span>{t('Beli Hadiah Baru')}</span>
        </Button>
      </div>

      {/* 1. Redeem Codes */}
      <div id="gift-redeem-codes" className="space-y-3 scroll-mt-4">
        <div>
          <h3 className="text-sm font-bold text-foreground">{t('Redeem Codes')}</h3>
          <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
            {t("Menerima kode hadiah Nectar atau Pollen? Masukkan kode unik Anda di bawah ini.")}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-xl">
          <Input
            value={redeemCodeInput}
            onChange={(e) => setRedeemCodeInput(e.target.value)}
            placeholder="NECTAR-XXXX-YYYY"
            className="h-10 text-xs font-mono uppercase bg-card border-border tracking-wider"
          />
          <Button
            variant="teal"
            onClick={handleRedeemCode}
            disabled={isRedeeming || !redeemCodeInput.trim()}
            className="h-10 px-6 font-bold text-xs rounded-xl shadow-xs cursor-pointer shrink-0"
          >
            {isRedeeming ? t('Mengklaim...') : t('Klaim Hadiah')}
          </Button>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      <GiftBadgeSection
        giftingCount={giftingCount}
        onPurchaseGift={() => setIsPurchaseGiftOpen(true)}
      />

      {/* Divider */}
      <div className="border-t border-border/50" />

      <GiftPurchasedSection
        gifts={gifts}
        copiedCode={copiedCode}
        onCopyCode={handleCopyCode}
        onCopyLink={handleCopyLink}
        onPurchaseGift={() => setIsPurchaseGiftOpen(true)}
      />

      <GiftPurchaseDialog
        open={isPurchaseGiftOpen}
        onOpenChange={setIsPurchaseGiftOpen}
        purchasingType={purchasingType}
        onBuyGift={handleBuyGiftMidtrans}
      />
    </div>
  );
}
