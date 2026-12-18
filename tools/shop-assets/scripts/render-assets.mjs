import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'asset-config.json'), 'utf8'));
const outDir = join(root, 'out');
const framesDir = join(outDir, 'frames');
const mediaDir = join(outDir, 'media');
const isWindows = process.platform === 'win32';
const npx = isWindows ? 'npx.cmd' : 'npx';

function run(command, args, { shell = false } = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell });
  if (result.status !== 0) {
    const reason = result.error?.message ?? `exit ${result.status}`;
    throw new Error(`${command} ${args.join(' ')} failed (${reason})`);
  }
}

function trailingNumber(name) {
  const match = name.match(/(\d+)\.png$/);
  return match ? Number(match[1]) : 0;
}

function fileInfo(path) {
  return { path: relative(root, path).replaceAll('\\', '/'), bytes: statSync(path).size };
}

function productEntry(item) {
  const { compositionId, slug, productId, name, description, category, priceIdr, priceDew, bundleChildren } = item;
  return {
    compositionId,
    slug,
    productId,
    name,
    description,
    category,
    priceIdr,
    priceDew,
    ...(bundleChildren ? { bundleChildren } : {}),
  };
}

function videoFilter(encoding) {
  const filters = [];
  if (encoding?.fps && encoding.fps !== config.fps) filters.push(`fps=${encoding.fps}`);
  if (encoding?.scale && encoding.scale !== 1) filters.push(`scale=iw*${encoding.scale}:ih*${encoding.scale}:flags=lanczos`);
  return filters.length > 0 ? ['-vf', filters.join(',')] : [];
}

function convertSequence({ item, frameOut }) {
  const frames = readdirSync(frameOut)
    .filter((file) => file.endsWith('.png'))
    .sort((a, b) => trailingNumber(a) - trailingNumber(b));
  if (frames.length === 0) throw new Error(`No PNG frames in ${frameOut}`);

  const sequenceDir = join(frameOut, 'sequence');
  mkdirSync(sequenceDir, { recursive: true });
  frames.forEach((file, index) => {
    copyFileSync(join(frameOut, file), join(sequenceDir, `frame-${index}.png`));
  });

  const input = [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(config.fps),
    '-start_number',
    '0',
    '-i',
    join(sequenceDir, 'frame-%d.png'),
  ];

  const apng = join(mediaDir, `${item.slug}.apng`);
  run('ffmpeg', [...input, ...videoFilter(config.encodings?.apng), '-plays', '0', '-f', 'apng', apng]);

  const webp = join(mediaDir, `${item.slug}.webp`);
  run('ffmpeg', [
    ...input,
    ...videoFilter(config.encodings?.webp),
    '-c:v',
    'libwebp',
    '-lossless',
    '0',
    '-q:v',
    String(config.webpQuality),
    '-loop',
    '0',
    '-an',
    webp,
  ]);

  const still = join(mediaDir, `${item.slug}-static.png`);
  copyFileSync(join(frameOut, frames[0]), still);

  const video = join(mediaDir, `${item.slug}.webm`);
  run('ffmpeg', [
    ...input,
    ...videoFilter(config.encodings?.video),
    '-c:v',
    'libvpx-vp9',
    '-pix_fmt',
    'yuva420p',
    '-auto-alt-ref',
    '0',
    '-b:v',
    '0',
    '-crf',
    String(config.videoCrf),
    '-an',
    video,
  ]);

  return [apng, webp, still, video];
}

const requestedSlug = process.argv[2];
const force = process.argv.includes('--force');
const items = requestedSlug && !requestedSlug.startsWith('--') ? config.items.filter((item) => item.slug === requestedSlug) : config.items;
if (items.length === 0) {
  console.error(`No asset matches "${requestedSlug}". Available: ${config.items.map((item) => item.slug).join(', ')}`);
  process.exit(1);
}

mkdirSync(framesDir, { recursive: true });
mkdirSync(mediaDir, { recursive: true });

const summary = [];

for (const item of items) {
  if (item.animated) {
    const frameOut = join(framesDir, item.slug);
    const hasFrames = existsSync(frameOut) && readdirSync(frameOut).some((file) => file.endsWith('.png'));
    if (force || !hasFrames) {
      if (existsSync(frameOut)) rmSync(frameOut, { recursive: true, force: true });
      run(
        npx,
        [
          'remotion',
          'render',
          item.compositionId,
          frameOut,
          '--sequence',
          '--image-format=png',
          '--concurrency',
          String(config.concurrency ?? 4),
        ],
        { shell: isWindows },
      );
    }
    const files = convertSequence({ item, frameOut }).map(fileInfo);
    summary.push({ ...productEntry(item), files });
  } else {
    const still = join(mediaDir, `${item.slug}.png`);
    run(npx, ['remotion', 'still', item.compositionId, still, '--image-format=png'], { shell: isWindows });
    summary.push({ ...productEntry(item), files: [fileInfo(still)] });
  }
}

const manifestPath = join(outDir, 'manifest.json');
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { items: [] };
const bySlug = new Map(previous.items.map((item) => [item.slug, item]));
summary.forEach((item) => bySlug.set(item.slug, item));
const manifest = {
  fps: config.fps,
  items: config.items.map((item) => bySlug.get(item.slug)).filter(Boolean),
};
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

console.table(
  summary.map((item) => ({
    slug: item.slug,
    files: item.files.length,
    totalKb: Math.round(item.files.reduce((total, file) => total + file.bytes, 0) / 1024),
  })),
);
console.log(`Manifest: ${relative(root, manifestPath)}`);
