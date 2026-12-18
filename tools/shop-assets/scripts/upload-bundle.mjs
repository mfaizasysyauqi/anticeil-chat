import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = join(root, 'out', 'manifest.json');
const config = JSON.parse(readFileSync(join(root, 'asset-config.json'), 'utf8'));

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const update = args.includes('--update');

const apiUrl = (process.env.ANTICEIL_API_URL || 'http://localhost:3007').replace(/\/+$/, '');
const token = process.env.ANTICEIL_TOKEN || '';
const cookie = process.env.ANTICEIL_COOKIE || '';
const csrf = process.env.ANTICEIL_CSRF || '';

const MIME_BY_EXTENSION = {
  apng: 'image/png',
  png: 'image/png',
  webp: 'image/webp',
  webm: 'video/webm',
  mp4: 'video/mp4',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

function authHeaders() {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  return headers;
}

async function request(path, { method = 'GET', body, formData } = {}) {
  const headers = authHeaders();
  const init = { method, headers };
  if (formData) {
    init.body = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const res = await fetch(`${apiUrl}${path}`, init);
  const text = await res.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!res.ok) {
    const message = parsed && typeof parsed === 'object' ? parsed.message || parsed.error : String(parsed).slice(0, 300);
    throw new Error(`${method} ${path} -> HTTP ${res.status}: ${message}`);
  }
  return parsed;
}

function mimeFor(filePath) {
  const ext = filePath.toLowerCase().split('.').pop();
  return MIME_BY_EXTENSION[ext] || 'application/octet-stream';
}

async function uploadFile(filePath) {
  const form = new FormData();
  const file = new File([readFileSync(filePath)], basename(filePath), { type: mimeFor(filePath) });
  form.append('file', file);
  const res = await request('/api/v1/community/upload', { method: 'POST', formData: form });
  if (!res?.url) throw new Error(`Upload ${filePath} did not return a url: ${JSON.stringify(res)}`);
  return res.url;
}

function fileKind(filePath) {
  const name = basename(filePath).toLowerCase();
  if (name.endsWith('-static.png')) return 'static';
  if (name.endsWith('.apng') || name.endsWith('.png')) return 'primary';
  if (name.endsWith('.webp')) return 'webp';
  if (name.endsWith('.webm') || name.endsWith('.mp4')) return 'video';
  if (name.endsWith('.gif')) return 'primary';
  if (name.endsWith('.svg')) return 'primary';
  return 'unknown';
}

function buildPayload(item, urls) {
  const collection = config.collection || 'Anticeil Originals';
  return {
    id: item.productId || item.slug,
    name: item.name,
    collection,
    category: item.category,
    description: item.description,
    allowDew: true,
    paidOnly: false,
    priceIdr: 0,
    priceDew: item.priceDew,
    priceOrbs: item.priceDew,
    previewIcon: urls.primary,
    animatedUrl: urls.primary,
    gifUrl: urls.primary,
    ...(item.category === 'profile_banner' ? { bannerUrl: urls.primary } : {}),
    webpUrl: urls.webp || '',
    staticFrameSrc: urls.static || '',
    staticImageUrl: urls.static || '',
    videoUrl: urls.video || '',
    badge: 'Baru',
    featured: false,
  };
}

if (!existsSync(manifestPath)) {
  console.error(`Manifest tidak ditemukan di ${manifestPath}. Jalankan dulu: npm run render`);
  process.exit(1);
}

if (!dryRun && !token && !cookie) {
  console.error('Butuh kredensial admin: set ANTICEIL_TOKEN (Bearer) atau ANTICEIL_COOKIE (+ ANTICEIL_CSRF).');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const existingItems = dryRun ? [] : await request('/api/v1/community/shop/items');
const existingIds = new Set((Array.isArray(existingItems) ? existingItems : []).map((item) => item.id));

console.log(`API: ${apiUrl}${dryRun ? ' (dry-run)' : ''}`);
const results = [];

for (const item of manifest.items) {
  const productId = item.productId || item.slug;
  if (existingIds.has(productId) && !update) {
    console.log(`- ${productId}: sudah ada di shop, dilewati (pakai --update untuk menimpa)`);
    continue;
  }

  const urls = {};
  for (const file of item.files) {
    const kind = fileKind(file.path);
    if (kind === 'unknown') {
      console.warn(`  ! ${file.path}: tipe file tidak dikenali, dilewati`);
      continue;
    }
    urls[kind] = dryRun ? `<local:${file.path}>` : await uploadFile(join(root, file.path));
    console.log(`  ${dryRun ? '·' : '↑'} ${kind}: ${urls[kind]}`);
  }

  const payload = buildPayload(item, urls);

  if (dryRun) {
    console.log(`- ${productId} (dry-run payload):`);
    console.log(JSON.stringify(payload, null, 2));
    continue;
  }

  const isUpdate = update && existingIds.has(productId);
  const result = isUpdate
    ? await request(`/api/v1/community/shop/items/${encodeURIComponent(productId)}`, { method: 'PUT', body: payload })
    : await request('/api/v1/community/shop/items', { method: 'POST', body: payload });

  console.log(`- ${productId}: ${isUpdate ? 'diperbarui' : 'dibuat'} ${result?.success === false ? `(gagal: ${result?.message})` : ''}`);
  results.push({ productId, payload, result });
}

if (!dryRun && results.length > 0) {
  const resultPath = join(root, 'out', 'upload-result.json');
  writeFileSync(resultPath, JSON.stringify(results, null, 2));
  console.log(`Hasil upload: ${resultPath}`);
}
