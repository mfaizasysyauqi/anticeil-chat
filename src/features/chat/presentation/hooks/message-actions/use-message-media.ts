import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { checkTextRateLimit, recordTextMessage } from '@/shared/utils/text-limit';;

import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import type { ColonyMessage, ColonyRole } from '@/core/types';
import type { DiscordEmoji, DiscordSticker, DiscordGifItem } from '@/shared/contracts/media/anticeil-media-data';
import { giftsApi } from '@/shared/api/billing/gifts-api';
import { subscriptionsApi } from '@/shared/api/billing/subscriptions-api';
import { formatPlanIdr, getPaidPlanById } from '@/shared/contracts/billing/plan-entitlements';
import type { UseMessageActionsOptions } from '@/features/chat/presentation/hooks/message-actions/types';

export function useMessageMedia(options: UseMessageActionsOptions) {
  const { currentUser, activeChannel, activeColony, members, setInputText, setMessagesMap, setIsMediaPickerOpen, setIsGiftModalOpen, t } = options;

  const sendMessageMutation = useMutation({
    mutationFn: (params: Parameters<typeof messageApi.sendMessage>) =>
      messageApi.sendMessage(...params),
  });
  const sendMessage = (...args: Parameters<typeof messageApi.sendMessage>) =>
    sendMessageMutation.mutateAsync(args);

  const checkoutMutation = useMutation({
    mutationFn: (params: Parameters<typeof subscriptionsApi.runGatewayCheckout>) =>
      subscriptionsApi.runGatewayCheckout(...params),
  });
  const runGatewayCheckout = (...args: Parameters<typeof subscriptionsApi.runGatewayCheckout>) =>
    checkoutMutation.mutateAsync(args);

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
      const saved = await sendMessage(activeChannel.id, payload);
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
      const saved = await sendMessage(activeChannel.id, payload);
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

      const saved = await sendMessage(activeChannel.id, payload);
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === saved.id)) return prev;
        return { ...prev, [activeChannel.id]: [...list, saved] };
      });
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
      toast.success(t('Hadiah {{name}} berhasil dibayar via {{gateway}} dan terkirim! 🎉', { name: giftTitle, gateway: gatewayName }));
    };

    try {
      await runGatewayCheckout({
        checkoutPayload: { isGift: true, giftType: tier },
        createMidtransToken: () => giftsApi.createGiftToken(tier as any),
        verifyMidtransPayment: (orderId) => giftsApi.verifyGiftPayment(orderId),
        openMessage: t('Halaman pembayaran Midtrans dibuka. Selesaikan pembayaran untuk mengirim hadiah.'),
        verifyLoadingMessage: t('Memverifikasi pembayaran...'),
        pendingMessage: t('Menunggu pembayaran diselesaikan...'),
        errorMessage: t('Pembayaran gagal atau dibatalkan.'),
        onVerified: async (verifyRes: any) => {
          await proceedPostMessage(verifyRes?.code, 'Midtrans');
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
