declare const HTMLRewriter: any;

interface AppMeta {
  title: string;
  description: string;
  image?: string;
}

const BUILTIN_APPS: Record<string, AppMeta> = {
  'anticeil-flow': {
    title: 'Anticeil Flow — Visual Workflow & AI Automation',
    description: 'Sistem otomasi alur kerja visual (n8n-style) & integrasi cerdas Anticeil.',
    image: '/images/apps/anticeil-flow-banner.png',
  },
  'watch-together': {
    title: 'Watch Together — Anticeil Chat',
    description: 'Tonton video YouTube bersama secara sinkron di dalam saluran suara Anticeil.',
    image: '/images/apps/watch-together-banner.png',
  },
  tradingview: {
    title: 'TradingView Charts — Anticeil Chat',
    description: 'Grafik pasar finansial & kripto realtime langsung di Anticeil Chat.',
    image: '/images/apps/tradingview-banner.png',
  },
  chess: {
    title: 'Anticeil Chess — Anticeil Chat',
    description: 'Main catur multiplayer bersama lawan Bot atau teman di Anticeil Chat.',
    image: '/images/apps/anticeil-chess-banner.png',
  },
  whiteboard: {
    title: 'Jamspace Whiteboard — Anticeil Chat',
    description: 'Papan tulis kolaboratif realtime untuk brainstorming dan menggambar bersama.',
    image: '/images/apps/jamspace-whiteboard-banner.png',
  },
  screenshare: {
    title: 'Share Screen — Anticeil Chat',
    description: 'Berbagi layar komputer & presentasi beresolusi tinggi secara langsung.',
    image: '/images/apps/share-screen-banner.png',
  },
  'atlas-interview': {
    title: 'Atlas Interview — Anticeil Chat',
    description: 'Asisten wawancara real-time & saran jawaban berbasis CV.',
    image: '/images/apps/atlas-interview-banner.png',
  },
  'atlas-live-dub': {
    title: 'Atlas Live Dub — Anticeil Chat',
    description: 'Terjemahan suara real-time & auto-dub ke berbagai bahasa.',
    image: '/images/apps/atlas-live-dub-banner.png',
  },
};

function resolveRasterOgImage(rawUrl: string | undefined, origin: string): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  const lower = trimmed.split('?')[0].toLowerCase();
  if (lower.startsWith('data:')) return undefined;
  const normalized = lower.endsWith('-banner.svg')
    ? trimmed.replace(/-banner\.svg(\?.*)?$/i, '-banner.png$1')
    : trimmed;
  if (normalized.split('?')[0].toLowerCase().endsWith('.svg')) return undefined;
  if (/^https?:\/\//i.test(normalized)) return normalized;
  return `${origin}${normalized.startsWith('/') ? '' : '/'}${normalized}`;
}

export const onRequest = async (context: any) => {
  const url = new URL(context.request.url);
  const appId = url.searchParams.get('app') || url.searchParams.get('activity');

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!appId || !contentType.includes('text/html')) {
    return response;
  }

  const builtin = BUILTIN_APPS[appId];
  let meta: AppMeta | null = builtin
    ? { ...builtin, image: resolveRasterOgImage(builtin.image, url.origin) }
    : null;

  try {
    const apiBase = url.hostname.startsWith('dev-')
      ? 'https://dev-app.anticeil.com/api'
      : 'https://api.anticeil.com';
    const apiRes = await fetch(
      `${apiBase}/v1/community/activities/catalog/${encodeURIComponent(appId)}`,
      { headers: { Accept: 'application/json' } },
    );
    if (apiRes.ok) {
      const data: any = await apiRes.json();
      if (data && data.title) {
        const absImage =
          resolveRasterOgImage(data.ogImage || data.bannerImage || data.logoUrl, url.origin) ||
          meta?.image;
        meta = {
          title: String(data.title).includes('—') ? data.title : `${data.title} — Anticeil Chat`,
          description: data.tagline || data.description || meta?.description || 'Jalankan aplikasi ini langsung di Anticeil Chat.',
          image: absImage,
        };
      }
    }
  } catch {
    // Keep built-in fallback
  }

  if (!meta) {
    return response;
  }

  const finalImage = resolveRasterOgImage(meta.image, url.origin) || `${url.origin}/og-image.png?v=20261202`;

  return new HTMLRewriter()
    .on('title', {
      element(el: any) {
        el.setInnerContent(meta!.title);
      },
    })
    .on('meta[property="og:title"], meta[name="twitter:title"], meta[property="og:image:alt"]', {
      element(el: any) {
        el.setAttribute('content', meta!.title);
      },
    })
    .on('meta[property="og:description"], meta[name="twitter:description"], meta[name="description"]', {
      element(el: any) {
        el.setAttribute('content', meta!.description);
      },
    })
    .on('meta[property="og:image"], meta[name="twitter:image"]', {
      element(el: any) {
        el.setAttribute('content', finalImage);
      },
    })
    .on('meta[property="og:url"]', {
      element(el: any) {
        el.setAttribute('content', url.toString());
      },
    })
    .transform(response);
};
