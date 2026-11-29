import { AppSettings, GeneralSettings, ReadingSettings } from '@/types';
import { getDatabase } from './database';

export const DEFAULT_READING_SETTINGS: ReadingSettings = {
  fontSize: 38,
  lineHeightMultiplier: 1.45,
  textWidthPercent: 92,
  horizontalMargin: 20,
  verticalMargin: 32,
  fontFamily: 'system',
  fontWeight: 'medium',
  guideLineThickness: 1,
  textColor: '#F8FAFC',
  highlightColor: '#38BDF8',
  highlightBgColor: 'rgba(56, 189, 248, 0.22)',
  backgroundColor: '#000000',
  overlayOpacity: 0.62,
  mirrorHorizontal: false,
  mirrorVertical: false,
  auxiliarySpeedWpm: 135,
  countdownSeconds: 3,
  voiceSyncEnabled: true,
  focusLinePosition: 0.2,
};

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  language: 'pt-BR',
  sensitivity: 'balanced',
  pauseToleranceMs: 1100,
  theme: 'dark',
  defaultOrientation: 'auto',
  defaultCamera: 'front',
  videoQuality: '1080p',
  videoFps: 30,
  onboardingCompleted: false,
  supabaseSyncEnabled: false,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  reading: DEFAULT_READING_SETTINGS,
  general: DEFAULT_GENERAL_SETTINGS,
};

const SETTINGS_KEY = 'app_settings_v1';

export async function loadAppSettings(): Promise<AppSettings> {
  try {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = ?`,
      SETTINGS_KEY
    );
    if (!row?.value) return DEFAULT_APP_SETTINGS;

    const parsed = JSON.parse(row.value) as Partial<AppSettings>;
    return {
      reading: { ...DEFAULT_READING_SETTINGS, ...(parsed.reading ?? {}) },
      general: { ...DEFAULT_GENERAL_SETTINGS, ...(parsed.general ?? {}) },
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`,
    SETTINGS_KEY,
    JSON.stringify(settings)
  );
}
