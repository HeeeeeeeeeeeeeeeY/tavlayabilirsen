export type ThemeId =
  | 'emerald'
  | 'wood'
  | 'whiskey'
  | 'cowboy'
  | 'space'
  | 'anime'
  | 'turkish'
  | 'pixel';

export interface ThemeBoardColors {
  frameBg: string;
  frameBorder: string;
  feltBg: string;
  lightSquare: string;
  darkSquare: string;
  pointA: string;
  pointB: string;
  pieceLightBg: string;
  pieceLightBorder: string;
  pieceDarkBg: string;
  pieceDarkBorder: string;
  accent: string;
  highlight: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  badge: string;
  themeColor: string;
  swatches: [string, string, string, string];
  fontDisplay: string;
  fontBody: string;
  isPixel?: boolean;
  isAnime?: boolean;
  board: ThemeBoardColors;
}

export const DEFAULT_THEME_ID: ThemeId = 'emerald';

export const THEMES: ThemeDefinition[] = [
  {
    id: 'emerald',
    name: 'Zümrüt Klasik',
    shortName: 'Zümrüt',
    tagline: 'Klasik Salon & Altın Vurgu',
    description: 'Zümrüt yeşili keçe masa, sıcak ceviz çerçeve ve zamansız altın detaylar.',
    badge: 'Klasik',
    themeColor: '#064e3b',
    swatches: ['#064e3b', '#0f172a', '#fbbf24', '#f8fafc'],
    fontDisplay: 'ui-sans-serif, system-ui, sans-serif',
    fontBody: 'ui-sans-serif, system-ui, sans-serif',
    board: {
      frameBg: '#472814',
      frameBorder: '#854d0e',
      feltBg: '#064e3b',
      lightSquare: '#ecdec3',
      darkSquare: '#7c5132',
      pointA: '#991b1b',
      pointB: '#d6c3a5',
      pieceLightBg: '#faf5e8',
      pieceLightBorder: '#b45309',
      pieceDarkBg: '#1e293b',
      pieceDarkBorder: '#64748b',
      accent: '#10b981',
      highlight: '#fbbf24',
    },
  },
  {
    id: 'wood',
    name: 'Ahşap Atölye',
    shortName: 'Ahşap',
    tagline: 'Ceviz, Sedir & Pirinç İşçilik',
    description: 'El işçiliği ceviz damarları, fırçalanmış pirinç çerçeveler ve sıcak krem parşömen.',
    badge: 'Zanaat',
    themeColor: '#2c1810',
    swatches: ['#4a2c1a', '#a47148', '#d4a373', '#f5ebe0'],
    fontDisplay: '"Playfair Display", Georgia, serif',
    fontBody: 'ui-sans-serif, system-ui, sans-serif',
    board: {
      frameBg: '#3b2112',
      frameBorder: '#b08968',
      feltBg: '#58341e',
      lightSquare: '#e6ccb2',
      darkSquare: '#7f4f24',
      pointA: '#6f1d1b',
      pointB: '#ddb892',
      pieceLightBg: '#f5ebe0',
      pieceLightBorder: '#b08968',
      pieceDarkBg: '#2b1911',
      pieceDarkBorder: '#9c6644',
      accent: '#d4a373',
      highlight: '#f59e0b',
    },
  },
  {
    id: 'whiskey',
    name: 'Puro & Viski',
    shortName: 'Puro & Viski',
    tagline: 'Maun, Kehribar & Art Deco',
    description: 'Tütsülenmiş meşe, koyu maun deri, bakır-kehribar parıltı ve centilmen kulübü atmosferi.',
    badge: 'Lounge',
    themeColor: '#1a0f0a',
    swatches: ['#1f110b', '#78350f', '#d97706', '#fde68a'],
    fontDisplay: '"Cinzel", "Playfair Display", Georgia, serif',
    fontBody: 'ui-sans-serif, system-ui, sans-serif',
    board: {
      frameBg: '#1c0f0a',
      frameBorder: '#b45309',
      feltBg: '#2b160d',
      lightSquare: '#d6bfa3',
      darkSquare: '#4a2315',
      pointA: '#7c2d12',
      pointB: '#c29b6c',
      pieceLightBg: '#fef3c7',
      pieceLightBorder: '#d97706',
      pieceDarkBg: '#170d09',
      pieceDarkBorder: '#92400e',
      accent: '#f59e0b',
      highlight: '#fbbf24',
    },
  },
  {
    id: 'cowboy',
    name: 'Vahşi Batı',
    shortName: 'Cowboy',
    tagline: 'Saloon, Kanyon & Eyer Derisi',
    description: 'Tozlu günbatımı kanyonu, eskitilmiş eyer derisi, şerif pirinç yıldızı ve western tipografi.',
    badge: 'Western',
    themeColor: '#3f1d0b',
    swatches: ['#7c2d12', '#b45309', '#f59e0b', '#fef3c7'],
    fontDisplay: '"Rye", Georgia, serif',
    fontBody: 'ui-sans-serif, system-ui, sans-serif',
    board: {
      frameBg: '#431407',
      frameBorder: '#c2410c',
      feltBg: '#5c2b14',
      lightSquare: '#f3d9b1',
      darkSquare: '#8c3f19',
      pointA: '#9a3412',
      pointB: '#e7c697',
      pieceLightBg: '#fef3c7',
      pieceLightBorder: '#b45309',
      pieceDarkBg: '#27130a',
      pieceDarkBorder: '#ea580c',
      accent: '#ea580c',
      highlight: '#facc15',
    },
  },
  {
    id: 'space',
    name: 'Derin Uzay',
    shortName: 'Space',
    tagline: 'Nebula, Yıldızlar & Hologram',
    description: 'Kozmik karanlık, camgöbeği ve mor neon HUD çerçeveleri ile fütüristik uzay istasyonu.',
    badge: 'Sci-Fi',
    themeColor: '#050816',
    swatches: ['#050816', '#1e1b4b', '#06b6d4', '#c084fc'],
    fontDisplay: '"Orbitron", ui-sans-serif, sans-serif',
    fontBody: 'ui-sans-serif, system-ui, sans-serif',
    board: {
      frameBg: '#090d24',
      frameBorder: '#22d3ee',
      feltBg: '#0b102b',
      lightSquare: '#1e293b',
      darkSquare: '#090d1f',
      pointA: '#0891b2',
      pointB: '#4c1d95',
      pieceLightBg: '#cffafe',
      pieceLightBorder: '#22d3ee',
      pieceDarkBg: '#1e1b4b',
      pieceDarkBorder: '#a855f7',
      accent: '#22d3ee',
      highlight: '#e879f9',
    },
  },
  {
    id: 'anime',
    name: 'Cyber Sakura',
    shortName: 'Anime',
    tagline: 'Manga Halftone & Pop Kontur',
    description: 'Sakura pembesi, elektrik mavisi, manga nokta dokusu ve cesur siyah çizgi roman gölgeleri.',
    badge: 'Manga',
    themeColor: '#2e1065',
    swatches: ['#1e1b4b', '#ec4899', '#38bdf8', '#fdf2f8'],
    fontDisplay: '"Orbitron", ui-sans-serif, sans-serif',
    fontBody: 'ui-sans-serif, system-ui, sans-serif',
    isAnime: true,
    board: {
      frameBg: '#1e1b4b',
      frameBorder: '#f472b6',
      feltBg: '#2e1065',
      lightSquare: '#fce7f3',
      darkSquare: '#4c1d95',
      pointA: '#ec4899',
      pointB: '#38bdf8',
      pieceLightBg: '#fff1f2',
      pieceLightBorder: '#db2777',
      pieceDarkBg: '#0f172a',
      pieceDarkBorder: '#38bdf8',
      accent: '#f472b6',
      highlight: '#38bdf8',
    },
  },
  {
    id: 'turkish',
    name: 'Türk Kültürü',
    shortName: 'Türk Kültür',
    tagline: 'İznik Çinisi & Tezhip Altını',
    description: 'Turkuaz ve kobalt İznik çini geometrisi, Anadolu lale motifi, Osmanlı kırmızısı ve altın tezhip.',
    badge: 'Miras',
    themeColor: '#0c2d48',
    swatches: ['#0c2d48', '#0891b2', '#dc2626', '#f59e0b'],
    fontDisplay: '"Cinzel", Georgia, serif',
    fontBody: 'ui-sans-serif, system-ui, sans-serif',
    board: {
      frameBg: '#0c2d48',
      frameBorder: '#d97706',
      feltBg: '#113f67',
      lightSquare: '#f8f4e6',
      darkSquare: '#0e7490',
      pointA: '#b91c1c',
      pointB: '#bae6fd',
      pieceLightBg: '#fffbeb',
      pieceLightBorder: '#0284c7',
      pieceDarkBg: '#7f1d1d',
      pieceDarkBorder: '#fbbf24',
      accent: '#06b6d4',
      highlight: '#fbbf24',
    },
  },
  {
    id: 'pixel',
    name: 'Pixel Arcade',
    shortName: 'Pixel Art',
    tagline: '8-Bit Retro & CRT Scanline',
    description: 'Keskin 0px piksel köşeler, retro konsol paleti, CRT tarama çizgileri ve sert blok gölgeler.',
    badge: '8-Bit',
    themeColor: '#111827',
    swatches: ['#111827', '#22c55e', '#facc15', '#ef4444'],
    fontDisplay: '"Silkscreen", monospace',
    fontBody: '"Silkscreen", monospace',
    isPixel: true,
    board: {
      frameBg: '#1f2937',
      frameBorder: '#4ade80',
      feltBg: '#111827',
      lightSquare: '#d1fae5',
      darkSquare: '#14532d',
      pointA: '#dc2626',
      pointB: '#facc15',
      pieceLightBg: '#fef08a',
      pieceLightBorder: '#111827',
      pieceDarkBg: '#3b82f6',
      pieceDarkBorder: '#111827',
      accent: '#4ade80',
      highlight: '#facc15',
    },
  },
];

export const THEME_MAP: Record<ThemeId, ThemeDefinition> = THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<ThemeId, ThemeDefinition>
);

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return typeof value === 'string' && value in THEME_MAP;
}
