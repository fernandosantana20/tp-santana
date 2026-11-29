import { countWords, estimateReadingSeconds } from '@/core/alignment/tokenizer';

export type SplitMode = 'auto' | 'divider' | 'paragraphs';

export interface SplitScriptCandidate {
  id: string;
  title: string;
  content: string;
  wordCount: number;
  estimatedSeconds: number;
  selected: boolean;
  /** Internal key used to merge multi-page scripts belonging to the same Reel/Video */
  mergeKey?: string;
}

const EXPLICIT_HEADING_REGEX =
  /^\s*[.•\-–—\s]*(?:#{1,3}\s*)?(?:(?:roteiro|v[ií]deo|reel|reels|short|shorts|aula|epis[oó]dio|cena|bloco|script|cap[ií]tulo|tema|pauta)\s*#?\s*\d{1,3}(?:\s*[:\-–—.)]\s*.*)?|\d{1,3}\s*[ºª°]\s*(?:roteiro|v[ií]deo|reel|reels|short|shorts|aula|epis[oó]dio|script)(?:\s*[:\-–—.)]\s*.*)?|(?:\d{1,2})\s*[)\-–—.]\s+[A-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇ][^\n]{2,80})[.•\s]*$/i;

const DIVIDER_LINE_REGEX = /^\s*(?:[-=_*]{3,}|\f)\s*$/;
const PAGE_NUMBER_ONLY_REGEX = /^\s*\d{1,3}\s*$/;

/**
 * Strips production-note noise (TAKE 1, TAKE 2, CAPA, Objetivo:, Direcionamento:,
 * Direção de edição:, REFERÊNCIA 1, standalone page numbers) leaving clean spoken text.
 */
export function stripProductionMarkers(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const kept: string[] = [];
  let skippingNoteBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? '').trim();

    if (!trimmed) {
      skippingNoteBlock = false;
      if (kept.length > 0 && kept[kept.length - 1] !== '') {
        kept.push('');
      }
      continue;
    }

    // Standalone page numbers or decorative headings
    if (PAGE_NUMBER_ONLY_REGEX.test(trimmed)) continue;
    if (/^(?:CAPA|ROTEIRO|TEXTO NA TELA:?|CENA DE ABERTURA)$/i.test(trimmed)) continue;
    if (/^REFER[ÊE]NCIA\s*\d*/i.test(trimmed)) continue;

    // TAKE 1, TAKE 2, TAKE 3 — inserir trecho...
    if (/^TAKE\s*\d+(?:\s*[:\-–—].*)?$/i.test(trimmed)) {
      skippingNoteBlock = false;
      if (kept.length > 0 && kept[kept.length - 1] !== '') kept.push('');
      continue;
    }

    // Production note blocks: Objetivo:, Direcionamento:, Direção de edição:
    if (/^(?:Objetivo|Direcionamento|Dire[çc][ãa]o\s+de\s+edi[çc][ãa]o)\s*:/i.test(trimmed)) {
      skippingNoteBlock = true;
      continue;
    }

    if (skippingNoteBlock) {
      // Stop skipping when a spoken quote or next TAKE starts
      if (/^[“"']/.test(trimmed) || /^TAKE\s*\d/i.test(trimmed)) {
        skippingNoteBlock = false;
      } else {
        continue;
      }
    }

    kept.push(trimmed);
  }

  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeKey(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Extracts a stable identity key for a page in an agency PDF (e.g. Canva Reels deck):
 * 1) Explicit "Objetivo: ..." text (identical across pages of the same Reel)
 * 2) Explicit heading ("2º REELS")
 * 3) Standalone Reel/script number at the bottom of the page
 */
function extractPageIdentity(rawPage: string): {
  mergeKey: string;
  detectedTitle: string;
} {
  const lines = rawPage
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Check explicit heading near top
  const explicitHeading = lines.find(
    (l, i) => i < 4 && l.length <= 100 && EXPLICIT_HEADING_REGEX.test(l)
  );

  // 2. Check "Objetivo: ..." block (often repeated identically on page 1 & 2 of the same Reel)
  const objIdx = lines.findIndex((l) => /^Objetivo\s*:/i.test(l));
  const objectiveText =
    objIdx !== -1 ? lines.slice(objIdx, Math.min(lines.length, objIdx + 3)).join(' ') : '';

  // 3. Check standalone footer script number (e.g. "7", "8", "16", "22")
  const lastLine = lines[lines.length - 1] ?? '';
  const footerNum = PAGE_NUMBER_ONLY_REGEX.test(lastLine) ? lastLine : '';

  // 4. Find best human-readable title (short non-TAKE, non-Objetivo line)
  let detectedTitle = '';
  if (explicitHeading) {
    detectedTitle = explicitHeading.replace(/^[.•\s#]+|[.•\s:\-–—]+$/g, '');
  } else {
    // Look for a short title line before TAKE 1, OR just before Objetivo:
    const beforeTake = lines.find(
      (l, i) =>
        i < 3 &&
        l.length >= 6 &&
        l.length <= 95 &&
        !/^[“"']/.test(l) &&
        !/^(?:TAKE\s*\d|CAPA|Objetivo:|REFER[ÊE]NCIA|CENA DE ABERTURA|TEXTO NA TELA)/i.test(l) &&
        !PAGE_NUMBER_ONLY_REGEX.test(l)
    );
    const beforeObj =
      objIdx > 0
        ? lines[objIdx - 1]
        : undefined;

    if (beforeTake) {
      detectedTitle = beforeTake.replace(/^[“"']+|[”"']+$/g, '').trim();
    } else if (
      beforeObj &&
      beforeObj.length >= 6 &&
      beforeObj.length <= 95 &&
      !/^[“"']/.test(beforeObj) &&
      !/^TAKE\s*\d/i.test(beforeObj)
    ) {
      detectedTitle = beforeObj.replace(/^[“"']+|[”"']+$/g, '').trim();
    }
  }

  const mergeKey = objectiveText
    ? `obj:${normalizeKey(objectiveText).slice(0, 70)}`
    : explicitHeading
      ? `hd:${normalizeKey(explicitHeading)}`
      : footerNum
        ? `num:${footerNum}`
        : detectedTitle
          ? `title:${normalizeKey(detectedTitle).slice(0, 50)}`
          : '';

  return { mergeKey, detectedTitle };
}

function buildCandidate(
  title: string,
  body: string,
  index: number,
  fallbackBaseTitle: string,
  cleanMarkers: boolean,
  mergeKey?: string
): SplitScriptCandidate | null {
  const processedBody = cleanMarkers ? stripProductionMarkers(body) : body.trim();
  if (!processedBody) return null;

  const cleanTitle =
    title
      .replace(/^[.•\s#“"']+/, '')
      .replace(/[.•\s:\-–—”"']+$/, '')
      .trim() || `${fallbackBaseTitle} ${index + 1}`;

  const wordCount = countWords(processedBody);
  if (wordCount < 4) return null;

  return {
    id: `batch_${index}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle.slice(0, 90),
    content: processedBody,
    wordCount,
    estimatedSeconds: estimateReadingSeconds(wordCount),
    selected: true,
    mergeKey,
  };
}

function mergeConsecutiveSameScripts(
  items: SplitScriptCandidate[]
): SplitScriptCandidate[] {
  if (items.length <= 1) return items;
  const merged: SplitScriptCandidate[] = [];

  for (const item of items) {
    const prev = merged[merged.length - 1];
    const sameByMergeKey =
      Boolean(prev?.mergeKey && item.mergeKey && prev.mergeKey === item.mergeKey);
    const sameByTitle =
      Boolean(prev && normalizeKey(prev.title) === normalizeKey(item.title));

    if (prev && (sameByMergeKey || sameByTitle)) {
      // Avoid repeating the title line if it appears again at the top of the continuation page
      let continuation = item.content.trim();
      const firstContLine = continuation.split('\n')[0]?.trim() ?? '';
      if (firstContLine && normalizeKey(firstContLine) === normalizeKey(prev.title)) {
        continuation = continuation.split('\n').slice(1).join('\n').trim();
      }

      const combined = continuation ? `${prev.content}\n\n${continuation}` : prev.content;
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
  fallbackBaseTitle: string,
  cleanMarkers: boolean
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
    const rawBody = lines.slice(startLine + 1, endLine).join('\n').trim();
    const { mergeKey } = extractPageIdentity(`${headingText}\n${rawBody}`);

    const candidate = buildCandidate(
      headingText,
      rawBody || headingText,
      results.length,
      fallbackBaseTitle,
      cleanMarkers,
      mergeKey
    );
    if (candidate) results.push(candidate);
  }

  return mergeConsecutiveSameScripts(results);
}

function splitByDividers(
  rawText: string,
  fallbackBaseTitle: string,
  cleanMarkers: boolean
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
      const { mergeKey, detectedTitle } = extractPageIdentity(chunk);
      const title = detectedTitle || `${fallbackBaseTitle} ${idx + 1}`;
      // Only remove the title line from the body if there is still real spoken content left after cleaning
      const bodyLines = chunk.split('\n');
      const withoutTitle = bodyLines
        .filter((l) => normalizeKey(l) !== normalizeKey(title))
        .join('\n');
      const cleanedWithoutTitle = cleanMarkers
        ? stripProductionMarkers(withoutTitle)
        : withoutTitle.trim();
      const bodyToUse = countWords(cleanedWithoutTitle) >= 4 ? withoutTitle : chunk;

      return buildCandidate(
        title,
        bodyToUse,
        idx,
        fallbackBaseTitle,
        cleanMarkers,
        mergeKey
      );
    })
    .filter((c): c is SplitScriptCandidate => c !== null);

  return mergeConsecutiveSameScripts(rawCandidates);
}

function splitByParagraphBlocks(
  rawText: string,
  fallbackBaseTitle: string,
  cleanMarkers: boolean
): SplitScriptCandidate[] {
  const cleaned = cleanMarkers ? stripProductionMarkers(rawText) : rawText;
  const normalized = cleaned.replace(/\r\n/g, '\n').replace(/\f/g, '\n\n').trim();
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
      return buildCandidate(shortPreview, block, idx, fallbackBaseTitle, false);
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
  fallbackBaseTitle = 'Roteiro',
  cleanMarkers = true
): SplitScriptCandidate[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  if (mode === 'divider') {
    const byDiv = splitByDividers(trimmed, fallbackBaseTitle, cleanMarkers);
    if (byDiv.length >= 2) return byDiv;
  } else if (mode === 'paragraphs') {
    const byPara = splitByParagraphBlocks(trimmed, fallbackBaseTitle, cleanMarkers);
    if (byPara.length >= 2) return byPara;
  } else {
    const byHeadings = splitByExplicitHeadings(trimmed, fallbackBaseTitle, cleanMarkers);
    if (byHeadings.length >= 2) return byHeadings;

    const byDividers = splitByDividers(trimmed, fallbackBaseTitle, cleanMarkers);
    if (byDividers.length >= 2) return byDividers;
  }

  const single = buildCandidate(fallbackBaseTitle, trimmed, 0, fallbackBaseTitle, cleanMarkers);
  return single ? [single] : [];
}
