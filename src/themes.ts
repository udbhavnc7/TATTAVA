export type ThemeId =
  | 'obsidian'
  | 'parchment'
  | 'midnight'
  | 'sage'
  | 'espresso'
  | 'nordic';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  mode: 'dark' | 'light';
  swatches: [string, string, string]; // [bg, surface, accent]
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    tagline: 'Charcoal & brass',
    mode: 'dark',
    swatches: ['#0c0c0f', '#151519', '#d4b477'],
  },
  {
    id: 'parchment',
    name: 'Parchment',
    tagline: 'Warm cotton paper',
    mode: 'light',
    swatches: ['#f6f2ea', '#fffdf8', '#986f2c'],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    tagline: 'Library navy & gold',
    mode: 'dark',
    swatches: ['#0b1220', '#121c30', '#e0be7c'],
  },
  {
    id: 'sage',
    name: 'Sage',
    tagline: 'Botanical mist',
    mode: 'light',
    swatches: ['#eef3ee', '#fafcf9', '#32664e'],
  },
  {
    id: 'espresso',
    name: 'Espresso',
    tagline: 'Walnut & copper',
    mode: 'dark',
    swatches: ['#15100d', '#201813', '#da9b68'],
  },
  {
    id: 'nordic',
    name: 'Nordic',
    tagline: 'Crisp slate & cobalt',
    mode: 'light',
    swatches: ['#f1f4f8', '#ffffff', '#2d5c9a'],
  },
];

export function isLightTheme(id: ThemeId): boolean {
  return THEMES.find((t) => t.id === id)?.mode === 'light';
}

export function resolveInitialTheme(): ThemeId {
  if (typeof window === 'undefined') return 'obsidian';
  const stored = localStorage.getItem('tattva-theme') || localStorage.getItem('theme');
  if (stored === 'dark') return 'obsidian';
  if (stored === 'light') return 'parchment';
  if (THEMES.some((t) => t.id === stored)) return stored as ThemeId;
  return 'obsidian';
}
