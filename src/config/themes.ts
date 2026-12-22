export interface DevTheme {
  id: string;
  name: string;
  colorScheme: 'dark' | 'light';
  swatches: string[];
  vars: {
    '--theme-bg': string;
    '--theme-surface': string;
    '--theme-surface-2': string;
    '--theme-ink': string;
    '--theme-heading': string;
    '--theme-accent': string;
    '--theme-accent-hover': string;
    '--theme-accent-ink': string;
    '--theme-accent-text': string;
    '--theme-line': string;
    '--theme-bg-gradient': string;
    '--theme-grain-opacity': string;
    '--theme-status-ok': string;
    '--theme-status-warn': string;
    '--theme-status-danger': string;
    '--theme-overlay-backdrop': string;
  };
}

export const DEV_THEME_STORAGE_KEY = 'lana_dev_theme';
export const DEFAULT_DEV_THEME_ID = 'studio-dark';

export const DEV_THEMES: DevTheme[] = [
  {
    id: 'studio-dark',
    name: 'Current Studio',
    colorScheme: 'dark',
    swatches: ['#141416', '#1E1E22', '#28282E', '#F4F4F6', '#FF5C35'],
    vars: {
      '--theme-bg': '#141416',
      '--theme-surface': '#1E1E22',
      '--theme-surface-2': '#232329',
      '--theme-ink': '#F4F4F6',
      '--theme-heading': '#FFFFFF',
      '--theme-accent': '#FF5C35',
      '--theme-accent-hover': '#FF7552',
      '--theme-accent-ink': '#141416',
      '--theme-accent-text': '#FF5C35',
      '--theme-line': '#FFFFFF',
      '--theme-bg-gradient':
        'radial-gradient(ellipse 85% 55% at 18% 8%, #28282e 0%, rgba(30, 30, 35, 0.45) 45%, transparent 75%), radial-gradient(ellipse 70% 50% at 88% 92%, #232328 0%, rgba(24, 24, 28, 0.35) 50%, transparent 80%), linear-gradient(180deg, #1b1b1f 0%, #141416 55%, #111113 100%)',
      '--theme-grain-opacity': '0.065',
      '--theme-status-ok': '#34D399',
      '--theme-status-warn': '#FBBF24',
      '--theme-status-danger': '#F87171',
      '--theme-overlay-backdrop': 'rgba(0, 0, 0, 0.65)',
    },
  },
  {
    id: 'happy-kids',
    name: 'Copy of Happy Kids',
    colorScheme: 'light',
    swatches: ['#BBBBBB', '#FE5656', '#E5E5E5', '#723535', '#000000'],
    vars: {
      '--theme-bg': '#E5E5E5',
      '--theme-surface': '#F4F4F4',
      '--theme-surface-2': '#D6D6D6',
      '--theme-ink': '#1A1A1A',
      '--theme-heading': '#000000',
      '--theme-accent': '#FE5656',
      '--theme-accent-hover': '#E94444',
      '--theme-accent-ink': '#000000',
      '--theme-accent-text': '#723535',
      '--theme-line': '#000000',
      '--theme-bg-gradient':
        'radial-gradient(ellipse 85% 55% at 18% 8%, rgba(255, 255, 255, 0.6) 0%, rgba(229, 229, 229, 0.25) 45%, transparent 75%), radial-gradient(ellipse 70% 50% at 88% 92%, rgba(187, 187, 187, 0.45) 0%, rgba(114, 53, 53, 0.08) 50%, transparent 80%), linear-gradient(180deg, #EBEBEB 0%, #E5E5E5 55%, #DCDCDC 100%)',
      '--theme-grain-opacity': '0.038',
      '--theme-status-ok': '#047857',
      '--theme-status-warn': '#92400E',
      '--theme-status-danger': '#991B1B',
      '--theme-overlay-backdrop': 'rgba(0, 0, 0, 0.65)',
    },
  },
  {
    id: 'focus-indigo',
    name: 'Focus Indigo',
    colorScheme: 'light',
    swatches: ['#1E3A8A', '#F97316', '#F8FAFC', '#FFFFFF', '#0F172A'],
    vars: {
      '--theme-bg': '#F8FAFC',
      '--theme-surface': '#FFFFFF',
      '--theme-surface-2': '#E2E8F0',
      '--theme-ink': '#0F172A',
      '--theme-heading': '#1E3A8A',
      '--theme-accent': '#F97316',
      '--theme-accent-hover': '#EA580C',
      '--theme-accent-ink': '#0F172A',
      '--theme-accent-text': '#1E3A8A',
      '--theme-line': '#0F172A',
      '--theme-bg-gradient':
        'radial-gradient(ellipse 85% 55% at 16% 6%, rgba(30, 58, 138, 0.06) 0%, rgba(248, 250, 252, 0.4) 48%, transparent 78%), radial-gradient(ellipse 70% 50% at 88% 92%, rgba(249, 115, 22, 0.04) 0%, transparent 75%), linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 55%, #F1F5F9 100%)',
      '--theme-grain-opacity': '0.025',
      '--theme-status-ok': '#059669',
      '--theme-status-warn': '#B45309',
      '--theme-status-danger': '#DC2626',
      '--theme-overlay-backdrop': 'rgba(15, 23, 42, 0.85)',
    },
  },
];

export function applyDevTheme(themeId: string): DevTheme {
  const theme =
    DEV_THEMES.find((item) => item.id === themeId) ?? DEV_THEMES[0];
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = theme.id;
    root.style.colorScheme = theme.colorScheme;
    for (const [prop, value] of Object.entries(theme.vars)) {
      root.style.setProperty(prop, value);
    }
  }
  return theme;
}
