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
}

export function videoArtifacts(run: StudioRun): VideoArtifact[] {
  return run.steps.flatMap((step) =>
    artifactEntries(step.output)
      .filter(([, value]) => VIDEO_EXTENSION_PATTERN.test(value))
      .map(([key, value]) => ({
        id: `${step.step_id}:${key}`,
        stepId: step.step_id,
        key,
        filename: value.split(/[\\/]/).pop() || key,
        title: clipTitle(step.output, key) || key,
      }))
  );
}

function clipTitle(output: unknown, key: string): string | null {
  if (!output || typeof output !== 'object') return null;

  const match = key.match(/^clips\[(\d+)\]/);
  if (!match) return null;

  const clips = (output as Record<string, unknown>).clips;
  if (!Array.isArray(clips)) return null;

  const clip = clips[Number(match[1])];
  if (!clip || typeof clip !== 'object') return null;

  const title = (clip as Record<string, unknown>).title;
  return typeof title === 'string' ? title : null;
}
