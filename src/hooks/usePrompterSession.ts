import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { WordAligner } from '@/core/alignment/WordAligner';
import { NativeSpeechEngine } from '@/core/speech/NativeSpeechEngine';
import { SpeechManager } from '@/core/speech/SpeechManager';
import { SpeechManagerStatus } from '@/core/speech/types';
import { updateScript } from '@/db/scriptsRepo';
import { useSettings } from '@/store/SettingsContext';
import { AlignmentUpdate, ScriptToken } from '@/types';

export interface UsePrompterSessionOptions {
  scriptId: string;
  content: string;
  initialWordIndex?: number;
  coexistWithCamera?: boolean;
}

export interface PrompterSessionController {
  tokens: ScriptToken[];
  currentWordIndex: number;
  isPlaying: boolean;
  voiceSyncEnabled: boolean;
  speechStatus: SpeechManagerStatus;
  lastAlignment: AlignmentUpdate | null;
  progress: number;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  togglePlay: () => Promise<void>;
  restart: () => Promise<void>;
  jumpToWord: (index: number) => void;
  stepWords: (delta: number) => void;
  toggleVoiceSync: () => Promise<void>;
}

export function usePrompterSession({
  scriptId,
  content,
  initialWordIndex = 0,
  coexistWithCamera = false,
}: UsePrompterSessionOptions): PrompterSessionController {
  const { settings, updateReading } = useSettings();
  const { reading, general } = settings;

  const alignerRef = useRef<WordAligner | null>(null);
  if (!alignerRef.current) {
    alignerRef.current = new WordAligner(content, {
      sensitivity: general.sensitivity,
    });
  }

  const [tokens, setTokens] = useState<ScriptToken[]>(() =>
    alignerRef.current!.getTokens()
  );
  const [currentWordIndex, setCurrentWordIndex] = useState<number>(initialWordIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [lastAlignment, setLastAlignment] = useState<AlignmentUpdate | null>(null);
  const [speechStatus, setSpeechStatus] = useState<SpeechManagerStatus>({
    state: 'idle',
    isSpeaking: false,
    audioLevel: 0,
    lastError: null,
    engineName: 'Native Speech',
  });

  const speechManagerRef = useRef<SpeechManager | null>(null);
  const auxTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wasPlayingBeforeBgRef = useRef(false);
  const latestWordIndexRef = useRef(initialWordIndex);
  latestWordIndexRef.current = currentWordIndex;

  // Reload script tokens when content changes
  useEffect(() => {
    const aligner = alignerRef.current!;
    aligner.loadScript(content, initialWordIndex);
    setTokens(aligner.getTokens());
    setCurrentWordIndex(aligner.getCurrentIndex());
  }, [content, initialWordIndex]);

  // Keep aligner sensitivity & VAD pause tolerance in sync with settings
  useEffect(() => {
    alignerRef.current?.updateConfig({ sensitivity: general.sensitivity });
    speechManagerRef.current?.setPauseToleranceMs(general.pauseToleranceMs);
  }, [general.sensitivity, general.pauseToleranceMs]);

  // Instantiate SpeechManager once
  useEffect(() => {
    const engine = new NativeSpeechEngine();
    const manager = new SpeechManager(
      engine,
      {
        onTranscript: (event) => {
          const update = alignerRef.current?.processTranscript(
            event.transcript,
            event.isFinal
          );
          if (update) {
            setCurrentWordIndex(update.wordIndex);
            setLastAlignment(update);
          }
        },
        onStatusChange: (status) => {
          setSpeechStatus(status);
        },
      },
      general.pauseToleranceMs
    );
    speechManagerRef.current = manager;

    return () => {
      void manager.stop();
      if (auxTimerRef.current) {
        clearInterval(auxTimerRef.current);
        auxTimerRef.current = null;
      }
      // Persist last read position on unmount
      if (scriptId) {
        void updateScript(scriptId, { lastWordIndex: latestWordIndexRef.current });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptId]);

  const stopAuxTimer = useCallback(() => {
    if (auxTimerRef.current) {
      clearInterval(auxTimerRef.current);
      auxTimerRef.current = null;
    }
  }, []);

  const startAuxTimer = useCallback(() => {
    stopAuxTimer();
    const msPerWord = Math.max(180, Math.round(60000 / Math.max(60, reading.auxiliarySpeedWpm)));
    auxTimerRef.current = setInterval(() => {
      const aligner = alignerRef.current;
      if (!aligner) return;
      if (aligner.isFinished()) {
        stopAuxTimer();
        setIsPlaying(false);
        return;
      }
      const next = aligner.step(1);
      setCurrentWordIndex(next.wordIndex);
    }, msPerWord);
  }, [reading.auxiliarySpeedWpm, stopAuxTimer]);

  // Update auxiliary timer speed live if running in manual-scroll mode
  useEffect(() => {
    if (isPlaying && !reading.voiceSyncEnabled) {
      startAuxTimer();
    }
  }, [isPlaying, reading.voiceSyncEnabled, startAuxTimer]);

  const speechHints = useMemo(() => {
    const unique = new Set<string>();
    for (const token of tokens) {
      const word = token.raw.trim();
      if (word.length >= 4) {
        unique.add(word);
        if (unique.size >= 150) break;
      }
    }
    return Array.from(unique);
  }, [tokens]);

  const start = useCallback(async () => {
    setIsPlaying(true);
    if (reading.voiceSyncEnabled) {
      stopAuxTimer();
      await speechManagerRef.current?.start({
        language: general.language,
        interimResults: true,
        continuous: true,
        contextualStrings: speechHints,
        coexistWithCamera,
      });
    } else {
      startAuxTimer();
    }
  }, [
    coexistWithCamera,
    general.language,
    reading.voiceSyncEnabled,
    speechHints,
    startAuxTimer,
    stopAuxTimer,
  ]);

  const pause = useCallback(async () => {
    setIsPlaying(false);
    stopAuxTimer();
    await speechManagerRef.current?.pauseManual();
    if (scriptId) {
      void updateScript(scriptId, { lastWordIndex: latestWordIndexRef.current });
    }
  }, [scriptId, stopAuxTimer]);

  const togglePlay = useCallback(async () => {
    if (isPlaying) {
      await pause();
    } else {
      await start();
    }
  }, [isPlaying, pause, start]);

  const restart = useCallback(async () => {
    const update = alignerRef.current?.reset();
    if (update) {
      setCurrentWordIndex(update.wordIndex);
      setLastAlignment(update);
    }
    if (scriptId) {
      void updateScript(scriptId, { lastWordIndex: 0 });
    }
  }, [scriptId]);

  const jumpToWord = useCallback((index: number) => {
    const update = alignerRef.current?.setPosition(index);
    if (update) {
      setCurrentWordIndex(update.wordIndex);
      setLastAlignment(update);
    }
  }, []);

  const stepWords = useCallback((delta: number) => {
    const update = alignerRef.current?.step(delta);
    if (update) {
      setCurrentWordIndex(update.wordIndex);
      setLastAlignment(update);
    }
  }, []);

  const toggleVoiceSync = useCallback(async () => {
    const nextEnabled = !reading.voiceSyncEnabled;
    updateReading({ voiceSyncEnabled: nextEnabled });
    if (isPlaying) {
      if (nextEnabled) {
        stopAuxTimer();
        await speechManagerRef.current?.start({
          language: general.language,
          interimResults: true,
          continuous: true,
          contextualStrings: speechHints,
          coexistWithCamera,
        });
      } else {
        await speechManagerRef.current?.pauseManual();
        startAuxTimer();
      }
    }
  }, [
    coexistWithCamera,
    general.language,
    isPlaying,
    reading.voiceSyncEnabled,
    speechHints,
    startAuxTimer,
    stopAuxTimer,
    updateReading,
  ]);

  // Handle OS interruptions (incoming phone calls, app backgrounding) while preserving word index
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (isPlaying) {
          wasPlayingBeforeBgRef.current = true;
          void pause();
        }
      } else if (nextState === 'active') {
        if (wasPlayingBeforeBgRef.current) {
          wasPlayingBeforeBgRef.current = false;
          void start();
        }
      }
    });
    return () => sub.remove();
  }, [isPlaying, pause, start]);

  const progress = useMemo(() => {
    if (tokens.length <= 1) return 0;
    return currentWordIndex / (tokens.length - 1);
  }, [currentWordIndex, tokens.length]);

  return {
    tokens,
    currentWordIndex,
    isPlaying,
    voiceSyncEnabled: reading.voiceSyncEnabled,
    speechStatus,
    lastAlignment,
    progress,
    start,
    pause,
    togglePlay,
    restart,
    jumpToWord,
    stepWords,
    toggleVoiceSync,
  };
}
