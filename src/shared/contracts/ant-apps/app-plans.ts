export type AntAppPlanTier = 'free' | 'plus' | 'team' | 'enterprise';

export type AntAppPlanCell = string | boolean;

export const ANT_APP_PLAN_TIERS: readonly AntAppPlanTier[] = [
  'free',
  'plus',
  'team',
  'enterprise',
];

export function isAntAppPlanTier(value: string): value is AntAppPlanTier {
  return (ANT_APP_PLAN_TIERS as readonly string[]).includes(value);
}

export interface AntAppPlan {
  appId: string;
  planId: AntAppPlanTier;
  name: string;
  priceIdr: number;
  yearlyPriceIdr?: number;
  popular?: boolean;
  supportLabel?: string;
}

export interface AntAppPlanFeatureRow {
  id: string;
  label: string;
  values: Record<AntAppPlanTier, AntAppPlanCell>;
}

export interface AntAppPlanCatalog {
  appId: string;
  plans: readonly AntAppPlan[];
  features: readonly AntAppPlanFeatureRow[];
}

const FLOW_PLANS: readonly AntAppPlan[] = [
  { appId: 'anticeil-flow', planId: 'free', name: 'Gratis', priceIdr: 0 },
  { appId: 'anticeil-flow', planId: 'plus', name: 'Plus', priceIdr: 299_000, yearlyPriceIdr: 2_990_000 },
  {
    appId: 'anticeil-flow',
    planId: 'team',
    name: 'Tim',
    priceIdr: 2_990_000,
    yearlyPriceIdr: 29_900_000,
    popular: true,
  },
  {
    appId: 'anticeil-flow',
    planId: 'enterprise',
    name: 'Enterprise',
    priceIdr: 9_990_000,
    yearlyPriceIdr: 99_900_000,
    supportLabel: 'VIP Khusus 24/7 + SLA',
  },
];

const FLOW_FEATURES: readonly AntAppPlanFeatureRow[] = [
  {
    id: 'ai-credits',
    label: 'AI Credits',
    values: { free: '1.000/bln', plus: '10.000/bln', team: '50.000/bln', enterprise: 'Mulai 1 Jt' },
  },
  {
    id: 'automation-tasks',
    label: 'Automation Tasks',
    values: { free: '1.000/bln', plus: '10.000/bln', team: '50.000/bln', enterprise: 'Khusus' },
  },
  {
    id: 'team-members',
    label: 'Team Members',
    values: { free: '1 kursi', plus: '5 kursi', team: '25 kursi', enterprise: 'Tak terbatas' },
  },
  {
    id: 'automation-flows',
    label: 'Automation Flows',
    values: { free: '5 alur', plus: '100 alur', team: 'Tak terbatas', enterprise: 'Tak terbatas' },
  },
  {
    id: 'webhooks',
    label: 'Webhooks & Triggers',
    values: { free: true, plus: true, team: true, enterprise: true },
  },
  {
    id: 'ai-agents',
    label: 'AI Agents Builder',
    values: { free: true, plus: true, team: true, enterprise: true },
  },
  {
    id: 'mcp',
    label: 'MCP Tools & Integration',
    values: { free: true, plus: true, team: true, enterprise: true },
  },
  {
    id: 'analytics',
    label: 'Impact Analytics',
    values: { free: true, plus: true, team: true, enterprise: true },
  },
  {
    id: 'byok',
    label: 'BYOK (Bring Your Own Key)',
    values: { free: false, plus: true, team: true, enterprise: true },
  },
  {
    id: 'team-projects',
    label: 'Proyek Tim',
    values: { free: false, plus: '1 proyek', team: 'Tak terbatas', enterprise: 'Tak terbatas' },
  },
  {
    id: 'live-cursors',
    label: 'Real-time Live Cursors & Presence',
    values: { free: false, plus: true, team: true, enterprise: true },
  },
  {
    id: 'branding',
    label: 'Custom Appearance & Branding',
    values: { free: false, plus: true, team: true, enterprise: true },
  },
  {
    id: 'audit-logs',
    label: 'Anticeil Audit Logs',
    values: { free: false, plus: true, team: true, enterprise: true },
  },
  {
    id: 'api-keys',
    label: 'API Keys & Developers',
    values: { free: false, plus: true, team: true, enterprise: true },
  },
  {
    id: 'global-connections',
    label: 'Koneksi Global',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'sso',
    label: 'SSO (SAML / OIDC)',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'rbac',
    label: 'Custom Roles & RBAC',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'staging',
    label: 'Staging Environments',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'white-label',
    label: 'White-label Embedding',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'piece-management',
    label: 'Piece & Template Management',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'secret-managers',
    label: 'Secret Managers (Vault / AWS / 1Password)',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'priority-queue',
    label: 'Priority Queue Execution',
    values: { free: false, plus: false, team: true, enterprise: true },
  },
  {
    id: 'scim',
    label: 'SCIM Provisioning',
    values: { free: false, plus: false, team: false, enterprise: true },
  },
  {
    id: 'event-streaming',
    label: 'Event Streaming & Custom Domains',
    values: { free: false, plus: false, team: false, enterprise: true },
  },
  {
    id: 'worker-groups',
    label: 'Dedicated Worker Groups',
    values: { free: false, plus: false, team: false, enterprise: true },
  },
  {
    id: 'invoicing',
    label: 'Custom Invoicing & Corporate PO',
    values: { free: false, plus: false, team: false, enterprise: true },
  },
  {
    id: 'support',
    label: 'Support & SLA',
    values: {
      free: 'Komunitas',
      plus: 'Email Prioritas',
      team: 'Dukungan Prioritas',
      enterprise: 'VIP Khusus 24/7 + SLA',
    },
  },
];

export const ANT_APP_PLAN_CATALOGS: readonly AntAppPlanCatalog[] = [
  { appId: 'anticeil-flow', plans: FLOW_PLANS, features: FLOW_FEATURES },
];

export function catalogForApp(appId: string): AntAppPlanCatalog | undefined {
  return ANT_APP_PLAN_CATALOGS.find((catalog) => catalog.appId === appId);
}

export function plansForApp(appId: string): readonly AntAppPlan[] {
  return catalogForApp(appId)?.plans ?? [];
}
