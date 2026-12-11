import type { AiSession } from '@/features/atlas-agent/domain/entities/index';

export function collectRecentFiles({
  attachedFiles,
  sessions,
}: {
  attachedFiles: Array<{ name: string; size?: number }>;
  sessions: AiSession[];
}): Array<{ name: string; size?: number }> {
  const seen = new Set<string>();
  const list: { name: string; size?: number }[] = [];
  for (const f of attachedFiles) {
    if (!seen.has(f.name)) {
      seen.add(f.name);
      list.push({ name: f.name, size: f.size });
    }
  }
  for (const s of sessions) {
    for (const m of s.messages || []) {
      const matches = m.content?.match(/\[Lampiran:\s*([^\]]+)\]/g) || [];
      for (const tag of matches) {
        const name = tag.replace(/^\[Lampiran:\s*/, '').replace(/\]$/, '').trim();
        if (name && !seen.has(name)) {
          seen.add(name);
          list.push({ name });
        }
      }
    }
  }
  return list;
}
