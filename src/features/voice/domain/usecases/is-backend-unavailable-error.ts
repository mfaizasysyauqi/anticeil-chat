import { BackendOfflineError } from '../entities/atlas-voice';

export function isBackendUnavailableError(err: unknown): boolean {
  if (err instanceof BackendOfflineError) return true;
  const msg = String((err as any)?.message || '').toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('not found') ||
    msg.includes('404')
  );
}
