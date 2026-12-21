import type { StudioRun } from '@/shared/api/studio/studio-api';

export const ARTIFACT_EXTENSION_PATTERN =
  /\.(mp4|webm|mov|wav|mp3|m4a|srt|ass|png|webp|apng|json)$/i;

const VIDEO_EXTENSION_PATTERN = /\.(mp4|webm|mov)$/i;

export function artifactEntries(output: unknown): [string, string][] {
  const entries: [string, string][] = [];

  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string') {
      if (ARTIFACT_EXTENSION_PATTERN.test(value)) {
        entries.push([path || 'file', value]);
      }
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }

    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        walk(child, path ? `${path}.${key}` : key);
      }
    }
  };

  walk(output, '');
  return entries;
}

export interface VideoArtifact {
  id: string;
  stepId: string;
  key: string;
  filename: string;
  title: string;
  viralityScore?: number;
  reason?: string;
  rawKey?: string;
  rawFilename?: string;
}

export function videoArtifacts(run: StudioRun): VideoArtifact[] {
  return run.steps.flatMap((step) => {
    const videoEntries = artifactEntries(step.output).filter(([, value]) =>
      VIDEO_EXTENSION_PATTERN.test(value)
    );
    const clips = arrayValue(recordValue(step.output, 'clips'));
    const clipEntries = new Map<number, [string, string][]>();
    const otherEntries: [string, string][] = [];

    videoEntries.forEach(([key, value]) => {
      const match = key.match(/^clips\[(\d+)\]/);
      if (!match) {
        otherEntries.push([key, value]);
        return;
      }
      const index = Number(match[1]);
      clipEntries.set(index, [...(clipEntries.get(index) || []), [key, value]]);
    });

    const clipArtifacts = [...clipEntries.entries()]
      .sort(([a], [b]) => a - b)
      .map(([index, entries]) => clipArtifact(step.step_id, entries, clips[index]));

    const otherArtifacts = otherEntries.map(([key, value]) => ({
      id: `${step.step_id}:${key}`,
      stepId: step.step_id,
      key,
      filename: filenameOf(value),
      title: key,
    }));

    return [...otherArtifacts, ...clipArtifacts];
  });
}

function clipArtifact(
  stepId: string,
  entries: [string, string][],
  clip: unknown
): VideoArtifact {
  const primary =
    entries.find(([key]) => key.endsWith('.clipPath')) ||
    entries.find(([key]) => key.endsWith('.rawClipPath')) ||
    entries[0];
  const raw = entries.find(([key]) => key.endsWith('.rawClipPath'));
  const rawEntry = raw && raw[1] !== primary[1] ? raw : null;
  const score = recordValue(clip, 'viralityScore');
  const reason = recordValue(clip, 'reason');
  const title = recordValue(clip, 'title');

  return {
    id: `${stepId}:${primary[0]}`,
    stepId,
    key: primary[0],
    filename: filenameOf(primary[1]),
    title: typeof title === 'string' && title ? title : primary[0],
    viralityScore: typeof score === 'number' ? score : undefined,
    reason: typeof reason === 'string' && reason ? reason : undefined,
    rawKey: rawEntry ? rawEntry[0] : undefined,
    rawFilename: rawEntry ? filenameOf(rawEntry[1]) : undefined,
  };
}

export function rawVariant(artifact: VideoArtifact): VideoArtifact | null {
  if (!artifact.rawKey) return null;

  return {
    ...artifact,
    id: `${artifact.id}:raw`,
    key: artifact.rawKey,
    filename: artifact.rawFilename || artifact.rawKey,
  };
}

function filenameOf(path: string): string {
  return path.split(/[\\/]/).pop() || path;
}

function recordValue(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object') return undefined;
  return (value as Record<string, unknown>)[key];
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
