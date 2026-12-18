const PRESENCE_COLORS: Record<string, string> = {
  online: 'var(--color-status-online)',
  idle: 'var(--color-status-idle)',
  dnd: 'var(--color-status-dnd)',
  offline: 'var(--color-status-offline)',
};

export function presenceColor(status?: string): string {
  return PRESENCE_COLORS[status || 'online'] || PRESENCE_COLORS.online;
}
