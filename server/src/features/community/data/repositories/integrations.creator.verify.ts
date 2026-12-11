import { assertSafeExternalHttpUrl } from '../../../../core/infrastructure/db';
import type { CreatorProvider } from './integrations.runtime';

export async function verifyCreatorChannelPublic(
  provider: CreatorProvider,
  normalized: { accountName: string; channelUrl: string },
  options: { fetchEmotes?: boolean; skipLookup?: boolean } = {}
): Promise<{
  verifiedOnline: boolean;
  displayTitle?: string;
  avatarUrl?: string | null;
  emotes: Array<{ name: string; url: string }>;
}> {
  if (options.skipLookup) {
    return { verifiedOnline: false, emotes: [] };
  }

  const emotes: Array<{ name: string; url: string }> = [];
  if (provider === 'twitch') {
    const slug = normalized.accountName.toLowerCase();
    let displayTitle: string | undefined;
    let avatarUrl: string | null = null;
    let verifiedOnline = false;

    try {
      const res = await fetch(`https://api.ivr.fi/v2/twitch/user?login=${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const data: any = await res.json();
        const userObj = Array.isArray(data) ? data[0] : data;
        if (userObj && (userObj.displayName || userObj.login)) {
          verifiedOnline = true;
          displayTitle = userObj.displayName || userObj.login;
          avatarUrl = userObj.logo || null;
        }
      }
    } catch {}

    if (options.fetchEmotes) {
      try {
        const emoteRes = await fetch(
          `https://api.ivr.fi/v2/twitch/emotes/${encodeURIComponent(slug)}`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (emoteRes.ok) {
          const eData: any = await emoteRes.json();
          const pools = [
            ...(Array.isArray(eData?.subscriberEmotes) ? eData.subscriberEmotes : []),
            ...(Array.isArray(eData?.followerEmotes) ? eData.followerEmotes : []),
            ...(Array.isArray(eData?.bitEmotes) ? eData.bitEmotes : []),
          ];
          for (const item of pools) {
            const code = String(item?.code || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
            const url = item?.id ? `https://static-cdn.jtvnw.net/emoticons/v2/${item.id}/default/dark/2.0` : '';
            if (code && url && !emotes.some((e) => e.name.toLowerCase() === code.toLowerCase())) {
              emotes.push({ name: code, url });
            }
            if (emotes.length >= 25) break;
          }
        }
      } catch {}
    }

    return { verifiedOnline, displayTitle, avatarUrl, emotes };
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(normalized.channelUrl)}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data: any = await res.json();
      return {
        verifiedOnline: true,
        displayTitle: data?.author_name || data?.title || normalized.accountName,
        avatarUrl: data?.thumbnail_url || null,
        emotes: [],
      };
    }
  } catch {}

  try {
    const safeChannelUrl = await assertSafeExternalHttpUrl(normalized.channelUrl).catch(() => null);
    if (!safeChannelUrl) return { verifiedOnline: false, emotes: [] };
    const htmlRes = await fetch(safeChannelUrl, {
      headers: { 'User-Agent': 'Anticeil-Colony/1.0' },
      signal: AbortSignal.timeout(2500),
    });
    if (htmlRes.ok) {
      const html = (await htmlRes.text()).slice(0, 120000);
      const titleMatch = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i);
      const imageMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
      if (titleMatch?.[1]) {
        return {
          verifiedOnline: true,
          displayTitle: titleMatch[1],
          avatarUrl: imageMatch?.[1] || null,
          emotes: [],
        };
      }
    }
  } catch {}

  return { verifiedOnline: false, emotes: [] };
}
