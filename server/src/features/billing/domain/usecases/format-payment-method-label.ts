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
