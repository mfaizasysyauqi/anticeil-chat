const FLOW_API_BASE = (
  (import.meta.env.VITE_ANTICEIL_FLOW_API_URL as string | undefined) || 'https://flow.anticeil.com/api'
).replace(/\/+$/, '');

export interface FlowBillingInfo {
  planId: string;
  interval?: string;
}

export const flowBillingApi = {
  async getBillingInfo(): Promise<FlowBillingInfo | null> {
    try {
      const res = await fetch(`${FLOW_API_BASE}/v1/platform-billing/info`, {
        headers: { accept: 'application/json' },
      });

      if (!res.ok) return null;
      return normalizeBillingInfo(await res.json());
    } catch {
      return null;
    }
  },
};

function normalizeBillingInfo(data: unknown): FlowBillingInfo | null {
  if (!isRecord(data)) return null;

  const plan = data.plan;
  const planId =
    typeof plan === 'string'
      ? plan
      : isRecord(plan) && typeof plan.plan === 'string'
        ? plan.plan
        : null;

  if (!planId) return null;

  return {
    planId: planId.toLowerCase(),
    interval: typeof data.planInterval === 'string' ? data.planInterval : undefined,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
