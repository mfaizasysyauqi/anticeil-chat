import type { AiMessageAttachment } from '@/shared/contracts/atlas-agent/index';

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
const MAX_DIMENSION = 1600;
const MAX_IMAGES_PER_MESSAGE = 4;

async function fromFile(file: File): Promise<AiMessageAttachment | null> {
  if (!isImageFile(file) || file.size > MAX_SOURCE_BYTES) return null;

  const dataUrl = await compressImage(file);
  if (!dataUrl) return null;

  return {
    type: 'image',
    name: file.name,
    mimeType: dataUrl.slice(5, dataUrl.indexOf(';')),
    dataUrl,
  };
}

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

function toOpenAiPart(attachment: AiMessageAttachment) {
  return { type: 'image_url', image_url: { url: attachment.dataUrl } };
}

function toAnthropicBlock(attachment: AiMessageAttachment) {
  const parsed = parseDataUrl(attachment.dataUrl);
  if (!parsed) return null;
  return {
    type: 'image',
    source: { type: 'base64', media_type: parsed.mediaType, data: parsed.data },
  };
}

function parseDataUrl(dataUrl: string): { mediaType: string; data: string } | null {
  const match = /^data:([^;,]+);base64,(.+)$/s.exec(dataUrl);
  if (!match) return null;
  return { mediaType: match[1], data: match[2] };
}

async function compressImage(file: File): Promise<string | null> {
  const fallback = () => (file.size <= MAX_OUTPUT_BYTES ? readAsDataUrl(file) : null);

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close();
      return fallback();
    }

    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const preferredType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const preferred = await canvasToBlob(canvas, preferredType, 0.85);
    if (preferred && preferred.size <= MAX_OUTPUT_BYTES) return blobToDataUrl(preferred);

    const compressed = await canvasToBlob(canvas, 'image/jpeg', 0.7);
    if (compressed && compressed.size <= MAX_OUTPUT_BYTES) return blobToDataUrl(compressed);

    return null;
  } catch {
    return fallback();
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function readAsDataUrl(file: File): Promise<string | null> {
  return blobToDataUrl(file);
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export const imageAttachments = {
  maxPerMessage: MAX_IMAGES_PER_MESSAGE,
  fromFile,
  isImageFile,
  toOpenAiPart,
  toAnthropicBlock,
  parseDataUrl,
};
