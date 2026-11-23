/**
 * Voice Activity Detection (VAD) module that complements native speech recognition.
 *
 * Important: VAD NEVER scrolls the script on its own — scrolling is driven exclusively
 * by word alignment. VAD distinguishes active speech vs. natural breaths vs. genuine pauses,
 * ensuring the UI clearly freezes during silence and resumes immediately when speech returns.
 */
export interface VadConfig {
  /** Minimum pause duration (ms) before declaring silence (ignores short breaths). */
  pauseToleranceMs: number;
  /** Normalized energy threshold [0..1] to trigger speech onset. */
  speechThreshold: number;
  /** Lower threshold [0..1] for hysteresis release. */
  silenceThreshold: number;
}

export interface VadState {
  isSpeaking: boolean;
  isPausedBySilence: boolean;
  audioLevel: number;
  silenceDurationMs: number;
}

export class VoiceActivityDetector {
  private config: VadConfig;
  private noiseFloor = 0.08;
  private smoothedLevel = 0;
  private speaking = false;
  private lastVoiceActivityTs = 0;
  private lastTranscriptTs = 0;

  constructor(config?: Partial<VadConfig>) {
    this.config = {
      pauseToleranceMs: config?.pauseToleranceMs ?? 1100,
      speechThreshold: config?.speechThreshold ?? 0.22,
      silenceThreshold: config?.silenceThreshold ?? 0.14,
    };
  }

  public updateConfig(partial: Partial<VadConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  public reset(now = Date.now()): void {
    this.smoothedLevel = 0;
    this.speaking = false;
    this.lastVoiceActivityTs = now;
    this.lastTranscriptTs = now;
  }

  /**
   * Feeds a normalized microphone level [0..1] from native volume events.
   */
  public pushAudioLevel(level: number, now = Date.now()): VadState {
    const clamped = Math.max(0, Math.min(1, level));
    // Exponential smoothing for responsive meter without jitter
    this.smoothedLevel = this.smoothedLevel * 0.65 + clamped * 0.35;

    // Slowly adapt ambient noise floor when not speaking
    if (!this.speaking) {
      this.noiseFloor = this.noiseFloor * 0.96 + clamped * 0.04;
      this.noiseFloor = Math.max(0.02, Math.min(0.25, this.noiseFloor));
    }

    const dynamicOnset = Math.max(this.config.speechThreshold, this.noiseFloor + 0.12);
    const dynamicRelease = Math.max(this.config.silenceThreshold, this.noiseFloor + 0.06);

    if (!this.speaking && this.smoothedLevel >= dynamicOnset) {
      this.speaking = true;
      this.lastVoiceActivityTs = now;
    } else if (this.speaking && this.smoothedLevel >= dynamicRelease) {
      this.lastVoiceActivityTs = now;
    } else if (this.speaking && this.smoothedLevel < dynamicRelease) {
      // Only transition to non-speaking once silence exceeds a short hang-time (250ms)
      if (now - this.lastVoiceActivityTs >= 250) {
        this.speaking = false;
      }
    }

    return this.evaluate(now);
  }

  /**
   * Called whenever the speech recognizer produces a new word/transcript,
   * which is the strongest possible proof of active speech even on devices
   * that do not emit granular volume callbacks.
   */
  public notifySpeechTranscript(now = Date.now()): VadState {
    this.speaking = true;
    this.lastVoiceActivityTs = now;
    this.lastTranscriptTs = now;
    return this.evaluate(now);
  }

  public evaluate(now = Date.now()): VadState {
    const lastActive = Math.max(this.lastVoiceActivityTs, this.lastTranscriptTs);
    const silenceDurationMs = Math.max(0, now - lastActive);
    const isPausedBySilence = silenceDurationMs >= this.config.pauseToleranceMs;

    if (isPausedBySilence) {
      this.speaking = false;
    }

    return {
      isSpeaking: this.speaking && !isPausedBySilence,
      isPausedBySilence,
      audioLevel: Number(this.smoothedLevel.toFixed(3)),
      silenceDurationMs,
    };
  }
}
