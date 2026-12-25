import { ProfileInfo } from '@shared/types';

export interface ThemePreset {
  id: string;
  name: string;
  nameAr: string;
  primary: string;
  secondary: string;
  accent: string;
}

export const DEFAULT_THEME_COLORS: NonNullable<ProfileInfo['extractedColors']> = {
  primary: '#FF5722',
  primaryRgb: '255, 87, 34',
  secondary: '#FF7A00',
  secondaryRgb: '255, 122, 0',
  accent: '#E64A19',
  accentRgb: '230, 74, 25',
  glow: 'rgba(255, 87, 34, 0.45)',
  glowSecondary: 'rgba(255, 122, 0, 0.3)',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'burnt-orange',
    name: 'Burnt Orange (Default)',
    nameAr: 'برتقالي ناري (الافتراضي)',
    primary: '#FF5722',
    secondary: '#FF7A00',
    accent: '#E64A19',
  },
  {
    id: 'royal-violet',
    name: 'Royal Violet',
    nameAr: 'بنفسجي ملكي',
    primary: '#8B5CF6',
    secondary: '#A78BFA',
    accent: '#7C3AED',
  },
  {
    id: 'crimson-rose',
    name: 'Crimson Rose',
    nameAr: 'وردي قرمزي',
    primary: '#F43F5E',
    secondary: '#FB7185',
    accent: '#E11D48',
  },
  {
    id: 'amber-gold',
    name: 'Amber Gold',
    nameAr: 'ذهبي عنبري',
    primary: '#F59E0B',
    secondary: '#FBBF24',
    accent: '#D97706',
  },
];

export function hexToRgbString(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 87, b: 34 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const val = Math.round(ln * 255);
    return rgbToHex(val, val, val);
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return rgbToHex(
    hue2rgb(p, q, hn + 1 / 3) * 255,
    hue2rgb(p, q, hn) * 255,
    hue2rgb(p, q, hn - 1 / 3) * 255
  );
}

/** Derives harmonious secondary (brighter/warmer) and accent (deeper) shades from a primary color. */
export function buildAutoThemeColors(
  primaryHex: string
): NonNullable<ProfileInfo['extractedColors']> {
  const { r, g, b } = hexToRgb(primaryHex);
  const { h, s, l } = rgbToHsl(r, g, b);

  const secondaryHex = hslToHex(h + 14, Math.min(100, Math.max(s, 85)), Math.min(60, Math.max(48, l + 4)));
  const accentHex = hslToHex(h - 4, Math.min(100, s), Math.max(28, l - 8));

  return buildThemeColors(rgbToHex(r, g, b), secondaryHex, accentHex);
}

export function buildThemeColors(
  primary: string,
  secondary: string,
  accent?: string
): NonNullable<ProfileInfo['extractedColors']> {
  const primaryRgb = hexToRgbString(primary);
  const secondaryRgb = hexToRgbString(secondary);
  const finalAccent = accent || primary;
  const accentRgb = hexToRgbString(finalAccent);

  return {
    primary,
    primaryRgb,
    secondary,
    secondaryRgb,
    accent: finalAccent,
    accentRgb,
    glow: `rgba(${primaryRgb}, 0.45)`,
    glowSecondary: `rgba(${secondaryRgb}, 0.3)`,
  };
}

/** Applies the active theme colors to :root CSS variables for both Portfolio & Admin Dashboard. */
export function applyThemeColors(colors?: ProfileInfo['extractedColors']) {
  if (typeof document === 'undefined') return;
  let active = colors?.primary ? colors : DEFAULT_THEME_COLORS;

  if (
    active.primary &&
    (!active.secondary ||
      !active.accent ||
      active.secondary.toLowerCase() === active.primary.toLowerCase())
  ) {
    const derived = buildAutoThemeColors(active.primary);
    active = {
      ...derived,
      ...active,
      secondary:
        active.secondary && active.secondary.toLowerCase() !== active.primary.toLowerCase()
          ? active.secondary
          : derived.secondary,
      secondaryRgb:
        active.secondary && active.secondary.toLowerCase() !== active.primary.toLowerCase()
          ? active.secondaryRgb || hexToRgbString(active.secondary)
          : derived.secondaryRgb,
      accent: active.accent || derived.accent,
      accentRgb: active.accent ? active.accentRgb || hexToRgbString(active.accent) : derived.accentRgb,
    };
  }

  const root = document.documentElement.style;

  const pRgb = active.primaryRgb || hexToRgbString(active.primary);
  const sRgb = active.secondaryRgb || hexToRgbString(active.secondary || active.primary);
  const aRgb = active.accentRgb || hexToRgbString(active.accent || active.primary);

  root.setProperty('--theme-primary', active.primary);
  root.setProperty('--theme-primary-rgb', pRgb);
  root.setProperty('--theme-primary-space', pRgb.replace(/,\s*/g, ' '));
  root.setProperty('--theme-secondary', active.secondary || active.primary);
  root.setProperty('--theme-secondary-rgb', sRgb);
  root.setProperty('--theme-secondary-space', sRgb.replace(/,\s*/g, ' '));
  root.setProperty('--theme-accent', active.accent || active.primary);
  root.setProperty('--theme-accent-rgb', aRgb);
  root.setProperty('--theme-accent-space', aRgb.replace(/,\s*/g, ' '));
  root.setProperty('--theme-glow', active.glow || `rgba(${pRgb}, 0.45)`);
  root.setProperty('--theme-glow-secondary', active.glowSecondary || `rgba(${sRgb}, 0.3)`);
  root.setProperty('--theme-glow-ambient', `rgba(${pRgb}, 0.15)`);

  updateDynamicFavicon(active.primary, active.secondary || active.primary);
  updateDynamicCursor(active.primary, active.secondary || active.primary);
}

/**
 * Generates a crisp, theme-matched "AAK" custom mouse cursor for desktop devices:
 * outer A and K use the active theme color, middle A is pure white.
 */
export function updateDynamicCursor(primaryHex: string, secondaryHex?: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (!window.matchMedia('(pointer: fine)').matches) return;

  const primary = primaryHex || '#3C9DFF';
  const secondary = secondaryHex || primary;

  const buildCursorSvg = (dotColor: string, fontSize: number) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="24" viewBox="0 0 32 24">` +
    `<circle cx="3" cy="3" r="2.2" fill="${dotColor}" stroke="#07090F" stroke-width="1"/>` +
    `<text x="17" y="18" text-anchor="middle" font-family="Inter,system-ui,-apple-system,sans-serif" font-weight="900" font-size="${fontSize}" letter-spacing="-0.6" stroke="#07090F" stroke-width="2.2" paint-order="stroke" stroke-linejoin="round">` +
    `<tspan fill="${primary}">A</tspan><tspan fill="#FFFFFF">A</tspan><tspan fill="${primary}">K</tspan>` +
    `</text></svg>`;

  const defaultCursor = `url("data:image/svg+xml,${encodeURIComponent(buildCursorSvg(primary, 11.5))}") 3 3, auto`;
  const pointerCursor = `url("data:image/svg+xml,${encodeURIComponent(buildCursorSvg(secondary, 12.5))}") 3 3, pointer`;

  let styleEl = document.getElementById('dynamic-aak-cursor') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'dynamic-aak-cursor';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `
    @media (pointer: fine) {
      html, body { cursor: ${defaultCursor}; }
      a, button, [role="button"], select, summary, input[type="submit"], input[type="button"], input[type="checkbox"], label { cursor: ${pointerCursor}; }
    }
  `;
}

/**
 * Generates a crisp, theme-matched SVG monogram favicon ("AAK") that updates
 * instantly whenever the active theme color changes.
 */
export function updateDynamicFavicon(primaryHex: string, secondaryHex?: string): void {
  if (typeof document === 'undefined') return;
  const primary = primaryHex || '#3C9DFF';
  const secondary = secondaryHex || primary;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${primary}"/><stop offset="100%" stop-color="${secondary}"/></linearGradient><radialGradient id="b" cx="50%" cy="40%" r="60%"><stop offset="0%" stop-color="${primary}" stop-opacity="0.3"/><stop offset="100%" stop-color="#07090F" stop-opacity="0"/></radialGradient></defs><rect x="2" y="2" width="60" height="60" rx="16" fill="#07090F" stroke="url(#g)" stroke-width="3"/><rect x="4" y="4" width="56" height="56" rx="14" fill="url(#b)"/><text x="32" y="39" text-anchor="middle" font-family="Inter,system-ui,-apple-system,sans-serif" font-weight="900" font-size="21" letter-spacing="-0.5" fill="#FFFFFF">AAK</text><circle cx="51" cy="14" r="3" fill="url(#g)"/></svg>`;
  const dataUri = `data:image/svg+xml,${encodeURIComponent(svg)}`;

  let link = document.getElementById('dynamic-favicon') as HTMLLinkElement | null;
  if (!link) {
    link = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
  }
  if (!link) {
    link = document.createElement('link');
    link.id = 'dynamic-favicon';
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.type = 'image/svg+xml';
  link.href = dataUri;
}

export type FontPresetId = 'plex-jakarta' | 'cairo-outfit' | 'alexandria-dm' | 'ruqaa-dancing';
export type IconPackId = 'minimal-crisp' | 'duotone-glow' | 'apple-bold';

export interface IconPackPreset {
  id: IconPackId;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  strokeWidth: number;
}

export const DEFAULT_ICON_PACK: IconPackId = 'minimal-crisp';

export const ICON_PACKS: IconPackPreset[] = [
  {
    id: 'minimal-crisp',
    name: 'Minimal Crisp',
    nameAr: 'الخطوط الهندسية النظيفة (Crisp)',
    description: 'Clean razor-sharp wireframe strokes inspired by Linear & Vercel UI.',
    descriptionAr: 'خطوط دقيقة ونقية مسطحة بطابع تقني هادئ ومناسب لقراءة الأكواد.',
    strokeWidth: 1.75,
  },
  {
    id: 'duotone-glow',
    name: 'Duotone Theme Glow',
    nameAr: 'ثنائي اللون المتوهج (Duotone)',
    description: 'Soft translucent fills tinted with active color and subtle neon luminance.',
    descriptionAr: 'تعبئة شفافة متناغمة مع لون الثيم وإضاءة ناعمة تبرز الأيقونات والشارات.',
    strokeWidth: 1.95,
  },
  {
    id: 'apple-bold',
    name: 'Apple Tactile Bold',
    nameAr: 'عريض ناعم بأسلوب iOS (SF Style)',
    description: 'Bolder rounded strokes with warm tactile fill ideal for mobile & touch UI.',
    descriptionAr: 'خطوط أكثر سماكة وحواف ناعمة واضحة مستوحاة من أيقونات آيفون (SF Symbols).',
    strokeWidth: 2.35,
  },
];

/** Applies the active global icon pack to <html data-icon-pack="..."> for Portfolio & Admin. */
export function applyIconPack(packId?: IconPackId) {
  if (typeof document === 'undefined') return;
  const resolved = ICON_PACKS.some((p) => p.id === packId) ? packId! : DEFAULT_ICON_PACK;
  document.documentElement.dataset.iconPack = resolved;
}

export interface FontPreset {
  id: FontPresetId;
  name: string;
  nameAr: string;
  subtitle: string;
  subtitleAr: string;
  sansEn: string;
  displayEn: string;
  sansAr: string;
  displayAr: string;
}

export const DEFAULT_FONT_PRESET: FontPresetId = 'plex-jakarta';

export const FONT_PRESETS: FontPreset[] = [
  {
    id: 'plex-jakarta',
    name: 'Plus Jakarta Sans + IBM Plex Arabic',
    nameAr: 'IBM Plex Sans Arabic + Plus Jakarta',
    subtitle: 'Modern dark-UI precision with Space Grotesk headings',
    subtitleAr: 'عصري وفخم، متناسق جداً مع تصميم الداشبورد الداكن',
    sansEn: '"Plus Jakarta Sans", "Inter", sans-serif',
    displayEn: '"Space Grotesk", "Plus Jakarta Sans", sans-serif',
    sansAr: '"IBM Plex Sans Arabic", "Cairo", sans-serif',
    displayAr: '"IBM Plex Sans Arabic", "Cairo", sans-serif',
  },
  {
    id: 'cairo-outfit',
    name: 'Outfit + Cairo',
    nameAr: 'Cairo + Outfit + Inter',
    subtitle: 'Bold geometric headings with crisp Inter body',
    subtitleAr: 'هندسي وجريء، ممتاز للعناوين الكبيرة في البورتفوليو',
    sansEn: '"Inter", "Plus Jakarta Sans", sans-serif',
    displayEn: '"Outfit", "Inter", sans-serif',
    sansAr: '"Cairo", "IBM Plex Sans Arabic", sans-serif',
    displayAr: '"Cairo", "IBM Plex Sans Arabic", sans-serif',
  },
  {
    id: 'alexandria-dm',
    name: 'DM Sans + Alexandria',
    nameAr: 'Alexandria + DM Sans',
    subtitle: 'Ultra-clean, soft, and highly readable minimal pairing',
    subtitleAr: 'بسيط وناعم وحديث، قراءة مريحة جداً',
    sansEn: '"DM Sans", "Inter", sans-serif',
    displayEn: '"DM Sans", "Space Grotesk", sans-serif',
    sansAr: '"Alexandria", "IBM Plex Sans Arabic", sans-serif',
    displayAr: '"Alexandria", "IBM Plex Sans Arabic", sans-serif',
  },
  {
    id: 'ruqaa-dancing',
    name: 'Dancing Script + Aref Ruqaa',
    nameAr: 'الرقة + Dancing Script',
    subtitle: 'Elegant handwritten script pairing for headings & body',
    subtitleAr: 'خط الرقة العربي مع خط Dancing Script الإنجليزي لكل النصوص',
    sansEn: '"Dancing Script", cursive',
    displayEn: '"Dancing Script", cursive',
    sansAr: '"Aref Ruqaa", "Cairo", serif',
    displayAr: '"Aref Ruqaa", "Cairo", serif',
  },
];

/** Applies the active Arabic & English font pairing to :root CSS variables. */
export function applyFontPreset(presetId?: FontPresetId) {
  if (typeof document === 'undefined') return;
  const preset = FONT_PRESETS.find((f) => f.id === presetId) || FONT_PRESETS[0];
  const root = document.documentElement.style;

  root.setProperty('--font-sans-en', preset.sansEn);
  root.setProperty('--font-display-en', preset.displayEn);
  root.setProperty('--font-sans-ar', preset.sansAr);
  root.setProperty('--font-display-ar', preset.displayAr);
}

export const THEME_CACHE_KEY = 'portfolio_theme_cache';

/** Stores a compact theme cache so pre-paint scripts can hydrate colors, fonts & icons immediately on reload. */
export function persistThemeCache(
  extractedColors?: ProfileInfo['extractedColors'],
  fontPreset?: FontPresetId,
  iconPack?: IconPackId
) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!extractedColors?.primary && !fontPreset && !iconPack) {
      localStorage.removeItem(THEME_CACHE_KEY);
      return;
    }
    localStorage.setItem(
      THEME_CACHE_KEY,
      JSON.stringify({
        extractedColors: extractedColors?.primary ? extractedColors : null,
        fontPreset: fontPreset || null,
        iconPack: iconPack || null,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}
