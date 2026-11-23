import { ScriptToken } from '@/types';
import { normalizeWord, phoneticKeyPtBr } from './normalizer';

/**
 * Tokenizes a script into structured word tokens while preserving original
 * punctuation, paragraph indices, and character offsets for accurate rendering.
 */
export function tokenizeScript(content: string): ScriptToken[] {
  const tokens: ScriptToken[] = [];
  if (!content || !content.trim()) return tokens;

  const paragraphs = content.split(/\r?\n/);
  let cursor = 0;
  let tokenIndex = 0;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const line = paragraphs[pIdx] ?? '';
    const regex = /\S+/g;
    let match: RegExpExecArray | null;
    const lineStartIdx = tokenIndex;

    while ((match = regex.exec(line)) !== null) {
      const raw = match[0];
      const normalized = normalizeWord(raw);
      // Skip standalone punctuation symbols (e.g., "---" or "•") from speech tokens
      // unless they carry alphanumeric characters.
      if (!normalized) {
        continue;
      }

      tokens.push({
        index: tokenIndex,
        raw,
        normalized,
        phonetic: phoneticKeyPtBr(normalized),
        paragraphIndex: pIdx,
        lineBreakAfter: false,
        charStart: cursor + match.index,
        charEnd: cursor + match.index + raw.length,
      });
      tokenIndex++;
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
