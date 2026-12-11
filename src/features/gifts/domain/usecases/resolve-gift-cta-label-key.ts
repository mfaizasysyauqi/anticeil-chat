export function resolveGiftCtaLabelKey(planId: string): string {
  if (planId === 'royal_enterprise') return 'Kirim Hadiah Royal Enterprise';
  if (planId === 'nectar_boost') return 'Kirim Hadiah Nectar';
  return 'Kirim Hadiah Pollen';
}
