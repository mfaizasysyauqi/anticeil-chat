function extractInviteCode(raw?: string | null): string | null {
  const input = String(raw || '').trim();
  if (!input) return null;
  if (/^https?:\/\//i.test(input) || input.startsWith('/')) {
    try {
      const parsed = new URL(input, 'https://anticeil.com');
      const queryInvite = parsed.searchParams.get('invite');
      if (queryInvite) return queryInvite.trim() || null;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const invIdx = parts.findIndex((p) => p.toLowerCase() === 'invite');
      if (invIdx >= 0 && parts[invIdx + 1]) {
        return decodeURIComponent(parts[invIdx + 1]).trim() || null;
      }
      return null;
    } catch {
      return null;
    }
  }
  if (input.includes('invite=')) {
    return input.split('invite=')[1].split('&')[0].trim() || null;
  }
  if (input.includes('/')) {
    return input.split('/').filter(Boolean).pop()?.trim() || null;
  }
  return input;
}

export { extractInviteCode };
