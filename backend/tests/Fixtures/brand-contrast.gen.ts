// Regenerate: node --experimental-strip-types --no-warnings tests/Fixtures/brand-contrast.gen.ts > tests/Fixtures/brand-contrast.json (from backend/)
import { themeProblems, THEME_PRESETS } from '../../../frontend/src/lib/color.ts'

const cases = [
  ...THEME_PRESETS.map((p) => p.colors),
  { primary: '#4CAF50', accent: '#C9A24A', secondary: '#5B2378' },
  { primary: '#085233', accent: '#5A4A1A', secondary: '#B08CD0' },
  { primary: '#777777', accent: '#767676', secondary: '#767676' },
  { primary: '#085233', accent: 'gold', secondary: '#5b2378' },
  { primary: '#FFFFFF', accent: '#000000', secondary: '#123' },
]
console.log(JSON.stringify(cases.map((colors) => ({ colors, problems: themeProblems(colors) })), null, 2))
