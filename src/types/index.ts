export type ThemeMode = 'dark' | 'light';

export type OrientationPreference = 'auto' | 'portrait' | 'landscape';

export type CameraFacing = 'front' | 'back';

export type VideoQuality = '720p' | '1080p' | '4k';

export type VideoFps = 24 | 30 | 60;

export type RecognitionSensitivity = 'low' | 'balanced' | 'high';

export type FontFamilyOption = 'system' | 'sans' | 'serif' | 'mono';

export type FontWeightOption = 'regular' | 'medium' | 'bold';

export interface Script {
  id: string;
  title: string;
  content: string;
  category: string;
  wordCount: number;
  estimatedSeconds: number;
  createdAt: number;
  updatedAt: number;
  lastWordIndex: number;
  isRecorded: boolean;
}

export interface CreateScriptInput {
  title: string;
  content: string;
  category?: string;
}

export interface UpdateScriptInput {
  title?: string;
  content?: string;
  category?: string;
  lastWordIndex?: number;
  isRecorded?: boolean;
}

export interface Recording {
  id: string;
  scriptId: string | null;
  scriptTitle: string;
  fileUri: string;
  durationMs: number;
  resolution: VideoQuality;
  fps: VideoFps;
  cameraFacing: CameraFacing;
  fileSizeBytes: number;
  savedToGallery: boolean;
  createdAt: number;
}

export interface ReadingSettings {
  fontSize: number; // 20 - 72
  lineHeightMultiplier: number; // 1.15 - 2.0
  textWidthPercent: number; // 55 - 100
  horizontalMargin: number; // 8 - 64
  verticalMargin: number; // 16 - 96
  fontFamily: FontFamilyOption;
  fontWeight: FontWeightOption;
  guideLineThickness: number; // 0 - 4 px (0 = oculta, 1 = fina, 2 = média, 3-4 = grossa)
  textColor: string;
  highlightColor: string;
  highlightBgColor: string;
  backgroundColor: string;
  overlayOpacity: number; // 0.2 - 0.95 for camera overlay
  mirrorHorizontal: boolean;
  mirrorVertical: boolean;
  auxiliarySpeedWpm: number; // 80 - 260 WPM fallback / manual scroll
  countdownSeconds: 0 | 3 | 5;
  voiceSyncEnabled: boolean;
  focusLinePosition: number; // 0.25 - 0.65 (vertical anchor ratio, default 0.42)
}

export interface GeneralSettings {
  language: string; // default 'pt-BR'
  sensitivity: RecognitionSensitivity;
  pauseToleranceMs: number; // 400 - 3000 ms
  theme: ThemeMode;
  defaultOrientation: OrientationPreference;
  defaultCamera: CameraFacing;
  videoQuality: VideoQuality;
  videoFps: VideoFps;
  onboardingCompleted: boolean;
  supabaseSyncEnabled: boolean;
}

export interface AppSettings {
  reading: ReadingSettings;
  general: GeneralSettings;
}

export interface ScriptToken {
  index: number;
  raw: string;
  normalized: string;
  phonetic: string;
  paragraphIndex: number;
  lineBreakAfter: boolean;
  charStart: number;
  charEnd: number;
  isHeading?: boolean;
  isBold?: boolean;
  customColor?: string;
}

export interface AlignmentUpdate {
  wordIndex: number;
  confidence: number;
  matchedSpokenWord: string;
  strategy: 'exact' | 'fuzzy' | 'phonetic' | 'context' | 'recovery' | 'manual';
  advanced: boolean;
}

export type SpeechSessionState =
  | 'idle'
  | 'starting'
  | 'listening'
  | 'speaking'
  | 'paused_silence'
  | 'paused_manual'
  | 'reconnecting'
  | 'error'
  | 'unavailable';

export interface SpeechTranscriptEvent {
  transcript: string;
  isFinal: boolean;
  confidence: number;
  timestamp: number;
}
