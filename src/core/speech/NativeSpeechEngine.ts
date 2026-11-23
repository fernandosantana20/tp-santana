import { Platform } from 'react-native';
import {
  ExpoSpeechRecognitionModule,
  type ExpoSpeechRecognitionErrorEvent,
  type ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';
import {
  ISpeechRecognitionEngine,
  SpeechEngineCallbacks,
  SpeechStartOptions,
} from './types';

type Subscription = { remove: () => void };

const RECOVERABLE_ERRORS = new Set([
  'no-speech',
  'speech-timeout',
  'network',
  'busy',
  'aborted',
  'client',
]);

/**
 * Concrete speech engine backed by Apple Speech Framework (iOS)
 * and Android SpeechRecognizer (Android) via expo-speech-recognition.
 */
export class NativeSpeechEngine implements ISpeechRecognitionEngine {
  public readonly name =
    Platform.OS === 'ios'
      ? 'Apple Speech Framework'
      : Platform.OS === 'android'
        ? 'Android SpeechRecognizer'
        : 'Native Speech Engine';

  private subscriptions: Subscription[] = [];
  private active = false;

  public async isAvailable(): Promise<boolean> {
    try {
      return ExpoSpeechRecognitionModule.isRecognitionAvailable();
    } catch {
      return false;
    }
  }

  public async hasPermissions(): Promise<boolean> {
    try {
      const res = await ExpoSpeechRecognitionModule.getPermissionsAsync();
      return res.granted;
    } catch {
      return false;
    }
  }

  public async requestPermissions(): Promise<boolean> {
    try {
      const res = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      return res.granted;
    } catch {
      return false;
    }
  }

  public async start(
    options: SpeechStartOptions,
    callbacks: SpeechEngineCallbacks
  ): Promise<void> {
    this.cleanupListeners();

    const subResult = ExpoSpeechRecognitionModule.addListener(
      'result',
      (event: ExpoSpeechRecognitionResultEvent) => {
        const primary = event.results[0];
        if (!primary) return;
        callbacks.onTranscript({
          transcript: primary.transcript ?? '',
          isFinal: Boolean(event.isFinal),
          confidence: primary.confidence ?? 0,
          timestamp: Date.now(),
        });
      }
    );

    const subVolume = ExpoSpeechRecognitionModule.addListener(
      'volumechange',
      (event: { value: number }) => {
        // expo-speech-recognition emits value roughly in [-2, 10]
        const raw = typeof event.value === 'number' ? event.value : -2;
        const normalized = Math.max(0, Math.min(1, (raw + 2) / 12));
        callbacks.onVolumeChange?.(normalized, raw);
      }
    );

    const subSpeechStart = ExpoSpeechRecognitionModule.addListener('speechstart', () => {
      callbacks.onSpeechStart?.();
    });

    const subSpeechEnd = ExpoSpeechRecognitionModule.addListener('speechend', () => {
      callbacks.onSpeechEnd?.();
    });

    const subEnd = ExpoSpeechRecognitionModule.addListener('end', () => {
      this.active = false;
      callbacks.onSessionEnd?.();
    });

    const subError = ExpoSpeechRecognitionModule.addListener(
      'error',
      (event: ExpoSpeechRecognitionErrorEvent) => {
        const recoverable = RECOVERABLE_ERRORS.has(event.error);
        callbacks.onError?.(
          event.error,
          event.message || `Erro no reconhecimento (${event.error})`,
          recoverable
        );
      }
    );

    this.subscriptions = [
      subResult,
      subVolume,
      subSpeechStart,
      subSpeechEnd,
      subEnd,
      subError,
    ];

    // Prefer on-device recognition when supported for lower latency and offline privacy,
    // without forcing failure if the device lacks an offline pack.
    let supportsOnDevice = false;
    try {
      supportsOnDevice = ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
    } catch {
      supportsOnDevice = false;
    }

    // Deduplicate and cap contextual strings to avoid native payload limits
    const hints = options.contextualStrings
      ? Array.from(new Set(options.contextualStrings.filter((w) => w.length >= 4))).slice(0, 80)
      : undefined;

    this.active = true;
    ExpoSpeechRecognitionModule.start({
      lang: options.language || 'pt-BR',
      interimResults: options.interimResults,
      continuous: options.continuous,
      maxAlternatives: 1,
      requiresOnDeviceRecognition: false,
      addsPunctuation: false,
      contextualStrings: hints,
      iosTaskHint: 'dictation',
      iosCategory: options.coexistWithCamera
        ? {
            category: 'playAndRecord',
            categoryOptions: ['defaultToSpeaker', 'allowBluetooth', 'mixWithOthers'],
            mode: 'videoRecording',
          }
        : {
            category: 'playAndRecord',
            categoryOptions: ['defaultToSpeaker', 'allowBluetooth'],
            mode: 'measurement',
          },
      volumeChangeEventOptions: {
        enabled: true,
        intervalMillis: 120,
      },
      androidIntentOptions: {
        EXTRA_LANGUAGE_MODEL: 'free_form',
        EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 5000,
        EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 4000,
        EXTRA_PREFER_OFFLINE: supportsOnDevice,
      },
    });
  }

  public async stop(): Promise<void> {
    this.active = false;
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      // Ignore if already stopped
    }
    this.cleanupListeners();
  }

  public async abort(): Promise<void> {
    this.active = false;
    try {
      ExpoSpeechRecognitionModule.abort();
    } catch {
      // Ignore if already stopped
    }
    this.cleanupListeners();
  }

  private cleanupListeners(): void {
    for (const sub of this.subscriptions) {
      try {
        sub.remove();
      } catch {
        // Ignore
      }
    }
    this.subscriptions = [];
  }
}
