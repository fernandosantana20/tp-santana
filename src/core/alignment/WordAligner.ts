import { AlignmentUpdate, RecognitionSensitivity, ScriptToken } from '@/types';
import {
  isCommonStopword,
  matchesTwoWordContraction,
  normalizeSpokenText,
  wordSimilarity,
} from './normalizer';
import { tokenizeScript } from './tokenizer';

export interface WordAlignerConfig {
  sensitivity: RecognitionSensitivity;
  lookBackWords?: number;
  lookAheadWords?: number;
  recoveryWindowWords?: number;
}

interface SensitivityThresholds {
  minDirectScore: number;
  minForwardJumpScore: number;
  minRecoveryScore: number;
  distancePenaltyPerWord: number;
  unmatchedBeforeRecovery: number;
}

const THRESHOLDS: Record<RecognitionSensitivity, SensitivityThresholds> = {
  low: {
    minDirectScore: 0.8,
    minForwardJumpScore: 0.88,
    minRecoveryScore: 0.9,
    distancePenaltyPerWord: 0.045,
    unmatchedBeforeRecovery: 5,
  },
  balanced: {
    minDirectScore: 0.72,
    minForwardJumpScore: 0.82,
    minRecoveryScore: 0.85,
    distancePenaltyPerWord: 0.032,
    unmatchedBeforeRecovery: 4,
  },
  high: {
    minDirectScore: 0.65,
    minForwardJumpScore: 0.76,
    minRecoveryScore: 0.8,
    distancePenaltyPerWord: 0.024,
    unmatchedBeforeRecovery: 3,
  },
};

/**
 * Real-time word-by-word alignment engine that maps streaming speech transcripts
 * onto tokenized teleprompter scripts.
 *
 * Key properties:
 * - Tolerates insertions, omissions, repetitions, and minor misrecognitions.
 * - Guards against accidental jumps on common stopwords.
 * - Uses previous/next word context (bigrams/trigrams) to disambiguate candidates.
 * - Recovers automatically when the speaker loses their place or skips a sentence.
 */
export class WordAligner {
  private tokens: ScriptToken[] = [];
  private currentIndex = 0;
  private config: Required<WordAlignerConfig>;
  private recentSpokenHistory: string[] = [];
  private lastPartialTokens: string[] = [];
  private consecutiveMisses = 0;

  constructor(scriptContent: string, config?: Partial<WordAlignerConfig>) {
    this.config = {
      sensitivity: config?.sensitivity ?? 'balanced',
      lookBackWords: config?.lookBackWords ?? 3,
      lookAheadWords: config?.lookAheadWords ?? 10,
      recoveryWindowWords: config?.recoveryWindowWords ?? 45,
    };
    this.loadScript(scriptContent);
  }

  public loadScript(scriptContent: string, startIndex = 0): void {
    this.tokens = tokenizeScript(scriptContent);
    this.currentIndex = this.clampIndex(startIndex);
    this.recentSpokenHistory = [];
    this.lastPartialTokens = [];
    this.consecutiveMisses = 0;
  }

  public updateConfig(partial: Partial<WordAlignerConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  public getTokens(): ScriptToken[] {
    return this.tokens;
  }

  public getCurrentIndex(): number {
    return this.currentIndex;
  }

  public getProgress(): number {
    if (this.tokens.length <= 1) return 0;
    return this.currentIndex / (this.tokens.length - 1);
  }

  public isFinished(): boolean {
    return this.tokens.length > 0 && this.currentIndex >= this.tokens.length - 1;
  }

  public setPosition(index: number): AlignmentUpdate {
    this.currentIndex = this.clampIndex(index);
    this.consecutiveMisses = 0;
    this.lastPartialTokens = [];
    this.recentSpokenHistory = [];
    return {
      wordIndex: this.currentIndex,
      confidence: 1,
      matchedSpokenWord: this.tokens[this.currentIndex]?.raw ?? '',
      strategy: 'manual',
      advanced: false,
    };
  }

  public step(delta: number): AlignmentUpdate {
    return this.setPosition(this.currentIndex + delta);
  }

  public reset(): AlignmentUpdate {
    this.recentSpokenHistory = [];
    return this.setPosition(0);
  }

  /**
   * Feeds a partial or final speech recognition transcript into the aligner.
   * Returns an AlignmentUpdate whenever the tracked position changes or confirms,
   * or null if no confident match was found (in which case the prompter stays put).
   */
  public processTranscript(transcript: string, isFinal: boolean): AlignmentUpdate | null {
    if (this.tokens.length === 0) return null;

    const spokenWords = normalizeSpokenText(transcript);
    if (spokenWords.length === 0) {
      if (isFinal) this.lastPartialTokens = [];
      return null;
    }

    // Extract newly spoken words relative to the previous partial transcript
    // from the same utterance so we don't re-process already matched words.
    const deltaWords = this.extractDeltaWords(spokenWords);
    this.lastPartialTokens = isFinal ? [] : spokenWords;

    if (deltaWords.length === 0) return null;

    let latestUpdate: AlignmentUpdate | null = null;
    for (const spoken of deltaWords) {
      const update = this.matchSingleSpokenWord(spoken);
      if (update) {
        latestUpdate = update;
      }
    }

    return latestUpdate;
  }

  private extractDeltaWords(currentWords: string[]): string[] {
    if (this.lastPartialTokens.length === 0) {
      // Only take the trailing window if a huge cumulative transcript arrives at once
      return currentWords.slice(-8);
    }

    let commonPrefix = 0;
    const minLen = Math.min(this.lastPartialTokens.length, currentWords.length);
    while (
      commonPrefix < minLen &&
      this.lastPartialTokens[commonPrefix] === currentWords[commonPrefix]
    ) {
      commonPrefix++;
    }

    if (commonPrefix === currentWords.length) {
      return [];
    }

    // Include up to 1 word before the divergence in case the recognizer revised the last word
    const start = Math.max(0, commonPrefix);
    return currentWords.slice(start);
  }

  private matchSingleSpokenWord(spoken: string): AlignmentUpdate | null {
    const thresholds = THRESHOLDS[this.config.sensitivity];
    const prevSpoken = this.recentSpokenHistory[this.recentSpokenHistory.length - 1];
    const prevPrevSpoken = this.recentSpokenHistory[this.recentSpokenHistory.length - 2];

    this.recentSpokenHistory.push(spoken);
    if (this.recentSpokenHistory.length > 12) {
      this.recentSpokenHistory.shift();
    }

    // Search window: allow small lookback (repetitions) and forward lookahead (omissions)
    const minIdx = Math.max(0, this.currentIndex - this.config.lookBackWords);
    const maxIdx = Math.min(
      this.tokens.length - 1,
      this.currentIndex + this.config.lookAheadWords
    );

    let bestIdx = -1;
    let bestScore = -1;
    let bestRawSim = 0;
    let bestStrategy: AlignmentUpdate['strategy'] = 'fuzzy';

    // Prefer advancing forward from currentIndex + 1 when currentIndex was already matched,
    // while still checking currentIndex itself (for first word or repeated word).
    for (let idx = minIdx; idx <= maxIdx; idx++) {
      const token = this.tokens[idx]!;
      const distance = idx - this.currentIndex;

      // Check two-word PT-BR contraction (e.g. spoken "pro" -> script "para" + "o")
      let sim = wordSimilarity(spoken, token.normalized, token.phonetic);
      let effectiveIdx = idx;

      if (idx + 1 < this.tokens.length) {
        const nextTok = this.tokens[idx + 1]!;
        if (matchesTwoWordContraction(spoken, token.normalized, nextTok.normalized)) {
          sim = { score: 0.97, strategy: 'exact' };
          effectiveIdx = idx + 1;
        }
      }

      if (sim.score < 0.55) continue;

      // Context bonus: check if previous spoken word matches previous script word
      let contextBonus = 0;
      let hasContextMatch = false;
      if (prevSpoken && idx > 0) {
        const prevScript = this.tokens[idx - 1]!;
        const prevSim = wordSimilarity(prevSpoken, prevScript.normalized, prevScript.phonetic);
        if (prevSim.score >= 0.78) {
          contextBonus += 0.16;
          hasContextMatch = true;
        }
      }
      if (prevPrevSpoken && idx > 1) {
        const prevPrevScript = this.tokens[idx - 2]!;
        const ppSim = wordSimilarity(
          prevPrevSpoken,
          prevPrevScript.normalized,
          prevPrevScript.phonetic
        );
        if (ppSim.score >= 0.8) {
          contextBonus += 0.1;
        }
      }

      // Stopword guard: do not jump > 2 words forward on a lone stopword without context
      if (distance > 2 && isCommonStopword(token.normalized) && !hasContextMatch) {
        continue;
      }

      // Distance weighting: favor immediate next word (distance === 1) or current (0)
      let distancePenalty = 0;
      if (distance === 1) {
        distancePenalty = -0.04; // slight preference for natural progression
      } else if (distance === 0) {
        distancePenalty = 0.01;
      } else if (distance > 1) {
        distancePenalty = (distance - 1) * thresholds.distancePenaltyPerWord;
      } else {
        // Looking backwards (speaker repeated a word): penalize so we don't bounce back easily
        distancePenalty = Math.abs(distance) * 0.08 + 0.06;
      }

      const combinedScore = Math.min(1.15, sim.score + contextBonus - distancePenalty);

      if (combinedScore > bestScore) {
        bestScore = combinedScore;
        bestIdx = effectiveIdx;
        bestRawSim = sim.score;
        bestStrategy = hasContextMatch && sim.score < 0.95 ? 'context' : sim.strategy;
      }
    }

    // Validate best candidate against sensitivity thresholds
    if (bestIdx !== -1) {
      const jump = bestIdx - this.currentIndex;
      const requiredScore =
        jump > 2 ? thresholds.minForwardJumpScore : thresholds.minDirectScore;

      if (bestScore >= requiredScore && bestRawSim >= 0.62) {
        const previousIndex = this.currentIndex;
        // If speaker repeated a word slightly behind, stay steady instead of jumping backwards
        // unless it's a strong multi-word restart.
        if (bestIdx >= this.currentIndex) {
          this.currentIndex = bestIdx;
        }
        this.consecutiveMisses = 0;
        return {
          wordIndex: this.currentIndex,
          confidence: Math.min(1, Number(bestScore.toFixed(2))),
          matchedSpokenWord: spoken,
          strategy: bestStrategy,
          advanced: this.currentIndex > previousIndex,
        };
      }
    }

    // No match in local window — increment miss counter and attempt wide recovery if needed
    this.consecutiveMisses++;
    if (this.consecutiveMisses >= thresholds.unmatchedBeforeRecovery) {
      const recovered = this.attemptRecovery();
      if (recovered) {
        this.consecutiveMisses = 0;
        return recovered;
      }
    }

    return null;
  }

  /**
   * Wide-window trigram/bigram recovery when the speaker skipped a sentence
   * or lost sync for several words. Requires at least 2 consecutive matching words
   * to prevent false jumps.
   */
  private attemptRecovery(): AlignmentUpdate | null {
    const historyLen = this.recentSpokenHistory.length;
    if (historyLen < 2) return null;

    const w2 = this.recentSpokenHistory[historyLen - 1]!;
    const w1 = this.recentSpokenHistory[historyLen - 2]!;
    const w0 = historyLen >= 3 ? this.recentSpokenHistory[historyLen - 3] : undefined;

    // Avoid recovering on two stopwords alone
    if (isCommonStopword(w1) && isCommonStopword(w2) && (!w0 || isCommonStopword(w0))) {
      return null;
    }

    const thresholds = THRESHOLDS[this.config.sensitivity];
    const startIdx = Math.max(1, this.currentIndex - 15);
    const endIdx = Math.min(
      this.tokens.length - 1,
      this.currentIndex + this.config.recoveryWindowWords
    );

    let bestIdx = -1;
    let bestAvg = 0;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const t2 = this.tokens[idx]!;
      const t1 = this.tokens[idx - 1]!;

      const s2 = wordSimilarity(w2, t2.normalized, t2.phonetic).score;
      if (s2 < 0.78) continue;

      const s1 = wordSimilarity(w1, t1.normalized, t1.phonetic).score;
      if (s1 < 0.78) continue;

      let avg = (s1 + s2) / 2;
      if (w0 && idx >= 2) {
        const t0 = this.tokens[idx - 2]!;
        const s0 = wordSimilarity(w0, t0.normalized, t0.phonetic).score;
        if (s0 >= 0.78) {
          avg = (s0 + s1 + s2) / 3 + 0.05;
        }
      }

      if (avg > bestAvg) {
        bestAvg = avg;
        bestIdx = idx;
      }
    }

    if (bestIdx !== -1 && bestAvg >= thresholds.minRecoveryScore) {
      const previousIndex = this.currentIndex;
      this.currentIndex = bestIdx;
      return {
        wordIndex: bestIdx,
        confidence: Math.min(1, Number(bestAvg.toFixed(2))),
        matchedSpokenWord: w2,
        strategy: 'recovery',
        advanced: bestIdx > previousIndex,
      };
    }

    return null;
  }

  private clampIndex(index: number): number {
    if (this.tokens.length === 0) return 0;
    return Math.max(0, Math.min(this.tokens.length - 1, Math.floor(index)));
  }
}
