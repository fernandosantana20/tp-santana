import { inflateSync, unzipSync } from 'fflate';

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const byteLen = Math.floor((len * 3) / 4) - padding;
  const bytes = new Uint8Array(byteLen);
  let p = 0;

  for (let i = 0; i < len; i += 4) {
    const e1 = chars.indexOf(clean[i] ?? 'A');
    const e2 = chars.indexOf(clean[i + 1] ?? 'A');
    const e3 = chars.indexOf(clean[i + 2] ?? 'A');
    const e4 = chars.indexOf(clean[i + 3] ?? 'A');
    const triplet = (e1 << 18) | (e2 << 12) | ((e3 & 63) << 6) | (e4 & 63);
    if (p < byteLen) bytes[p++] = (triplet >> 16) & 0xff;
    if (p < byteLen) bytes[p++] = (triplet >> 8) & 0xff;
    if (p < byteLen) bytes[p++] = triplet & 0xff;
  }

  return bytes;
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]!);
  }
  return out;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/**
 * Extracts readable text from a DOCX binary buffer by unzipping word/document.xml
 * and preserving paragraph breaks.
 */
export function extractTextFromDocxBytes(bytes: Uint8Array): string {
  const files = unzipSync(bytes);
  const docXmlBytes = files['word/document.xml'];
  if (!docXmlBytes) {
    throw new Error('Arquivo DOCX inválido: word/document.xml não encontrado.');
  }

  const xml = decodeUtf8(docXmlBytes);
  const withBreaks = xml
    .replace(/<w:p\b[^>]*>/g, '\n')
    .replace(/<w:br\b[^>]*\/>/g, '\n')
    .replace(/<w:tab\b[^>]*\/>/g, ' ');

  const stripped = withBreaks.replace(/<[^>]+>/g, '');
  const decoded = decodeXmlEntities(stripped);
  return decoded
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
    .trim();
}

function unescapePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractPdfTextOperators(streamText: string): string[] {
  const fragments: string[] = [];
  const btBlocks = streamText.match(/BT[\s\S]*?ET/g) ?? [streamText];

  for (const block of btBlocks) {
    const simpleMatches = block.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|')/g);
    for (const m of simpleMatches) {
      if (m[1]) fragments.push(unescapePdfString(m[1]));
    }
    const arrayMatches = block.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
    for (const m of arrayMatches) {
      const inner = m[1] ?? '';
      let line = '';
      const parts = inner.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
      for (const p of parts) {
        if (p[1]) line += unescapePdfString(p[1]);
      }
      if (line.trim()) fragments.push(line);
    }
  }
  return fragments;
}

/**
 * Lightweight local PDF text extractor (supports uncompressed and FlateDecode text streams).
 */
export function extractTextFromPdfBytes(bytes: Uint8Array): string {
  let latin1 = '';
  for (let i = 0; i < bytes.length; i++) {
    latin1 += String.fromCharCode(bytes[i]!);
  }

  const collected: string[] = [];
  collected.push(...extractPdfTextOperators(latin1));

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const rawStream = match[1];
    if (!rawStream) continue;
    try {
      const buf = new Uint8Array(rawStream.length);
      for (let i = 0; i < rawStream.length; i++) {
        buf[i] = rawStream.charCodeAt(i) & 0xff;
      }
      const inflated = inflateSync(buf);
      const text = decodeUtf8(inflated);
      const ops = extractPdfTextOperators(text);
      if (ops.length > 0) {
        if (collected.length > 0) collected.push('\f');
        collected.push(...ops);
      }
    } catch {
      // Not a FlateDecode text stream
    }
  }

  const result = collected
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!result) {
    throw new Error(
      'Não foi possível extrair texto deste PDF (pode ser um PDF escaneado como imagem). Tente copiar o texto ou importar em TXT/DOCX.'
    );
  }
  return result;
}
