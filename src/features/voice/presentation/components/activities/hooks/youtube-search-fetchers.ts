import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';

export async function resolveDirectVideo(urlOrId: string, signal?: AbortSignal): Promise<YouTubeVideoItem | null> {
  const match = urlOrId.match(
    /(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  );
  const videoId = match
    ? match[1]
    : urlOrId.trim().length === 11 && !urlOrId.includes(' ')
      ? urlOrId.trim()
      : null;

  if (!videoId) return null;

  try {
    const res = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`, { signal });
    if (res.ok) {
      const data = await res.json();
      return {
        id: videoId,
        title: data.title || `YouTube Video (${videoId})`,
        channel: data.author_name || 'YouTube',
        thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: '',
        views: '',
        uploadedAt: 'Direct Video',
      };
    }
  } catch {}

  return {
    id: videoId,
    title: `YouTube Video (${videoId})`,
    channel: 'YouTube',
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    duration: '',
    views: '',
    uploadedAt: 'Direct Video',
  };
}

export async function searchPipedVideos(query: string, signal?: AbortSignal): Promise<YouTubeVideoItem[]> {
  try {
    const res = await fetch(
      `https://api.piped.private.coffee/search?q=${encodeURIComponent(query)}&filter=videos`,
      { signal },
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data?.items)) return [];

    return data.items
      .filter((it: any) => (it.type === 'stream' || it.url) && it.title)
      .map((it: any) => {
        const vId = it.url ? it.url.replace('/watch?v=', '') : it.id || '';
        const durationSec = typeof it.duration === 'number' ? it.duration : 0;
        const m = Math.floor(durationSec / 60);
        const s = durationSec % 60;
        const durationStr = durationSec > 0 ? `${m}:${s < 10 ? '0' : ''}${s}` : it.duration || '';

        let viewsStr = '';
        if (typeof it.views === 'number' && it.views > 0) {
          if (it.views >= 1e9) viewsStr = `${(it.views / 1e9).toFixed(1)}B views`;
          else if (it.views >= 1e6) viewsStr = `${(it.views / 1e6).toFixed(1)}M views`;
          else if (it.views >= 1e3) viewsStr = `${(it.views / 1e3).toFixed(1)}K views`;
          else viewsStr = `${it.views} views`;
        } else if (it.views) {
          viewsStr = String(it.views);
        }

        return {
          id: vId,
          title: it.title,
          channel: it.uploaderName || 'YouTube Creator',
          thumbnail: it.thumbnail || `https://i.ytimg.com/vi/${vId}/hqdefault.jpg`,
          duration: durationStr,
          views: viewsStr,
          uploadedAt: it.uploadedDate || 'YouTube',
        };
      })
      .filter((it: any) => it.id && it.id.length === 11);
  } catch {
    return [];
  }
}
