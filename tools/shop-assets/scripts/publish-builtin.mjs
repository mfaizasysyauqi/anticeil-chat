import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = join(root, 'out', 'manifest.json');
const publishDir = resolve(root, '../../public/shop/blender');

if (!existsSync(manifestPath)) {
  console.error('Manifest belum ada. Jalankan dulu: npm run render');
  process.exit(1);
}

function slotFor(name) {
  if (name.endsWith('.apng')) return 'apng';
  if (name.endsWith('.webp')) return 'webp';
  if (name.endsWith('.png')) return 'png';
  return null;
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
mkdirSync(publishDir, { recursive: true });

const copied = [];

for (const item of manifest.items) {
  const productId = item.productId || item.slug;
  for (const file of item.files) {
    const name = file.path.split('/').pop().toLowerCase();
    const slot = slotFor(name);
    if (!slot) continue;
    const target = join(publishDir, `${productId}.${slot}`);
    copyFileSync(join(root, file.path), target);
    copied.push(target);
  }
}

console.log(`Copied ${copied.length} files to ${publishDir}`);
copied.forEach((path) => console.log(`- ${path}`));
