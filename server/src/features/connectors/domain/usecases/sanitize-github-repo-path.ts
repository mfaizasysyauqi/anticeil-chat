export function sanitizeGitHubRepoPath(rawPath?: string): string {
  const clean = String(rawPath || '').trim().replace(/^\/+/, '');
  if (!clean) return '';
  const segments = clean.split('/').filter(Boolean);
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || seg.includes('\\') || seg.includes('\0')) {
      throw Object.assign(new Error('Parameter path tidak valid.'), { statusCode: 400 });
    }
  }
  return segments.map((seg) => encodeURIComponent(seg)).join('/');
}
