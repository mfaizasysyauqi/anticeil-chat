interface AppMeta {
  title: string;
  description: string;
  image?: string;
}

const BUILTIN_APPS: Record<string, AppMeta> = {
  'anticeil-flow': {
    title: 'Anticeil Flow — Visual Workflow & AI Automation',
    description: 'Sistem otomasi alur kerja visual (n8n-style) & integrasi cerdas Anticeil.',
    image: 'https://app.anticeil.com/og-image.png',
  },
  'watch-together': {
    title: 'Watch Together — Anticeil Chat',
    description: 'Tonton video YouTube bersama secara sinkron di dalam saluran suara Anticeil.',
  },
  tradingview: {
    title: 'TradingView Charts — Anticeil Chat',
    description: 'Grafik pasar finansial & kripto realtime langsung di Anticeil Chat.',
  },
  chess: {
    title: 'Anticeil Chess — Anticeil Chat',
    description: 'Main catur multiplayer bersama lawan Bot atau teman di Anticeil Chat.',
  },
  whiteboard: {
    title: 'Jamspace Whiteboard — Anticeil Chat',
    description: 'Papan tulis kolaboratif realtime untuk brainstorming dan menggambar bersama.',
  },
  screenshare: {
    title: 'Share Screen — Anticeil Chat',
    description: 'Berbagi layar komputer & presentasi beresolusi tinggi secara langsung.',
  },
  'atlas-interview': {
    title: 'Atlas Interview — Anticeil Chat',
    description: 'Asisten wawancara real-time & saran jawaban berbasis CV.',
  },
  'atlas-live-dub': {
    title: 'Atlas Live Dub — Anticeil Chat',
    description: 'Terjemahan suara real-time & auto-dub ke berbagai bahasa.',
  },
};

function isRasterImage(url?: string): boolean {
  if (!url) return false;
  const clean = url.split('?')[0].toLowerCase();
  return !clean.endsWith('.svg');
}

export const onRequest = async (context: any) => {
  const url = new URL(context.request.url);
  const appId = url.searchParams.get('app') || url.searchParams.get('activity');

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!appId || !contentType.includes('text/html')) {
    return response;
  }

  let meta: AppMeta | null = BUILTIN_APPS[appId] || null;

  try {
    const apiRes = await fetch(
      `https://api.anticeil.com/v1/community/activities/catalog/${encodeURIComponent(appId)}`,
      { headers: { Accept: 'application/json' } },
    );
    if (apiRes.ok) {
      const data: any = await apiRes.json();
      if (data && data.title) {
        const rawImage = data.bannerImage || data.logoUrl;
        const absImage =
          rawImage && isRasterImage(rawImage)
            ? rawImage.startsWith('http')
              ? rawImage
              : `${url.origin}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`
            : meta?.image;
        meta = {
          title: `${data.title} — Anticeil Chat`,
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

  const finalImage = meta.image && isRasterImage(meta.image)
    ? meta.image
    : `${url.origin}/og-image.png`;

  return new HTMLRewriter()
    .on('title', {
      element(el: any) {
        el.setInnerContent(meta!.title);
      },
    })
    .on('meta[property="og:title"], meta[name="twitter:title"]', {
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
