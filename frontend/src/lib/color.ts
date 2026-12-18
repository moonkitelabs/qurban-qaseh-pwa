/** Colour helpers for the configurable theme: shade derivation and WCAG contrast checks. */

export const HEX_RE = /^#[0-9a-f]{6}$/i

const toRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`

/** Mix `a` towards `b` by `t` (0 = a, 1 = b). */
export function mix(a: string, b: string, t: number) {
  const x = toRgb(a), y = toRgb(b)
  return toHex(x.map((v, i) => v + (y[i] - v) * t))
}

function luminance(hex: string) {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio between two colours, 1–21. */
export function contrast(a: string, b: string) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

export const INK = '#1C2B22'
export const WHITE = '#FFFFFF'

export interface ThemeColors { primary: string; accent: string; secondary: string }

/** The three checks a theme must pass before it can be saved (text must reach 4.5:1). */
export function themeProblems(c: ThemeColors): Partial<Record<keyof ThemeColors, string>> {
  const out: Partial<Record<keyof ThemeColors, string>> = {}
  for (const k of ['primary', 'accent', 'secondary'] as const) if (!HEX_RE.test(c[k])) out[k] = 'Format #RRGGBB'
  if (!out.primary && contrast(WHITE, c.primary) < 4.5) out.primary = `Teks putih atas warna ini hanya ${contrast(WHITE, c.primary).toFixed(1)}:1 (minimum 4.5:1). Pilih warna lebih gelap.`
  if (!out.accent && contrast(INK, c.accent) < 4.5) out.accent = `Teks gelap atas warna ini hanya ${contrast(INK, c.accent).toFixed(1)}:1 (minimum 4.5:1). Pilih warna lebih cerah.`
  if (!out.secondary && contrast(WHITE, c.secondary) < 4.5) out.secondary = `Teks putih atas warna ini hanya ${contrast(WHITE, c.secondary).toFixed(1)}:1 (minimum 4.5:1). Pilih warna lebih gelap.`
  return out
}

/** CSS custom properties (Tailwind theme tokens in index.css) derived from three base colours. */
export function themeVars(c: ThemeColors): Record<string, string> {
  return {
    '--color-forest': c.primary,
    '--color-forest-hover': mix(c.primary, '#000000', 0.22),
    '--color-forest-dark': mix(c.primary, '#000000', 0.42),
    '--color-forest-muted': mix(c.primary, '#8A968E', 0.55),
    '--color-ok': c.primary,
    '--color-gold': c.accent,
    '--color-gold-dark': mix(c.accent, '#000000', 0.12),
    '--color-gold-light': mix(c.accent, '#FFFFFF', 0.4),
    '--color-plum': c.secondary,
    '--color-plum-dark': mix(c.secondary, '#000000', 0.25),
    '--color-plum-soft': mix(c.secondary, '#FFFFFF', 0.9),
  }
}

/** Theme presets offered in Admin → Tetapan → Jenama. */
export const THEME_PRESETS: { id: 'ccg' | 'asal'; label: string; colors: ThemeColors }[] = [
  { id: 'ccg', label: 'Cahaya Care Global (hijau, emas, ungu)', colors: { primary: '#085233', accent: '#C9A24A', secondary: '#5B2378' } },
  { id: 'asal', label: 'Asal (hijau hutan & emas)', colors: { primary: '#1F5135', accent: '#C9962E', secondary: '#4F3A6B' } },
]

/** Read a theme token at runtime (for SVG and chart libraries that need literal colours). */
export function cssVar(name: string, fallback: string) {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}
