import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { checkTextRateLimit, recordTextMessage } from '@/features/chat-input/index';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { ColonyMessage, ColonyRole } from '@/features/chat/domain/entities/chat-types';
import type { DiscordEmoji, DiscordSticker, DiscordGifItem } from '@/features/chat/domain/entities/anticeil-media-data';
import { giftsApi } from '@/features/billing/data/datasources/gifts-api';
import { subscriptionsApi } from '@/features/billing/data/datasources/subscriptions-api';
import { formatPlanIdr, getPaidPlanById } from '@/features/billing/lib/plan-entitlements';
import type { UseMessageActionsOptions } from '@/features/chat/presentation/hooks/message-actions/types';

export function useMessageMedia(options: UseMessageActionsOptions) {
  const { currentUser, activeChannel, activeColony, members, setInputText, setMessagesMap, setIsMediaPickerOpen, setIsGiftModalOpen, t } = options;

  // Fullstack Discord Sticker sender (direct message attachment)
  const handleSendSticker = async (sticker: DiscordSticker) => {
    if (!activeChannel) return;
    const rateCheck = checkTextRateLimit();
    if (!rateCheck.allowed) {
      toast.error(rateCheck.reason || 'Terlalu cepat mengirim pesan. Harap tunggu sebentar.');
      return;
    }
    recordTextMessage();
    setIsMediaPickerOpen(false);
    const currentUserId = currentUser?.id || 'anon-user';
    const currentUserName =
      `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
      currentUser?.email?.split('@')[0] ||
      'Pengguna Anticeil';

    const myMemberInfo = members.find((m) => m.id === currentUserId || m.email === currentUser?.email);
    let myRole: ColonyRole = myMemberInfo?.role || 'member';
    if (activeColony?.role === 'owner') myRole = 'owner';
    else if (activeColony?.role === 'admin') myRole = 'admin';

    const payload: Partial<ColonyMessage> = {
      channelId: activeChannel.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderEmail: currentUser?.email || 'user@anticeil.com',
      senderAvatar: currentUser?.imageUrl ?? null,
      senderRole: myRole,
      content: '',
      attachments: [
        {
          type: 'sticker',
          url: sticker.url,
          name: sticker.name,
        },
      ],
    };

    try {
      const saved = await colonyApi.sendMessage(activeChannel.id, payload);
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === saved.id)) return prev;
        return { ...prev, [activeChannel.id]: [...list, saved] };
      });
    } catch (err) {
      console.error('Failed to send sticker', err);
    }
  };

  // Fullstack Discord GIF sender (direct animated GIF attachment)
  const handleSendGif = async (gif: DiscordGifItem) => {
    if (!activeChannel) return;
    const rateCheck = checkTextRateLimit();
    if (!rateCheck.allowed) {
      toast.error(rateCheck.reason || 'Terlalu cepat mengirim pesan. Harap tunggu sebentar.');
      return;
    }
    recordTextMessage();
    setIsMediaPickerOpen(false);
    const currentUserId = currentUser?.id || 'anon-user';
    const currentUserName =
      `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
      currentUser?.email?.split('@')[0] ||
      'Pengguna Anticeil';

    const myMemberInfo = members.find((m) => m.id === currentUserId || m.email === currentUser?.email);
    let myRole: ColonyRole = myMemberInfo?.role || 'member';
    if (activeColony?.role === 'owner') myRole = 'owner';
    else if (activeColony?.role === 'admin') myRole = 'admin';

    const payload: Partial<ColonyMessage> = {
      channelId: activeChannel.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderEmail: currentUser?.email || 'user@anticeil.com',
      senderAvatar: currentUser?.imageUrl ?? null,
      senderRole: myRole,
      content: '',
      attachments: [
        {
          type: 'gif',
          url: gif.url,
          name: gif.title,
        },
      ],
    };

    try {
      const saved = await colonyApi.sendMessage(activeChannel.id, payload);
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === saved.id)) return prev;
        return { ...prev, [activeChannel.id]: [...list, saved] };
      });
    } catch (err) {
      console.error('Failed to send GIF', err);
    }
  };

  // Fullstack Discord Nitro Gift sender via Midtrans Sandbox payment
  const handleSendGift = async (tier: 'nectar' | 'pollen' | 'royal' | 'nitro' | 'nitro_basic') => {
    if (!activeChannel) return;
    setIsGiftModalOpen(false);
    const isRoyal = tier === 'royal';
    const isNectar = tier === 'nectar' || tier === 'nitro';
    const currentUserId = currentUser?.id || 'anon-user';
    const currentUserName =
      `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
      currentUser?.email?.split('@')[0] ||
      'Pengguna Anticeil';

    const myMemberInfo = members.find((m) => m.id === currentUserId || m.email === currentUser?.email);
    let myRole: ColonyRole = myMemberInfo?.role || 'member';
    if (activeColony?.role === 'owner') myRole = 'owner';
    else if (activeColony?.role === 'admin') myRole = 'admin';

    const planDef = getPaidPlanById(isRoyal ? 'royal' : isNectar ? 'nectar' : 'pollen');
    const giftTitle = planDef.giftTitle;
    const giftName = `Anticeil ${planDef.giftInventoryName}`;
    const giftPrice = formatPlanIdr(planDef.monthlyPriceIdr);

    const proceedPostMessage = async (voucherCode?: string, gatewayName = 'Anticeil Pay') => {
      const payload: Partial<ColonyMessage> = {
        channelId: activeChannel.id,
        senderId: currentUserId,
        senderName: currentUserName,
        senderEmail: currentUser?.email || 'user@anticeil.com',
        senderAvatar: currentUser?.imageUrl ?? null,
        senderRole: myRole,
        content: `🎁 Hadiah Anticeil ${giftTitle} untuk kamu! ${voucherCode ? `(Kode Voucher: **${voucherCode}**)` : ''}`,
        attachments: [
          {
            type: 'gift',
            url: isRoyal
              ? 'https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/crown.svg'
              : isNectar
              ? 'https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/sparkles.svg'
              : '',
            name: giftName,
            giftData: {
              tier,
              price: giftPrice,
              claimed: false,
              code: voucherCode,
            },
          },
        ],
      };

      const saved = await colonyApi.sendMessage(activeChannel.id, payload);
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === saved.id)) return prev;
        return { ...prev, [activeChannel.id]: [...list, saved] };
      });
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
      toast.success(t('Hadiah {{name}} berhasil dibayar via {{gateway}} dan terkirim! 🎉', { name: giftTitle, gateway: gatewayName }));
    };

    try {
      await subscriptionsApi.runGatewayCheckout({
        mayarPayload: { isGift: true, giftType: tier },
        createMidtransToken: () => giftsApi.createGiftToken(tier as any),
        verifyMidtransPayment: (orderId) => giftsApi.verifyGiftPayment(orderId),
        mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk mengirim hadiah.'),
        verifyLoadingMessage: t('Memverifikasi pembayaran...'),
        pendingMessage: t('Menunggu pembayaran diselesaikan...'),
        errorMessage: t('Pembayaran gagal atau dibatalkan.'),
        onVerified: async (verifyRes, gateway) => {
          await proceedPostMessage(verifyRes?.code, gateway === 'Mayar' ? 'Mayar' : 'Anticeil Pay');
        },
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses pembayaran'));
      console.error('Failed to send gift checkout', err);
    }
  };

  // Fullstack Emoji inserter / handler
  const handleSelectEmoji = (emoji: DiscordEmoji) => {
    if (emoji.url.length <= 4 && !emoji.url.startsWith('http')) {
      setInputText((prev) => prev + emoji.url);
    } else {
      setInputText((prev) => (prev ? `${prev} ${emoji.code} ` : `${emoji.code} `));
    }
  };

  return { handleSendSticker, handleSendGif, handleSendGift, handleSelectEmoji };
}
