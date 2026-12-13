export interface AntAppPlan {
  appId: string;
  planId: string;
  name: string;
  priceIdr: number;
  cycle: 'month' | 'year';
  perks: string[];
}

/**
 * Katalog paket berbayar AntApps. Sengaja kosong sampai pemilik app
 * mempublikasikan plan-nya lewat kontrak ini; UI membaca katalog ini, bukan
 * menulis plan khusus satu app.
 */
export const ANT_APP_PLANS: readonly AntAppPlan[] = [];

export function plansForApp(appId: string): AntAppPlan[] {
  return ANT_APP_PLANS.filter((plan) => plan.appId === appId);
}
