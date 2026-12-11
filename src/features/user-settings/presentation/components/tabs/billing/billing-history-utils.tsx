import { CreditCard, Landmark, Smartphone } from 'lucide-react';
import type { PaymentMethodItem, TransactionItem } from '@/features/billing/data/datasources/billing-api';

const PROVIDERS_BY_TYPE: Record<PaymentMethodItem['type'], string[]> = {
  'e-wallet': ['QRIS', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja'],
  bank_transfer: [
    'BCA Virtual Account',
    'BNI Virtual Account',
    'Mandiri Virtual Account',
    'BRI Virtual Account',
    'Permata Virtual Account',
  ],
  card: ['Visa', 'Mastercard', 'JCB'],
};

function renderMethodIcon(type: PaymentMethodItem['type']) {
  if (type === 'bank_transfer') return <Landmark className="w-4 h-4" />;
  if (type === 'e-wallet') return <Smartphone className="w-4 h-4" />;
  return <CreditCard className="w-4 h-4" />;
}

function getStatusBadgeProps(status: TransactionItem['status']) {
  if (status === 'settlement') {
    return {
      label: 'Berhasil',
      invoiceBadge: 'LUNAS (SETTLEMENT)',
      className: 'bg-success/10 text-success-text border-success/30',
    };
  }
  if (status === 'pending') {
    return {
      label: 'Menunggu Bayar',
      invoiceBadge: 'MENUNGGU PEMBAYARAN (PENDING)',
      className: 'bg-warning/10 text-warning-text border-warning/30',
    };
  }
  if (status === 'canceled') {
    return {
      label: 'Dibatalkan',
      invoiceBadge: 'DIBATALKAN',
      className: 'bg-muted/60 text-muted-foreground border-border',
    };
  }
  return {
    label: 'Gagal / Kedaluwarsa',
    invoiceBadge: 'GAGAL / KEDALUWARSA',
    className: 'bg-destructive/10 text-destructive-text border-destructive/30',
  };
}

export const billingHistoryUtils = { PROVIDERS_BY_TYPE, renderMethodIcon, getStatusBadgeProps };
