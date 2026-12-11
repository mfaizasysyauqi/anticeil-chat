import zlib from 'zlib';
import { env } from '../../../../core/config/env';
import { kvGet, kvSet } from '../../../../core/infrastructure/db';

export interface ParsedCvSummary {
  headline: string;
  skills: string[];
  roles: string[];
  projects: string[];
  metrics: string[];
  summaryText: string;
  rawExcerpt: string;
  fileName?: string;
  updatedAt: string;
}

function cleanExtractedText(input: string): string {
  let stripped = '';
  const src = String(input || '').replace(/\r\n/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const code = src.charCodeAt(i);
    if (code === 10 || code === 9 || code >= 32) {
      stripped += src[i];
    } else {
      stripped += ' ';
    }
  }
  return stripped
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractTextFromDocxBuffer(buf: Buffer): string {
  // Scan PKZIP local file headers (PK\x03\x04) for word/document.xml using built-in zlib
  let offset = 0;
  const sig = 0x04034b50;
  while (offset + 30 < buf.length) {
    if (buf.readUInt32LE(offset) !== sig) {
      const nextSig = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), offset + 1);
      if (nextSig === -1) break;
      offset = nextSig;
      continue;
    }
    const compressionMethod = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + fileNameLen + extraLen;
    if (nameStart + fileNameLen > buf.length || dataStart > buf.length) break;
    const fileName = buf.subarray(nameStart, nameStart + fileNameLen).toString('utf8');
    const dataEnd =
      compressedSize > 0
        ? Math.min(buf.length, dataStart + compressedSize)
        : buf.indexOf(Buffer.from([0x50, 0x4b]), dataStart);
    const sliceEnd = dataEnd > dataStart ? dataEnd : buf.length;
    if (fileName === 'word/document.xml') {
      const compressed = buf.subarray(dataStart, sliceEnd);
      let xml = '';
      if (compressionMethod === 0) {
        xml = compressed.toString('utf8');
      } else if (compressionMethod === 8) {
        try {
          xml = zlib.inflateRawSync(compressed).toString('utf8');
        } catch {
          xml = '';
        }
      }
      if (xml) {
        const text = xml
          .replace(/<\/w:p>/gi, '\n')
          .replace(/<\/w:tr>/gi, '\n')
          .replace(/<w:tab[^>]*\/>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'");
        return cleanExtractedText(text);
      }
    }
    offset = sliceEnd > offset ? sliceEnd : offset + 4;
  }
  return '';
}

function decodePdfLiteralString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextOperators(pdfChunk: string): string[] {
  const parts: string[] = [];
  const tjMatches = pdfChunk.matchAll(/\((?:\\.|[^\\()])*\)\s*Tj/g);
  for (const m of tjMatches) {
    const inner = m[0].slice(1, m[0].lastIndexOf(')'));
    const decoded = decodePdfLiteralString(inner).trim();
    if (decoded) parts.push(decoded);
  }
  const arrMatches = pdfChunk.matchAll(/\[((?:\((?:\\.|[^\\()])*\)|[^\]])*)\]\s*TJ/g);
  for (const m of arrMatches) {
    const strParts: string[] = [];
    for (const s of m[1].matchAll(/\((?:\\.|[^\\()])*\)/g)) {
      strParts.push(decodePdfLiteralString(s[0].slice(1, -1)));
    }
    const joined = strParts.join('').trim();
    if (joined) parts.push(joined);
  }
  return parts;
}

function extractTextFromPdfBuffer(buf: Buffer): string {
  const latin = buf.toString('latin1');
  const collected: string[] = [];
  const streamToken = 'stream';
  const endStreamToken = 'endstream';
  let cursor = 0;

  while (cursor < latin.length) {
    const sIdx = latin.indexOf(streamToken, cursor);
    if (sIdx === -1) break;
    let dataStart = sIdx + streamToken.length;
    if (latin[dataStart] === '\r' && latin[dataStart + 1] === '\n') dataStart += 2;
    else if (latin[dataStart] === '\n') dataStart += 1;
    const eIdx = latin.indexOf(endStreamToken, dataStart);
    if (eIdx === -1) break;
    const rawSlice = buf.subarray(dataStart, eIdx);
    const headerWindow = latin.slice(Math.max(0, sIdx - 240), sIdx);
    let contentStr = '';
    if (/FlateDecode/i.test(headerWindow)) {
      try {
        contentStr = zlib.inflateSync(rawSlice).toString('latin1');
      } catch {
        try {
          contentStr = zlib.inflateRawSync(rawSlice).toString('latin1');
        } catch {
          contentStr = '';
        }
      }
    } else {
      contentStr = rawSlice.toString('latin1');
    }
    if (contentStr && (contentStr.includes('Tj') || contentStr.includes('TJ'))) {
      collected.push(...extractTextOperators(contentStr));
    }
    cursor = eIdx + endStreamToken.length;
  }

  if (collected.length === 0) {
    collected.push(...extractTextOperators(latin));
  }

  return cleanExtractedText(collected.join(' '));
}

export function extractRawCvText(params: {
  fileName?: string;
  mimeType?: string;
  fileBase64?: string;
  rawText?: string;
}): string {
  if (params.rawText && String(params.rawText).trim()) {
    return cleanExtractedText(String(params.rawText)).slice(0, 24000);
  }
  if (!params.fileBase64) return '';

  const base64Clean = String(params.fileBase64).replace(/^data:[^;]+;base64,/, '').trim();
  const buf = Buffer.from(base64Clean, 'base64');
  const lowerName = String(params.fileName || '').toLowerCase();
  const lowerMime = String(params.mimeType || '').toLowerCase();

  if (
    lowerName.endsWith('.docx') ||
    lowerMime.includes('wordprocessingml') ||
    (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04)
  ) {
    const docxText = extractTextFromDocxBuffer(buf);
    if (docxText.length >= 20) return docxText.slice(0, 24000);
  }

  if (
    lowerName.endsWith('.pdf') ||
    lowerMime.includes('pdf') ||
    buf.subarray(0, 5).toString('ascii') === '%PDF-'
  ) {
    const pdfText = extractTextFromPdfBuffer(buf);
    if (pdfText.length >= 20) return pdfText.slice(0, 24000);
  }

  const plain = cleanExtractedText(buf.toString('utf8'));
  return plain.slice(0, 24000);
}

function buildHeuristicCvSummary(text: string, fileName?: string): ParsedCvSummary {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 2);
  const headline = (lines[0] || 'Candidate Profile').slice(0, 120);
  const metricMatches = Array.from(
    new Set(text.match(/\b\d+(?:\.\d+)?\s*(?:%|x|k|M|ms|s|users|req\/s|Rp|\$|years?|tahun)\b/gi) || [])
  ).slice(0, 6);
  const skillTokens = [
    'TypeScript', 'JavaScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL', 'Python', 'Go', 'Rust',
    'Docker', 'Kubernetes', 'AWS', 'GCP', 'Tailwind', 'Fastify', 'GraphQL', 'Redis', 'WebRTC', 'AI',
  ].filter((sk) => text.toLowerCase().includes(sk.toLowerCase()));

  const summaryText = lines.slice(0, 12).join(' | ').slice(0, 880);
  return {
    headline,
    skills: skillTokens.length > 0 ? skillTokens : ['Problem Solving', 'Product Delivery'],
    roles: lines.slice(1, 4).map((l) => l.slice(0, 100)),
    projects: lines.filter((l) => /built|led|ship|develop|membangun|project|aplikasi/i.test(l)).slice(0, 4).map((l) => l.slice(0, 120)),
    metrics: metricMatches,
    summaryText,
    rawExcerpt: text.slice(0, 1500),
    fileName,
    updatedAt: new Date().toISOString(),
  };
}

export async function parseAndCacheUserCv(
  userId: string,
  params: {
    fileName?: string;
    mimeType?: string;
    fileBase64?: string;
    rawText?: string;
    roleHint?: string;
  }
): Promise<ParsedCvSummary> {
  const extracted = extractRawCvText(params);
  if (!extracted || extracted.replace(/[^a-zA-Z0-9]/g, '').length < 15) {
    throw new Error(
      'Tidak ada teks yang dapat diekstrak dari file CV (pastikan PDF bukan scan gambar, atau tempel ringkasan CV sebagai teks).'
    );
  }

  let parsed: ParsedCvSummary | null = null;
  const groqKey = env.ai.groqApiKey();

  if (groqKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          temperature: 0.15,
          max_tokens: 450,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Extract a compact JSON summary from this resume for low-latency interview copilot prompting. Return strictly JSON with keys: headline (string), skills (string[] max 10), roles (string[] max 5), projects (string[] max 5), metrics (string[] max 6), summaryText (concise dense string <= 750 chars).',
            },
            {
              role: 'user',
              content: `Target role: ${params.roleHint || 'General'}\n\nResume text:\n${extracted.slice(0, 9000)}`,
            },
          ],
        }),
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as any;
        const content = data?.choices?.[0]?.message?.content;
        const obj = content ? JSON.parse(content) : null;
        if (obj && typeof obj.summaryText === 'string') {
          parsed = {
            headline: String(obj.headline || '').slice(0, 140) || 'Candidate Profile',
            skills: Array.isArray(obj.skills) ? obj.skills.map(String).slice(0, 10) : [],
            roles: Array.isArray(obj.roles) ? obj.roles.map(String).slice(0, 5) : [],
            projects: Array.isArray(obj.projects) ? obj.projects.map(String).slice(0, 5) : [],
            metrics: Array.isArray(obj.metrics) ? obj.metrics.map(String).slice(0, 6) : [],
            summaryText: String(obj.summaryText).slice(0, 900),
            rawExcerpt: extracted.slice(0, 1500),
            fileName: params.fileName,
            updatedAt: new Date().toISOString(),
          };
        }
      }
    } catch {
      // Fall back to deterministic extractor cleanly
    }
  }

  const finalSummary = parsed || buildHeuristicCvSummary(extracted, params.fileName);
  await kvSet(`copilot_cv_profile_${userId}`, finalSummary);
  return finalSummary;
}

export async function getCachedUserCv(userId: string): Promise<ParsedCvSummary | null> {
  return kvGet<ParsedCvSummary | null>(`copilot_cv_profile_${userId}`, null);
}
