import type { CreatorProvider } from './integrations.runtime';

export function normalizeCreatorChannel(
  provider: CreatorProvider,
  rawInput: string
): { ok: true; accountName: string; channelUrl: string } | { ok: false; error: string } {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Nama channel atau tautan wajib diisi.' };
  }

  if (provider === 'twitch') {
    let slug = trimmed;
    const twitchUrlMatch = trimmed.match(/twitch\.tv\/([a-zA-Z0-9_]{2,32})/i);
    if (twitchUrlMatch) slug = twitchUrlMatch[1];
    slug = slug.replace(/^@/, '').trim().toLowerCase();
    if (!/^[a-z0-9_]{2,32}$/.test(slug)) {
      return {
        ok: false,
        error: 'Username Twitch harus 2-32 karakter huruf, angka, atau garis bawah (_).',
      };
    }
    return {
      ok: true,
      accountName: slug,
      channelUrl: `https://www.twitch.tv/${slug}`,
    };
  }

  let ytChannelId = '';
  let ytHandle = trimmed;
  const channelIdMatch = trimmed.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{8,})/i);
  const handleUrlMatch = trimmed.match(/youtube\.com\/(?:@|c\/|user\/)([a-zA-Z0-9._-]{2,50})/i);

  if (channelIdMatch) {
    ytChannelId = channelIdMatch[1];
  } else if (handleUrlMatch) {
    ytHandle = handleUrlMatch[1];
  } else if (/^UC[a-zA-Z0-9_-]{8,}$/.test(trimmed)) {
    ytChannelId = trimmed;
  }

  if (ytChannelId) {
    return {
      ok: true,
      accountName: ytChannelId,
      channelUrl: `https://www.youtube.com/channel/${ytChannelId}`,
    };
  }

  const cleanHandle = ytHandle.replace(/^@/, '').trim();
  if (!/^[a-zA-Z0-9._-]{2,50}$/.test(cleanHandle)) {
    return {
      ok: false,
      error: 'Handle YouTube (@nama) atau URL channel tidak valid.',
    };
  }

  return {
    ok: true,
    accountName: `@${cleanHandle}`,
    channelUrl: `https://www.youtube.com/@${cleanHandle}`,
  };
}
