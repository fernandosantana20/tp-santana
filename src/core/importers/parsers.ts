import { inflateSync, unzipSync } from 'fflate';

// Fast O(1) lookup table for Base64 decoding (avoids slow indexOf inside hot loops)
const B64_LOOKUP = new Uint8Array(256).fill(255);
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const len = base64.length;
  let validLen = 0;
  let padding = 0;

  for (let i = 0; i < len; i++) {
    const code = base64.charCodeAt(i);
    if (code === 61) {
      padding++;
      validLen++;
    } else if (code < 256 && B64_LOOKUP[code] !== 255) {
      validLen++;
    }
  }

  const byteLen = Math.max(0, Math.floor((validLen * 3) / 4) - padding);
  const bytes = new Uint8Array(byteLen);
  let p = 0;
  let acc = 0;
  let bits = 0;

  for (let i = 0; i < len && p < byteLen; i++) {
    const code = base64.charCodeAt(i);
    if (code >= 256) continue;
    const val = B64_LOOKUP[code]!;
    if (val === 255) continue;
    acc = (acc << 6) | val;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[p++] = (acc >> bits) & 0xff;
    }
  }

  return bytes;
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return bytesToLatin1(bytes);
}

/**
 * Fast chunked byte-to-Latin1 conversion (avoids O(N^2) string concatenation in Hermes).
 */
function bytesToLatin1(bytes: Uint8Array): string {
  const CHUNK = 8192;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    parts.push(String.fromCharCode.apply(null, slice as unknown as number[]));
  }
  return parts.join('');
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

/**
 * Linear-time (O(N), zero regex backtracking) PDF literal string extractor for BT..ET blocks.
 */
function extractPdfTextOperators(streamText: string): string[] {
  const fragments: string[] = [];
  let pos = 0;
  const len = streamText.length;

  while (pos < len) {
    const bt = streamText.indexOf('BT', pos);
    const searchStart = bt !== -1 ? bt + 2 : pos;
    const et = bt !== -1 ? streamText.indexOf('ET', searchStart) : len;
    const blockEnd = et !== -1 ? et : len;

    // Scan parenthesized PDF literal strings inside this BT..ET block linearly
    let i = searchStart;
    let lineBuf = '';
    while (i < blockEnd) {
      const ch = streamText[i];
      if (ch === '(') {
        i++;
        let depth = 1;
        let str = '';
        while (i < blockEnd && depth > 0) {
          const c = streamText[i]!;
          if (c === '\\' && i + 1 < blockEnd) {
            const next = streamText[i + 1]!;
            if (next === 'n') str += '\n';
            else if (next === 'r') str += '\r';
            else if (next === 't') str += ' ';
            else if (next === '(' || next === ')' || next === '\\') str += next;
            i += 2;
            continue;
          }
          if (c === '(') depth++;
          else if (c === ')') {
            depth--;
            if (depth === 0) {
              i++;
              break;
            }
          }
          str += c;
          i++;
        }
        if (str) lineBuf += str;
      } else if (
        (ch === 'T' && (streamText[i + 1] === 'd' || streamText[i + 1] === 'D' || streamText[i + 1] === '*')) ||
        ch === '\n'
      ) {
        if (lineBuf.trim()) {
          fragments.push(lineBuf.trim());
          lineBuf = '';
        }
        i++;
      } else {
        i++;
      }
    }
    if (lineBuf.trim()) {
      fragments.push(lineBuf.trim());
    }

    if (bt === -1 || et === -1) break;
    pos = blockEnd + 2;
  }

  return fragments;
}

/**
 * Fast, non-blocking local PDF text extractor using linear indexOf scanning
 * (zero catastrophic regex backtracking) with FlateDecode stream inflation.
 */
export function extractTextFromPdfBytes(bytes: Uint8Array): string {
  // Cap raw scanning at 12 MB to prevent OOM on massive image-heavy PDFs
  const maxBytes = Math.min(bytes.length, 12 * 1024 * 1024);
  const view = bytes.subarray(0, maxBytes);
  const latin1 = bytesToLatin1(view);

  const collected: string[] = [];

  // Linear scan for `stream` ... `endstream` blocks
  let cursor = 0;
  let streamCount = 0;
  const MAX_STREAMS = 250;

  while (cursor < latin1.length && streamCount < MAX_STREAMS) {
    const startIdx = latin1.indexOf('stream', cursor);
    if (startIdx === -1) break;

    let dataStart = startIdx + 6;
    if (latin1[dataStart] === '\r' && latin1[dataStart + 1] === '\n') dataStart += 2;
    else if (latin1[dataStart] === '\n') dataStart += 1;
    else {
      cursor = dataStart;
      continue;
    }

    const endIdx = latin1.indexOf('endstream', dataStart);
    if (endIdx === -1) break;

    let dataEnd = endIdx;
    if (dataEnd > dataStart && latin1[dataEnd - 1] === '\n') dataEnd--;
    if (dataEnd > dataStart && latin1[dataEnd - 1] === '\r') dataEnd--;

    cursor = endIdx + 9;
    streamCount++;

    const streamLen = dataEnd - dataStart;
    // Skip tiny or huge binary image streams (> 600KB is almost always an embedded image)
    if (streamLen <= 0 || streamLen > 600 * 1024) continue;

    // 1. Try uncompressed text stream directly
    const rawChunk = latin1.slice(dataStart, dataEnd);
    if (rawChunk.includes('BT') && rawChunk.includes('ET')) {
      const ops = extractPdfTextOperators(rawChunk);
      if (ops.length > 0) {
        if (collected.length > 0) collected.push('\f');
        collected.push(...ops);
        continue;
      }
    }

    // 2. Try FlateDecode inflate directly from original Uint8Array slice (zero copy!)
    try {
      const inflated = inflateSync(view.subarray(dataStart, dataEnd));
      const text = decodeUtf8(inflated);
      if (text.includes('BT')) {
        const ops = extractPdfTextOperators(text);
        if (ops.length > 0) {
          if (collected.length > 0) collected.push('\f');
          collected.push(...ops);
        }
      }
    } catch {
      // Not a FlateDecode stream — skip cleanly
    }
  }

  const result = collected
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!result) {
    throw new Error(
      'Não foi possível extrair texto deste PDF (pode ser um PDF escaneado como imagem ou com fonte codificada). Tente salvar em DOCX/TXT ou copiar e colar o texto.'
    );
  }
  return result;
}
