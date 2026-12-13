import { degrees, PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { translate } from '@/core/i18n';

function parsePageRange(range: string, pageCount: number): number[] {
  const trimmed = range.trim();
  if (!trimmed) return Array.from({ length: pageCount }, (_, index) => index);
  const indices = new Set<number>();
  for (const part of trimmed.split(',')) {
    const section = part.trim();
    if (!section) continue;
    const [rawStart, rawEnd] = section.split('-');
    const start = Number.parseInt(rawStart, 10);
    const end = rawEnd === undefined ? start : Number.parseInt(rawEnd, 10);
    if (Number.isNaN(start) || Number.isNaN(end)) continue;
    const from = Math.max(1, Math.min(start, end));
    const to = Math.min(pageCount, Math.max(start, end));
    for (let page = from; page <= to; page += 1) {
      indices.add(page - 1);
    }
  }
  return [...indices].sort((a, b) => a - b);
}

async function loadPdf(file: File): Promise<PDFDocument> {
  const bytes = await file.arrayBuffer();
  return PDFDocument.load(bytes);
}

function toBlobPart(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

async function toPdfBlob(document: PDFDocument): Promise<Blob> {
  const bytes = await document.save();
  return new Blob([toBlobPart(bytes)], { type: 'application/pdf' });
}

export async function mergePdfs({ files }: { files: File[] }): Promise<Blob> {
  const merged = await PDFDocument.create();
  for (const file of files) {
    const source = await loadPdf(file);
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }
  return toPdfBlob(merged);
}

export async function extractPages({ file, range }: { file: File; range: string }): Promise<Blob> {
  const source = await loadPdf(file);
  const indices = parsePageRange(range, source.getPageCount());
  if (indices.length === 0) throw new Error(translate('Rentang halaman tidak valid.'));
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, indices);
  pages.forEach((page) => output.addPage(page));
  return toPdfBlob(output);
}

export async function removePages({ file, range }: { file: File; range: string }): Promise<Blob> {
  const source = await loadPdf(file);
  const removed = new Set(parsePageRange(range, source.getPageCount()));
  const keep = source.getPageIndices().filter((index) => !removed.has(index));
  if (keep.length === 0) throw new Error(translate('Tidak boleh menghapus semua halaman.'));
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, keep);
  pages.forEach((page) => output.addPage(page));
  return toPdfBlob(output);
}

export async function rotatePdf({
  file,
  rotation,
  range,
}: {
  file: File;
  rotation: number;
  range: string;
}): Promise<Blob> {
  const source = await loadPdf(file);
  const indices = parsePageRange(range, source.getPageCount());
  for (const index of indices) {
    const page = source.getPage(index);
    page.setRotation(degrees((page.getRotation().angle + rotation) % 360));
  }
  return toPdfBlob(source);
}

export async function splitPdf({ file }: { file: File }): Promise<Blob> {
  const source = await loadPdf(file);
  const zip = new JSZip();
  const baseName = file.name.replace(/\.pdf$/i, '') || 'dokumen';
  for (const index of source.getPageIndices()) {
    const single = await PDFDocument.create();
    const [page] = await single.copyPages(source, [index]);
    single.addPage(page);
    const bytes = await single.save();
    zip.file(`${baseName}-hal-${index + 1}.pdf`, bytes);
  }
  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  return new Blob([toBlobPart(zipBytes)], { type: 'application/zip' });
}

export async function imagesToPdf({ files }: { files: File[] }): Promise<Blob> {
  const output = await PDFDocument.create();
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    const isPng = file.type === 'image/png';
    const image = isPng ? await output.embedPng(bytes) : await output.embedJpg(bytes);
    const page = output.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }
  return toPdfBlob(output);
}
