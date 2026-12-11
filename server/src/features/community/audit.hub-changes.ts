const HUB_FIELD_LABELS: Record<string, string> = {
  name: 'Nama Colony',
  description: 'Deskripsi',
  iconUrl: 'Ikon Colony',
  color: 'Warna Aksen',
  tags: 'Tag Komunitas',
  customInviteVanity: 'Tautan Undangan Khusus',
  isPublic: 'Visibilitas Publik',
  visibility: 'Visibilitas',
  verificationLevel: 'Tingkat Verifikasi',
  defaultNotificationLevel: 'Notifikasi Bawaan',
  afkTimeout: 'Batas Waktu AFK',
  afkChannelId: 'Channel AFK',
  systemChannelId: 'Channel Sistem',
  rulesChannelId: 'Channel Peraturan',
};

export function buildHubUpdateChanges(oldHub: any, patch: any): {
  changes: Array<{ field: string; label: string; oldValue: any; newValue: any }>;
  summaryFields: string[];
} {
  const changes: Array<{ field: string; label: string; oldValue: any; newValue: any }> = [];
  const base = oldHub || {};
  const next = patch || {};

  for (const key of Object.keys(HUB_FIELD_LABELS)) {
    if (next[key] === undefined) continue;
    const prevVal = base[key] ?? null;
    const nextVal = next[key] ?? null;
    if (JSON.stringify(prevVal) === JSON.stringify(nextVal)) continue;
    changes.push({
      field: key,
      label: HUB_FIELD_LABELS[key],
      oldValue: prevVal,
      newValue: nextVal,
    });
  }

  for (const extraKey of [
    'onboarding',
    'safetySettings',
    'serverTag',
    'accessSettings',
    'installedApps',
    'engagementSettings',
    'communitySettings',
  ]) {
    if (next[extraKey] !== undefined) {
      changes.push({
        field: extraKey,
        label: extraKey,
        oldValue: null,
        newValue: next[extraKey],
      });
    }
  }

  return {
    changes,
    summaryFields: changes.map((c) => c.label),
  };
}
