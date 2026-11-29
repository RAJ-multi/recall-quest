import type { AppTheme, AccentColor, LayoutDensity } from '../types/settings.ts';

export interface AccentThemeDef {
  primary: string;
  hover: string;
  light: string;
  soft: string;
  glow: string;
  borderAccent: string;
  borderAccentGlow: string;
}

export const ACCENT_PALETTES: Record<AccentColor, AccentThemeDef> = {
  violet: {
    primary: '#8b5cf6',
    hover: '#7c3aed',
    light: '#a78bfa',
    soft: 'rgba(139, 92, 246, 0.15)',
    glow: 'rgba(139, 92, 246, 0.28)',
    borderAccent: 'rgba(139, 92, 246, 0.35)',
    borderAccentGlow: 'rgba(139, 92, 246, 0.6)',
  },
  emerald: {
    primary: '#10b981',
    hover: '#059669',
    light: '#34d399',
    soft: 'rgba(16, 185, 129, 0.15)',
    glow: 'rgba(16, 185, 129, 0.28)',
    borderAccent: 'rgba(16, 185, 129, 0.35)',
    borderAccentGlow: 'rgba(16, 185, 129, 0.6)',
  },
  cyan: {
    primary: '#06b6d4',
    hover: '#0891b2',
    light: '#22d3ee',
    soft: 'rgba(6, 182, 212, 0.15)',
    glow: 'rgba(6, 182, 212, 0.28)',
    borderAccent: 'rgba(6, 182, 212, 0.35)',
    borderAccentGlow: 'rgba(6, 182, 212, 0.6)',
  },
  amber: {
    primary: '#f59e0b',
    hover: '#d97706',
    light: '#fbbf24',
    soft: 'rgba(245, 158, 11, 0.15)',
    glow: 'rgba(245, 158, 11, 0.28)',
    borderAccent: 'rgba(245, 158, 11, 0.35)',
    borderAccentGlow: 'rgba(245, 158, 11, 0.6)',
  },
  rose: {
    primary: '#f43f5e',
    hover: '#e11d48',
    light: '#fb7185',
    soft: 'rgba(244, 63, 94, 0.15)',
    glow: 'rgba(244, 63, 94, 0.28)',
    borderAccent: 'rgba(244, 63, 94, 0.35)',
    borderAccentGlow: 'rgba(244, 63, 94, 0.6)',
  },
};

/**
 * Resolves whether dark or light mode should be active.
 */
export function resolveEffectiveTheme(theme: AppTheme): 'dark' | 'light' {
  if (theme === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }
  return theme;
}

/**
 * Applies theme, accent color, density, and reduced motion attributes to DOM root.
 */
export function applyThemeToDocument(
  theme: AppTheme,
  accent: AccentColor,
  density: LayoutDensity,
  reducedMotion: boolean
): () => void {
  if (typeof document === 'undefined') return () => {};

  const root = document.documentElement;
  const effectiveTheme = resolveEffectiveTheme(theme);

  // Set dataset attributes
  root.setAttribute('data-theme', effectiveTheme);
  root.setAttribute('data-accent', accent);
  root.setAttribute('data-density', density);

  if (reducedMotion) {
    root.setAttribute('data-reduced-motion', 'true');
  } else {
    root.removeAttribute('data-reduced-motion');
  }

  // Set CSS variables for accent color dynamically
  const palette = ACCENT_PALETTES[accent] || ACCENT_PALETTES.violet;
  root.style.setProperty('--violet-primary', palette.primary);
  root.style.setProperty('--violet-hover', palette.hover);
  root.style.setProperty('--violet-light', palette.light);
  root.style.setProperty('--violet-soft', palette.soft);
  root.style.setProperty('--violet-glow', palette.glow);
  root.style.setProperty('--border-accent', palette.borderAccent);
  root.style.setProperty('--border-accent-glow', palette.borderAccentGlow);

  // If theme is 'system', listen for system theme changes and update
  if (theme === 'system' && window.matchMedia) {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => {
      root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    };
    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }

  return () => {};
}
