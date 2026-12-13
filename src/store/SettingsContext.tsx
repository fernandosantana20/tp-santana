import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  saveAppSettings,
} from '@/db/settingsRepo';
import { ThemeProvider } from '@/theme/ThemeContext';
import { AppSettings, GeneralSettings, ReadingSettings } from '@/types';

interface SettingsContextValue {
  settings: AppSettings;
  loaded: boolean;
  updateReading: (partial: Partial<ReadingSettings>) => void;
  updateGeneral: (partial: Partial<GeneralSettings>) => void;
  resetReadingSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_APP_SETTINGS,
  loaded: false,
  updateReading: () => {},
  updateGeneral: () => {},
  resetReadingSettings: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    loadAppSettings()
      .then((saved) => {
        if (active) {
          setSettings(saved);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: AppSettings) => {
    void saveAppSettings(next).catch(() => {
      // Prevent unhandled promise rejection if storage is temporarily busy
    });
  }, []);

  const updateReading = useCallback(
    (partial: Partial<ReadingSettings>) => {
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          reading: { ...prev.reading, ...partial },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const updateGeneral = useCallback(
    (partial: Partial<GeneralSettings>) => {
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          general: { ...prev.general, ...partial },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetReadingSettings = useCallback(() => {
    setSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        reading: DEFAULT_APP_SETTINGS.reading,
      };
      persist(next);
      return next;
    });
  }, [persist]);

  return (
    <SettingsContext.Provider
      value={{ settings, loaded, updateReading, updateGeneral, resetReadingSettings }}
    >
      <ThemeProvider mode={settings.general.theme}>{children}</ThemeProvider>
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
