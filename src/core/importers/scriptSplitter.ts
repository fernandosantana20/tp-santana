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
// - "ROTEIRO 1", "Roteiro 02 - Introdução", "VÍDEO 3:", "Reel 4", "Aula 5 — Tema"
// - Ordinal agency formats: "1º REELS", ". 2º REELS .", "10º REEL", "1ª AULA", "3º VÍDEO"
// - Numbered titles: "01. Título", "2) Título"
const EXPLICIT_HEADING_REGEX =
  /^\s*[.•\-–—\s]*(?:#{1,3}\s*)?(?:(?:roteiro|v[ií]deo|reel|reels|short|shorts|aula|epis[oó]dio|cena|bloco|script|cap[ií]tulo|tema|pauta)\s*#?\s*\d{1,3}(?:\s*[:\-–—.)]\s*.*)?|\d{1,3}\s*[ºª°]\s*(?:roteiro|v[ií]deo|reel|reels|short|shorts|aula|epis[oó]dio|script)(?:\s*[:\-–—.)]\s*.*)?|(?:\d{1,2})\s*[)\-–—.]\s+[A-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇ][^\n]{2,80})[.•\s]*$/i;

const DIVIDER_LINE_REGEX = /^\s*(?:[-=_*]{3,}|\f)\s*$/;
const PAGE_NUMBER_ONLY_REGEX = /^\s*\d{1,3}\s*$/;

function cleanScriptBody(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd());

  // Strip trailing standalone page numbers (e.g. "5", "18")
  while (lines.length > 0 && PAGE_NUMBER_ONLY_REGEX.test(lines[lines.length - 1] ?? '')) {
    lines.pop();
  }

  return lines.join('\n').trim();
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function buildCandidate(
  title: string,
  body: string,
  index: number,
  fallbackBaseTitle: string
): SplitScriptCandidate | null {
  const cleanBody = cleanScriptBody(body);
  if (!cleanBody) return null;

  const cleanTitle =
    title
      .replace(/^[.•\s#]+/, '')
      .replace(/[.•\s:\-–—]+$/, '')
      .trim() || `${fallbackBaseTitle} ${index + 1}`;

  const wordCount = countWords(cleanBody);
  if (wordCount < 4) return null;

  return {
    id: `batch_${index}_${Date.now()}`,
    title: cleanTitle.slice(0, 90),
    content: cleanBody,
    wordCount,
    estimatedSeconds: estimateReadingSeconds(wordCount),
    selected: true,
  };
}

/**
 * Merges consecutive pages that belong to the same script (common in agency PDFs where
 * e.g. "2º REELS" spans pages 3 and 4 with the same title/header repeated on both pages).
 */
function mergeConsecutiveSameScripts(
  items: SplitScriptCandidate[]
): SplitScriptCandidate[] {
  if (items.length <= 1) return items;
  const merged: SplitScriptCandidate[] = [];

  for (const item of items) {
    const prev = merged[merged.length - 1];
    if (prev && normalizeTitleKey(prev.title) === normalizeTitleKey(item.title)) {
      // Remove duplicated "Objetivo: ..." footer/header block if already present in prev
      const dedupedContinuation = item.content
        .replace(/Objetivo:\s*[\s\S]*$/i, (match) =>
          prev.content.includes(match.trim().slice(0, 40)) ? '' : match
        )
        .trim();

      const combined = dedupedContinuation
        ? `${prev.content}\n\n${dedupedContinuation}`
        : prev.content;
      const wordCount = countWords(combined);
      prev.content = combined;
      prev.wordCount = wordCount;
      prev.estimatedSeconds = estimateReadingSeconds(wordCount);
    } else {
      merged.push({ ...item });
    }
  }

  return merged;
}

function splitByExplicitHeadings(
  rawText: string,
  fallbackBaseTitle: string
): SplitScriptCandidate[] {
  const lines = rawText.replace(/\r\n/g, '\n').replace(/\f/g, '\n').split('\n');
  const headingIndices: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.length <= 100 && EXPLICIT_HEADING_REGEX.test(line)) {
      headingIndices.push(i);
    }
  }

  if (headingIndices.length < 2) return [];

  const results: SplitScriptCandidate[] = [];
  for (let h = 0; h < headingIndices.length; h++) {
    const startLine = headingIndices[h]!;
    const endLine = h + 1 < headingIndices.length ? headingIndices[h + 1]! : lines.length;
    const headingText = (lines[startLine] ?? '').trim();
    const bodyLines = lines.slice(startLine + 1, endLine);
    const body = bodyLines.join('\n').trim();

    const finalBody = body.length > 0 ? body : headingText;
    const candidate = buildCandidate(headingText, finalBody, results.length, fallbackBaseTitle);
    if (candidate) results.push(candidate);
  }

  return mergeConsecutiveSameScripts(results);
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

  const rawCandidates = chunks
    .map((chunk, idx) => {
      const chunkLines = chunk
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !PAGE_NUMBER_ONLY_REGEX.test(l));
      if (chunkLines.length === 0) return null;

      // Prefer an explicit heading line if present near the top of the page
      const explicitIdx = chunkLines.findIndex(
        (l, i) => i < 4 && l.length <= 100 && EXPLICIT_HEADING_REGEX.test(l)
      );

      let title = '';
      let body = chunk;

      if (explicitIdx !== -1) {
        title = chunkLines[explicitIdx]!;
        const rest = chunkLines.filter((_, i) => i !== explicitIdx);
        // Append subtitle if the next line is a short non-TAKE headline
        const nextLine = rest[0] ?? '';
        if (nextLine && nextLine.length <= 75 && !/^TAKE\s+\d/i.test(nextLine)) {
          title = `${title.replace(/^[.•\s]+|[.•\s]+$/g, '')} — ${nextLine}`;
          body = rest.slice(1).join('\n');
        } else {
          body = rest.join('\n');
        }
      } else {
        const firstLine = chunkLines[0] ?? '';
        const hasShortTitle =
          chunkLines.length > 1 && firstLine.length <= 85 && !/^TAKE\s+\d/i.test(firstLine);
        title = hasShortTitle ? firstLine : `${fallbackBaseTitle} ${idx + 1}`;
        body = hasShortTitle ? chunkLines.slice(1).join('\n') : chunkLines.join('\n');
      }

      return buildCandidate(title, body, idx, fallbackBaseTitle);
    })
    .filter((c): c is SplitScriptCandidate => c !== null);

  return mergeConsecutiveSameScripts(rawCandidates);
}

function splitByParagraphBlocks(
  rawText: string,
  fallbackBaseTitle: string
): SplitScriptCandidate[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\f/g, '\n\n').trim();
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
    // Auto mode:
    // 1) Explicit headings ("ROTEIRO 1", ". 1º REELS .", "VÍDEO 2")
    const byHeadings = splitByExplicitHeadings(trimmed, fallbackBaseTitle);
    if (byHeadings.length >= 2) return byHeadings;

    // 2) Dividers or PDF page breaks (\f) with automatic same-title page merging
    const byDividers = splitByDividers(trimmed, fallbackBaseTitle);
    if (byDividers.length >= 2) return byDividers;
  }

  const single = buildCandidate(fallbackBaseTitle, trimmed, 0, fallbackBaseTitle);
  return single ? [single] : [];
}
