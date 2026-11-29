import { SpeechSessionState, SpeechTranscriptEvent } from '@/types';
import {
  ISpeechRecognitionEngine,
  SpeechManagerStatus,
  SpeechStartOptions,
} from './types';
import { VoiceActivityDetector } from './vad';

export interface SpeechManagerListeners {
  onTranscript: (event: SpeechTranscriptEvent) => void;
  onStatusChange: (status: SpeechManagerStatus) => void;
}

/**
 * Coordinates the swappable ISpeechRecognitionEngine with VoiceActivityDetector (VAD),
 * automatic session renewal (to overcome iOS/Android ~60s recognition limits),
 * silence pause detection, and graceful recovery from transient errors.
 */
export class SpeechManager {
  private engine: ISpeechRecognitionEngine;
  private vad: VoiceActivityDetector;
  private listeners: SpeechManagerListeners;

  private shouldBeRunning = false;
  private lastOptions: SpeechStartOptions | null = null;
  private state: SpeechSessionState = 'idle';
  private lastError: string | null = null;
  private audioLevel = 0;
  private isSpeaking = false;

  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private silencePollTimer: ReturnType<typeof setInterval> | null = null;
  private consecutiveRestarts = 0;
  private sessionGeneration = 0;

  constructor(
    engine: ISpeechRecognitionEngine,
    listeners: SpeechManagerListeners,
    pauseToleranceMs = 1100
  ) {
    this.engine = engine;
    this.listeners = listeners;
    this.vad = new VoiceActivityDetector({ pauseToleranceMs });
  }

  public setPauseToleranceMs(ms: number): void {
    this.vad.updateConfig({ pauseToleranceMs: ms });
  }

  public getStatus(): SpeechManagerStatus {
    return {
      state: this.state,
      isSpeaking: this.isSpeaking,
      audioLevel: this.audioLevel,
      lastError: this.lastError,
      engineName: this.engine.name,
    };
  }

  public async isAvailable(): Promise<boolean> {
    return this.engine.isAvailable();
  }

  public async start(options: SpeechStartOptions): Promise<boolean> {
    this.clearTimers();
    this.lastOptions = options;
    this.lastError = null;
    this.consecutiveRestarts = 0;

    const available = await this.engine.isAvailable();
    if (!available) {
      this.setState('unavailable', 'Reconhecimento de fala indisponível neste dispositivo.');
      return false;
    }

    const granted = (await this.engine.hasPermissions()) || (await this.engine.requestPermissions());
    if (!granted) {
      this.setState('error', 'Permissão de microfone ou reconhecimento de fala negada.');
      return false;
    }

    this.shouldBeRunning = true;
    this.vad.reset(Date.now());
    this.setState('starting');
    await this.launchEngineSession();
    this.startSilenceMonitor();
    return true;
  }

  public async pauseManual(): Promise<void> {
    this.shouldBeRunning = false;
    this.sessionGeneration++;
    this.clearTimers();
    await this.engine.stop();
    this.isSpeaking = false;
    this.audioLevel = 0;
    this.setState('paused_manual');
  }

  public async stop(): Promise<void> {
    this.shouldBeRunning = false;
    this.sessionGeneration++;
    this.clearTimers();
    await this.engine.abort();
    this.isSpeaking = false;
    this.audioLevel = 0;
    this.setState('idle');
  }

  private async launchEngineSession(): Promise<void> {
    if (!this.shouldBeRunning || !this.lastOptions) return;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    const gen = ++this.sessionGeneration;

    try {
      await this.engine.start(this.lastOptions, {
        onTranscript: (event) => {
          if (gen !== this.sessionGeneration || !this.shouldBeRunning) return;
          this.consecutiveRestarts = 0;
          const vadState = this.vad.notifySpeechTranscript(event.timestamp);
          this.isSpeaking = vadState.isSpeaking;
          if (this.state !== 'speaking') {
            this.setState('speaking');
          }
          this.listeners.onTranscript(event);
        },
        onVolumeChange: (normalized) => {
          if (gen !== this.sessionGeneration || !this.shouldBeRunning) return;
          const vadState = this.vad.pushAudioLevel(normalized, Date.now());
          this.audioLevel = vadState.audioLevel;
          this.isSpeaking = vadState.isSpeaking;
          if (vadState.isSpeaking && this.state === 'paused_silence') {
            this.setState('speaking');
          } else {
            this.emitStatus();
          }
        },
        onSpeechStart: () => {
          if (gen !== this.sessionGeneration || !this.shouldBeRunning) return;
          this.vad.notifySpeechTranscript(Date.now());
          this.isSpeaking = true;
          this.setState('speaking');
        },
        onSpeechEnd: () => {
          // Wait for pauseToleranceMs via silence monitor before marking paused_silence
        },
        onSessionEnd: () => {
          if (gen !== this.sessionGeneration || !this.shouldBeRunning) return;
          this.scheduleRestart(220);
        },
        onError: (code, message, recoverable) => {
          if (gen !== this.sessionGeneration || !this.shouldBeRunning) return;
          if (code === 'no-speech' || code === 'speech-timeout') {
            // Normal during pauses — silently renew recognition session
            this.setState('paused_silence');
            this.scheduleRestart(260);
            return;
          }
          if (recoverable && this.consecutiveRestarts < 6) {
            this.setState('reconnecting', message);
            const backoff = Math.min(2500, 350 * Math.pow(1.5, this.consecutiveRestarts));
            this.scheduleRestart(backoff);
          } else {
            this.shouldBeRunning = false;
            this.clearTimers();
            this.setState('error', message);
          }
        },
      });

      if (this.shouldBeRunning && this.state === 'starting') {
        this.setState('listening');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao iniciar reconhecimento de fala.';
      this.shouldBeRunning = false;
      this.clearTimers();
      this.setState('error', msg);
    }
  }

  private scheduleRestart(delayMs: number): void {
    if (!this.shouldBeRunning) return;
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.consecutiveRestarts++;
    this.restartTimer = setTimeout(() => {
      if (this.shouldBeRunning) {
        void this.launchEngineSession();
      }
    }, delayMs);
  }

  private startSilenceMonitor(): void {
    if (this.silencePollTimer) clearInterval(this.silencePollTimer);
    this.silencePollTimer = setInterval(() => {
      if (!this.shouldBeRunning) return;
      const vadState = this.vad.evaluate(Date.now());
      if (vadState.isPausedBySilence && this.state === 'speaking') {
        this.isSpeaking = false;
        this.setState('paused_silence');
      }
    }, 250);
  }

  private clearTimers(): void {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.silencePollTimer) {
      clearInterval(this.silencePollTimer);
      this.silencePollTimer = null;
    }
  }

  private setState(next: SpeechSessionState, errorMessage: string | null = null): void {
    this.state = next;
    this.lastError = errorMessage;
    this.emitStatus();
  }

  private emitStatus(): void {
    this.listeners.onStatusChange(this.getStatus());
  }
}
