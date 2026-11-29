import { ScriptToken } from '@/types';
import { normalizeWord, phoneticKeyPtBr } from './normalizer';

export const INLINE_COLOR_MAP: Record<string, string> = {
  amarelo: '#FACC15',
  ciano: '#38BDF8',
  verde: '#34D399',
  vermelho: '#F87171',
  laranja: '#FB923C',
};

interface StyledSegment {
  text: string;
  isBold: boolean;
  customColor?: string;
}

/**
 * Parses lightweight inline formatting tags (**bold** and [cor]...[/cor])
 * so the teleprompter renders rich emphasis while speech alignment sees clean words.
 */
function parseStyledLine(line: string): { isHeading: boolean; segments: StyledSegment[] } {
  let working = line;
  let isHeading = false;

  if (/^\s*#{1,2}\s+/.test(working)) {
    isHeading = true;
    working = working.replace(/^\s*#{1,2}\s+/, '');
  }

  const segments: StyledSegment[] = [];
  // Match either [color]...[/color] or **...**
  const tokenRegex =
    /\[(amarelo|ciano|verde|vermelho|laranja)\]([\s\S]*?)\[\/\1\]|\*\*([\s\S]*?)\*\*/gi;

  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(working)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ text: working.slice(lastIdx, match.index), isBold: false });
    }

    if (match[1] && match[2] !== undefined) {
      const colorKey = match[1].toLowerCase();
      const inner = match[2];
      // Allow nested **bold** inside [color]...[/color]
      const boldInner = inner.startsWith('**') && inner.endsWith('**');
      segments.push({
        text: boldInner ? inner.slice(2, -2) : inner,
        isBold: boldInner,
        customColor: INLINE_COLOR_MAP[colorKey],
      });
    } else if (match[3] !== undefined) {
      segments.push({ text: match[3], isBold: true });
    }

    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < working.length) {
    segments.push({ text: working.slice(lastIdx), isBold: false });
  }

  return { isHeading, segments };
}

/**
 * Tokenizes a script into structured word tokens while preserving original
 * punctuation, paragraph indices, inline formatting (headings, bold, colors),
 * and character offsets for accurate rendering and speech alignment.
 */
export function tokenizeScript(content: string): ScriptToken[] {
  const tokens: ScriptToken[] = [];
  if (!content || !content.trim()) return tokens;

  const paragraphs = content.split(/\r?\n/);
  let cursor = 0;
  let tokenIndex = 0;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const line = paragraphs[pIdx] ?? '';
    const lineStartIdx = tokenIndex;
    const { isHeading, segments } = parseStyledLine(line);

    for (const seg of segments) {
      const regex = /\S+/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(seg.text)) !== null) {
        const raw = match[0];
        const normalized = normalizeWord(raw);
        if (!normalized) continue;

        tokens.push({
          index: tokenIndex,
          raw,
          normalized,
          phonetic: phoneticKeyPtBr(normalized),
          paragraphIndex: pIdx,
          lineBreakAfter: false,
          charStart: cursor + match.index,
          charEnd: cursor + match.index + raw.length,
          isHeading: isHeading || undefined,
          isBold: seg.isBold || isHeading || undefined,
          customColor: seg.customColor,
        });
        tokenIndex++;
      }
    }

    if (tokenIndex > lineStartIdx && pIdx < paragraphs.length - 1) {
      const last = tokens[tokenIndex - 1];
      if (last) {
        last.lineBreakAfter = true;
      }
    }

    cursor += line.length + 1;
  }

  return tokens;
}

export function countWords(content: string): number {
  return tokenizeScript(content).length;
}

/**
 * Estimates reading time in seconds based on average Brazilian Portuguese
 * teleprompter speaking rate (~135 WPM by default).
 */
export function estimateReadingSeconds(wordCount: number, wpm = 135): number {
  if (wordCount <= 0) return 0;
  const safeWpm = Math.max(60, Math.min(300, wpm));
  return Math.max(1, Math.round((wordCount / safeWpm) * 60));
}

export function formatDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  if (mins === 0) return `${rem}s`;
  return `${mins}min ${rem.toString().padStart(2, '0')}s`;
}
