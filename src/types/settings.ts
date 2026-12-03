import type { GameMode } from './game.ts';
import { DEFAULT_LANGUAGE, type Language } from '../i18n/languages.ts';

export type AppTheme = 'dark' | 'light' | 'system';
export type AccentColor = 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan';
export type LayoutDensity = 'comfortable' | 'compact';

export interface AppSettings {
  version: 1;
  language: Language;

  // Appearance
  theme: AppTheme;
  accentColor: AccentColor;
  density: LayoutDensity;
  liquidGlass: boolean;

  // Study Preferences
  defaultGameMode: GameMode;
  defaultSprintDurationMinutes: number; // 5, 10, 15, 25, 30
  dailyGoalMinutes: number; // e.g. 15, 30, 45, 60
  defaultMemorizeSeconds: number; // 3, 5, 8, 10, 15

  // Audio & Accessibility
  soundEffectsEnabled: boolean;
  reducedMotion: boolean;

  // Metadata
  updatedAt: string;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  version: 1,
  language: DEFAULT_LANGUAGE,
  theme: 'dark',
  accentColor: 'violet',
  density: 'comfortable',
  liquidGlass: false,
  defaultGameMode: 'code',
  defaultSprintDurationMinutes: 15,
  dailyGoalMinutes: 30,
  defaultMemorizeSeconds: 5,
  soundEffectsEnabled: true,
  reducedMotion: false,
  updatedAt: new Date(0).toISOString(),
};
