import type { PackageType } from '@/api'

/**
 * A programme offers only the packages in its `packages` list (the organiser leaves a price empty
 * to not offer one, e.g. no Kambing this season). Never assume a package type exists.
 */
type HasPackages = { packages: { type: PackageType }[] }

export const PACKAGE_ORDER: PackageType[] = ['bahagian_lembu', 'seekor_lembu', 'kambing']

/** The wanted package when the programme offers it, else its first package (null when it offers none). */
export function pickPackage(p: HasPackages, want: PackageType | null | undefined): PackageType | null {
  if (want && p.packages.some((x) => x.type === want)) return want
  return p.packages[0]?.type ?? null
}

/** Package types offered by any of the programmes, in display order. */
export function offeredTypes(programmes: HasPackages[] | undefined): PackageType[] {
  const set = new Set(programmes?.flatMap((p) => p.packages.map((x) => x.type)) ?? [])
  return PACKAGE_ORDER.filter((t) => set.has(t))
}

export const offersGoat = (types: PackageType[]) => types.includes('kambing')
export const offersCattle = (types: PackageType[]) => types.some((t) => t !== 'kambing')

const PHRASE: Record<PackageType, string> = { bahagian_lembu: 'bahagian lembu', seekor_lembu: 'seekor lembu', kambing: 'kambing' }

/** "Bahagian lembu, seekor lembu atau kambing." from what is offered; '' when nothing is. */
export function packagesPhrase(types: PackageType[]) {
  const words = types.map((t) => PHRASE[t])
  if (!words.length) return ''
  const s = words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} atau ${words.at(-1)}`
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`
}

/** "Lembu", "Kambing" or "Lembu dan kambing", for copy about the animals. */
export function animalsWord(types: PackageType[]) {
  const cattle = offersCattle(types), goat = offersGoat(types)
  if (cattle && goat) return 'Lembu dan kambing'
  return goat ? 'Kambing' : 'Lembu'
}
