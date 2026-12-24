import { rm } from 'node:fs/promises';

// Cloudflare handles SPA navigation in the Worker.
if (process.env.VITE_PUBLIC_BASE_PATH === '/chat/') {
  await rm(new URL('../dist/_redirects', import.meta.url), { force: true });
}
