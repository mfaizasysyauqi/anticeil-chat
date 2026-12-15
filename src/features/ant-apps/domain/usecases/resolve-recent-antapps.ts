const APP_ID_ALIASES: Record<string, string> = {
  'anticeil-platform': 'anticeil-flow',
  platform: 'anticeil-flow',
  flow: 'anticeil-flow',
};

interface ResolveRecentAppsParams<T> {
  recentAppIds: string[];
  apps: T[];
  limit: number;
}

function resolveAppId(rawId: string): string {
  return APP_ID_ALIASES[rawId] || rawId;
}

export function resolveRecentAntApps<T extends { id: string }>({
  recentAppIds,
  apps,
  limit,
}: ResolveRecentAppsParams<T>): T[] {
  const resolved: T[] = [];
  for (const rawId of recentAppIds.slice(0, limit)) {
    const id = resolveAppId(rawId);
    const found = apps.find((app) => app.id === id);
    if (found && !resolved.some((item) => item.id === found.id)) {
      resolved.push(found);
    }
  }
  return resolved.slice(0, limit);
}

export type { ResolveRecentAppsParams };
