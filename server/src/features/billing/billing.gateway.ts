export function getMidtransConfig() {
  const serverKey = (process.env.AP_MIDTRANS_SERVER_KEY || process.env.MIDTRANS_SERVER_KEY || '').trim();
  const clientKey =
    (process.env.AP_MIDTRANS_CLIENT_KEY || process.env.VITE_MIDTRANS_CLIENT_KEY || '').trim() ||
    'Mid-client-yRBpRaqmL0lFDRLN';
  const isProduction = process.env.AP_MIDTRANS_IS_PRODUCTION === 'true';
  return { serverKey, clientKey, isProduction };
}

export function formatPaymentMethodLabel(paymentType?: string | null, gateway?: string | null): string {
  const raw = String(paymentType || '').trim();
  const lower = raw.toLowerCase();
  if (!raw || lower === 'manual') {
    if (gateway === 'mayar') return 'Mayar Checkout';
    if (gateway === 'midtrans') return 'Midtrans Snap';
    return 'Menunggu Pemilihan Metode';
  }
  if (lower === 'mayar') return 'Mayar (QRIS / E-Wallet / VA)';
  if (lower === 'midtrans') return 'Midtrans Snap';
  if (lower === 'qris') return 'QRIS';
  if (lower === 'gopay') return 'GoPay';
  if (lower === 'shopeepay') return 'ShopeePay';
  if (lower === 'bank_transfer' || lower === 'echannel') return 'Virtual Account Bank';
  if (lower === 'credit_card') return 'Kartu Kredit / Debit';
  if (lower === 'cstore') return 'Gerai Retail';
  return raw;
}

export function resolveGatewayName(gateway?: string | null, snapToken?: string | null, paymentType?: string | null): string {
  const g = String(gateway || '').toLowerCase();
  const tok = String(snapToken || '').toLowerCase();
  const pt = String(paymentType || '').toLowerCase();
  if (g === 'mayar' || tok.startsWith('mayar_') || pt === 'mayar') return 'Mayar Payment Gateway';
  if (g === 'midtrans' || tok.length > 0 || pt === 'midtrans') return 'Midtrans Snap Gateway';
  return 'Anticeil Billing';
}

export function resolveTxCategory(planId?: string | null, description?: string | null, id?: string | null): string {
  const p = String(planId || '').toLowerCase();
  const d = String(description || '').toLowerCase();
  const oid = String(id || '').toUpperCase();
  if (oid.includes('-BST-') || p === 'colony_boost' || d.includes('boost')) return 'boost';
  if (oid.includes('-GFT-') || p.startsWith('gift_') || d.includes('hadiah') || d.includes('gift')) return 'gift';
  if (oid.includes('-SHP-') || p.startsWith('shop_')) return 'shop';
  return 'subscription';
}

export function maskAccountDetails(type: 'e-wallet' | 'card' | 'bank_transfer', provider: string, rawAccount: string): {
  details: string;
  last4: string | null;
} {
  const trimmed = rawAccount.trim();
  const digits = trimmed.replace(/\D/g, '');
  const last4 = digits.length >= 4 ? digits.slice(-4) : null;
  if (!trimmed) {
    return {
      details:
        type === 'e-wallet'
          ? `${provider || 'QRIS / E-Wallet'} Terhubung`
          : type === 'card'
          ? `${provider || 'Kartu'} Terdaftar`
          : `${provider || 'Virtual Account'} Bank`,
      last4: null,
    };
  }
  if (type === 'card' && digits.length >= 4) {
    return { details: `${provider ? `${provider} ` : ''}•••• •••• •••• ${digits.slice(-4)}`, last4 };
  }
  if (digits.length >= 7) {
    const head = digits.slice(0, Math.min(4, digits.length - 4));
    const tail = digits.slice(-4);
    return { details: `${provider ? `${provider} • ` : ''}${head}••••${tail}`, last4 };
  }
  return { details: `${provider ? `${provider} • ` : ''}${trimmed}`, last4 };
}

export async function checkMidtransOrderStatus(orderId: string) {
  const { serverKey, isProduction } = getMidtransConfig();
  if (!serverKey) {
    return { configured: false as const };
  }
  const auth = Buffer.from(`${serverKey}:`).toString('base64');
  const endpoint = isProduction
    ? `https://api.midtrans.com/v2/${encodeURIComponent(orderId)}/status`
    : `https://api.sandbox.midtrans.com/v2/${encodeURIComponent(orderId)}/status`;
  const res = await fetch(endpoint, {
    headers: { Accept: 'application/json', Authorization: `Basic ${auth}` },
  });
  const data = (await res.json()) as any;
  const txStatus = String(data?.transaction_status || '').toLowerCase();
  const fraudStatus = String(data?.fraud_status || '').toLowerCase();
  const isPaid = txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus === 'accept');
  const isFailed = txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny' || txStatus === 'failure';
  return {
    configured: true as const,
    txStatus,
    isPaid,
    isFailed,
    paymentType: data?.payment_type || 'midtrans',
    statusMessage: data?.status_message || null,
  };
}

export function inferOrderFlags(orderId: string, planId?: string | null) {
  const upper = orderId.toUpperCase();
  const p = String(planId || '').toLowerCase();
  const isGift = upper.includes('-GFT-') || p.startsWith('gift_');
  const isShop = upper.includes('-SHP-') || p.startsWith('shop_');
  const isBoost = !isGift && (upper.includes('-BST-') || p === 'colony_boost');
  let boostCount = 1;
  if (isBoost) {
    const match = upper.match(/-BST-(\d+)-/);
    if (match) boostCount = Math.max(1, Number(match[1]) || 1);
  }
  const fallbackPlanId = upper.includes('-ROY-')
    ? 'royal_enterprise'
    : upper.includes('-POL-')
    ? 'nectar_basic'
    : upper.includes('-BST-')
    ? 'boost_1m'
    : upper.includes('-YEA-')
    ? 'nectar_1y'
    : 'nectar_boost';
  return {
    isGift,
    isShop,
    isBoost,
    count: boostCount,
    planId: p || fallbackPlanId,
  };
}
