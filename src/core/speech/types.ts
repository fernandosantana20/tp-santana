import { SpeechSessionState, SpeechTranscriptEvent } from '@/types';

export interface SpeechStartOptions {
  language: string;
  interimResults: boolean;
  continuous: boolean;
  /** Words from the active script to bias native speech recognition accuracy. */
  contextualStrings?: string[];
  /** True when recording video simultaneously to avoid audio session conflicts. */
  coexistWithCamera?: boolean;
}

export interface SpeechEngineCallbacks {
  onTranscript: (event: SpeechTranscriptEvent) => void;
  onVolumeChange?: (normalizedVolume: number, rawDb?: number) => void;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
  onSessionEnd?: () => void;
  onError?: (code: string, message: string, recoverable: boolean) => void;
}

/**
 * Engine abstraction layer allowing the underlying speech recognition provider
 * (Apple Speech Framework, Android SpeechRecognizer, Whisper on-device, etc.)
 * to be replaced without changing any UI or alignment logic.
 */
export interface ISpeechRecognitionEngine {
  readonly name: string;
  isAvailable(): Promise<boolean>;
  requestPermissions(): Promise<boolean>;
  hasPermissions(): Promise<boolean>;
  start(options: SpeechStartOptions, callbacks: SpeechEngineCallbacks): Promise<void>;
  stop(): Promise<void>;
  abort(): Promise<void>;
}

export interface SpeechManagerStatus {
  state: SpeechSessionState;
  isSpeaking: boolean;
  audioLevel: number; // 0..1 normalized meter for visual feedback only
  lastError: string | null;
  engineName: string;
}
