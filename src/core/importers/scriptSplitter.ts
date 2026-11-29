import { countWords, estimateReadingSeconds } from '@/core/alignment/tokenizer';

export type SplitMode = 'auto' | 'divider' | 'paragraphs';

export interface SplitScriptCandidate {
  id: string;
  title: string;
  content: string;
  wordCount: number;
  estimatedSeconds: number;
  selected: boolean;
}

// Matches common multi-script headings in PT-BR / EN documents:
// e.g. "ROTEIRO 1", "Roteiro 02 - Introdução", "VÍDEO 3:", "Reel 4", "Aula 5 — Tema",
// "Episódio 1", "Script 2", "# Roteiro 1", "## 01. Título"
const EXPLICIT_HEADING_REGEX =
  /^\s*(?:#{1,3}\s*)?(?:(?:roteiro|v[ií]deo|reel|reels|short|shorts|aula|epis[oó]dio|cena|bloco|script|cap[ií]tulo|tema|pauta)\s*#?\s*\d{1,3}(?:\s*[:\-–—.)]\s*.*)?|(?:\d{1,2})\s*[)\-–—.]\s+[A-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇ][^\n]{2,80})\s*$/i;

const DIVIDER_LINE_REGEX = /^\s*(?:[-=_*]{3,}|\f)\s*$/;

function buildCandidate(
  title: string,
  body: string,
  index: number,
  fallbackBaseTitle: string
): SplitScriptCandidate | null {
  const cleanBody = body.trim();
  if (!cleanBody) return null;

  const cleanTitle =
    title
      .replace(/^#{1,3}\s*/, '')
      .replace(/[:\-–—]+$/, '')
      .trim() || `${fallbackBaseTitle} ${index + 1}`;

  const wordCount = countWords(cleanBody);
  if (wordCount === 0) return null;

  return {
    id: `batch_${index}_${Date.now()}`,
    title: cleanTitle.slice(0, 90),
    content: cleanBody,
    wordCount,
    estimatedSeconds: estimateReadingSeconds(wordCount),
    selected: true,
  };
}

function splitByExplicitHeadings(
  rawText: string,
  fallbackBaseTitle: string
): SplitScriptCandidate[] {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const headingIndices: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.length <= 100 && EXPLICIT_HEADING_REGEX.test(line)) {
      headingIndices.push(i);
    }
  }

  // Only treat as multi-script by heading when at least 2 headings are detected
  if (headingIndices.length < 2) return [];

  const results: SplitScriptCandidate[] = [];
  for (let h = 0; h < headingIndices.length; h++) {
    const startLine = headingIndices[h]!;
    const endLine = h + 1 < headingIndices.length ? headingIndices[h + 1]! : lines.length;
    const headingText = (lines[startLine] ?? '').trim();
    const bodyLines = lines.slice(startLine + 1, endLine);
    const body = bodyLines.join('\n').trim();

    // If the heading line itself contains the entire body or body is empty, keep heading as body too
    const finalBody = body.length > 0 ? body : headingText;
    const candidate = buildCandidate(headingText, finalBody, results.length, fallbackBaseTitle);
    if (candidate) results.push(candidate);
  }

  return results;
}

function splitByDividers(
  rawText: string,
  fallbackBaseTitle: string
): SplitScriptCandidate[] {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const chunks: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    if (DIVIDER_LINE_REGEX.test(line) || line.includes('\f')) {
      const cleaned = line.replace(/\f/g, '').trim();
      if (cleaned && !DIVIDER_LINE_REGEX.test(cleaned)) {
        current.push(cleaned);
      }
      if (current.join('\n').trim()) {
        chunks.push(current.join('\n').trim());
      }
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.join('\n').trim()) {
    chunks.push(current.join('\n').trim());
  }

  if (chunks.length < 2) return [];

  return chunks
    .map((chunk, idx) => {
      const chunkLines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
      const firstLine = chunkLines[0] ?? '';
      const hasShortTitle = chunkLines.length > 1 && firstLine.length <= 75;
      const title = hasShortTitle ? firstLine : `${fallbackBaseTitle} ${idx + 1}`;
      const body = hasShortTitle ? chunkLines.slice(1).join('\n') : chunk;
      return buildCandidate(title, body, idx, fallbackBaseTitle);
    })
    .filter((c): c is SplitScriptCandidate => c !== null);
}

function splitByParagraphBlocks(
  rawText: string,
  fallbackBaseTitle: string
): SplitScriptCandidate[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => countWords(b) >= 4);

  if (blocks.length < 2) return [];

  return blocks
    .map((block, idx) => {
      const firstSentence = block.split(/[.!?\n]/)[0]?.trim() ?? '';
      const shortPreview =
        firstSentence.length > 0 && firstSentence.length <= 55
          ? firstSentence
          : `${fallbackBaseTitle} ${idx + 1}`;
      return buildCandidate(shortPreview, block, idx, fallbackBaseTitle);
    })
    .filter((c): c is SplitScriptCandidate => c !== null);
}

/**
 * Splits a multi-script document (PDF, DOCX, TXT, or pasted text) into
 * individual scripts ready for batch import into SQLite.
 */
export function splitMultiScriptDocument(
  rawText: string,
  mode: SplitMode = 'auto',
  fallbackBaseTitle = 'Roteiro'
): SplitScriptCandidate[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  if (mode === 'divider') {
    const byDiv = splitByDividers(trimmed, fallbackBaseTitle);
    if (byDiv.length >= 2) return byDiv;
  } else if (mode === 'paragraphs') {
    const byPara = splitByParagraphBlocks(trimmed, fallbackBaseTitle);
    if (byPara.length >= 2) return byPara;
  } else {
    // Auto mode: 1) Explicit headings ("ROTEIRO 1", "VÍDEO 2", "1. Tema") -> 2) Dividers/pages -> 3) Single fallback
    const byHeadings = splitByExplicitHeadings(trimmed, fallbackBaseTitle);
    if (byHeadings.length >= 2) return byHeadings;

    const byDividers = splitByDividers(trimmed, fallbackBaseTitle);
    if (byDividers.length >= 2) return byDividers;
  }

  // Fallback: return as a single script if no multi-script markers were detected
  const single = buildCandidate(fallbackBaseTitle, trimmed, 0, fallbackBaseTitle);
  return single ? [single] : [];
}
