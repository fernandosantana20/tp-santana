import { Platform } from 'react-native';
import { FontFamilyOption, ThemeMode } from '@/types';

export interface ColorPalette {
  bg: string;
  bgElevated: string;
  bgSurface: string;
  bgSubtle: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  accent: string;
  record: string;
  success: string;
  warning: string;
  danger: string;
  overlay: string;
  tabBar: string;
}

export const darkPalette: ColorPalette = {
  bg: '#090B10',
  bgElevated: '#11141D',
  bgSurface: '#181C28',
  bgSubtle: '#202636',
  border: '#252B3B',
  borderStrong: '#343D54',
  text: '#F5F7FA',
  textSecondary: '#A8B2C8',
  textMuted: '#6C768F',
  primary: '#3B82F6',
  primaryText: '#FFFFFF',
  accent: '#22D3EE',
  record: '#EF4444',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#F43F5E',
  overlay: 'rgba(9, 11, 16, 0.78)',
  tabBar: '#0D1017',
};

export const lightPalette: ColorPalette = {
  bg: '#F4F6FA',
  bgElevated: '#FFFFFF',
  bgSurface: '#EDF0F7',
  bgSubtle: '#E2E7F2',
  border: '#D6DCE8',
  borderStrong: '#BCC6DA',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#2563EB',
  primaryText: '#FFFFFF',
  accent: '#0891B2',
  record: '#DC2626',
  success: '#059669',
  warning: '#D97706',
  danger: '#E11D48',
  overlay: 'rgba(15, 23, 42, 0.65)',
  tabBar: '#FFFFFF',
};

export const getPalette = (mode: ThemeMode): ColorPalette =>
  mode === 'dark' ? darkPalette : lightPalette;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  xxl: 40,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  full: 999,
} as const;

export const PROMPTER_COLOR_PRESETS = [
  {
    id: 'studio-black',
    label: 'Estúdio Preto',
    backgroundColor: '#000000',
    textColor: '#F8FAFC',
    highlightColor: '#38BDF8',
    highlightBgColor: 'rgba(56, 189, 248, 0.22)',
  },
  {
    id: 'obsidian-amber',
    label: 'Cinema Âmbar',
    backgroundColor: '#0A0B0F',
    textColor: '#F1F5F9',
    highlightColor: '#FBBF24',
    highlightBgColor: 'rgba(251, 191, 36, 0.20)',
  },
  {
    id: 'paper-white',
    label: 'Papel Claro',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    highlightColor: '#2563EB',
    highlightBgColor: 'rgba(37, 99, 235, 0.16)',
  },
  {
    id: 'emerald-dark',
    label: 'Foco Esmeralda',
    backgroundColor: '#07110E',
    textColor: '#ECFDF5',
    highlightColor: '#34D399',
    highlightBgColor: 'rgba(52, 211, 153, 0.22)',
  },
  {
    id: 'sepia-warm',
    label: 'Sépia Suave',
    backgroundColor: '#1C1917',
    textColor: '#F5F0E6',
    highlightColor: '#FB923C',
    highlightBgColor: 'rgba(251, 146, 60, 0.22)',
  },
  {
    id: 'navy-pro',
    label: 'Azul Broadcast',
    backgroundColor: '#0B132B',
    textColor: '#F8FAFC',
    highlightColor: '#22D3EE',
    highlightBgColor: 'rgba(34, 211, 238, 0.22)',
  },
] as const;

export const SUPPORTED_LANGUAGES = [
  { code: 'pt-BR', label: 'Português (Brasil)' },
  { code: 'pt-PT', label: 'Português (Portugal)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'es-ES', label: 'Español (España)' },
  { code: 'es-MX', label: 'Español (Latinoamérica)' },
  { code: 'fr-FR', label: 'Français' },
] as const;

export const DEFAULT_CATEGORIES = [
  'Geral',
  'YouTube',
  'Reels / Shorts',
  'Aulas',
  'Apresentações',
  'Comercial',
  'Podcast',
] as const;

export function resolveFontFamily(option: FontFamilyOption): string | undefined {
  switch (option) {
    case 'serif':
      return Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });
    case 'mono':
      return Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
    case 'sans':
      return Platform.select({ ios: 'Helvetica Neue', android: 'sans-serif', default: 'sans-serif' });
    case 'system':
    default:
      return undefined;
  }
}
