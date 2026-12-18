import type { Animal, PackageType, Participant, Programme } from '@/api/types'

const pad = (n: number) => String(n).padStart(3, '0')
export const goatPrefix = (prefix: string) => prefix.replace(/-$/, '') + 'G-'

/** Next tag for the prefix: highest number in use + 1, so a deleted animal's tag is never reused. */
export function nextTag(animals: Pick<Animal, 'tag'>[], programme: Pick<Programme, 'tagPrefix'>, type: Animal['type'], retired: string[] = []) {
  const prefix = type === 'lembu' ? programme.tagPrefix : goatPrefix(programme.tagPrefix)
  const max = [...animals.map((a) => a.tag), ...retired].reduce((m, tag) => {
    if (!tag.startsWith(prefix)) return m
    const n = Number(tag.slice(prefix.length))
    return Number.isInteger(n) && n > m ? n : m
  }, 0)
  return `${prefix}${pad(max + 1)}`
}

/** Lowest share number 1..7 not in `taken` (a refund or a move leaves gaps). */
export function lowestFreeShare(taken: Iterable<number | null | undefined>) {
  const set = new Set(taken)
  for (let n = 1; n <= 7; n++) if (!set.has(n)) return n
  return null
}

/** A cow that can take more shares: lembu, same programme, not slaughtered yet. */
export const isOpenCow = (a: Animal, programmeId: string) => a.programmeId === programmeId && a.type === 'lembu' && (a.status === 'mengisi' || a.status === 'penuh')

export function newAnimal(animals: Animal[], programme: Programme, type: Animal['type'], nowIso: string, idFn: () => string, retired: string[] = []): Animal {
  const days = Math.max(1, Math.round((new Date(programme.slaughterEnd).getTime() - new Date(programme.slaughterStart).getTime()) / 86400000) + 1)
  const count = animals.filter((a) => a.programmeId === programme.id).length
  const day = new Date(new Date(programme.slaughterStart).getTime() + (Math.floor(count / 12) % days) * 86400000)
  return {
    id: idFn(),
    tag: nextTag(animals, programme, type, retired),
    type,
    programmeId: programme.id,
    sharesFilled: 0,
    status: 'mengisi',
    implementerId: programme.implementerId,
    localCost: null,
    createdAt: nowIso,
    slaughterDay: day.toISOString().slice(0, 10),
  }
}

/**
 * Allocate a paid booking's participants to animals.
 * Cattle shares fill the oldest filling cow up to 7 before a new tag opens;
 * a whole-cow booking takes a fresh animal; each goat is its own animal.
 * Returns the full, updated animal list and the participants with tag + share no.
 */
export function allocate(params: {
  programme: Programme
  packageType: PackageType
  names: string[]
  animals: Animal[]
  nowIso: string
  idFn: () => string
  /** Share numbers already used on a tag by paid bookings; new names take the lowest free number. */
  takenShares?: (tag: string) => (number | null)[]
  /** Tags of deleted animals, never reused. */
  retiredTags?: string[]
}): { animals: Animal[]; participants: Participant[] } {
  const { programme, packageType, names, nowIso, idFn } = params
  const used = new Map<string, Set<number | null>>()
  const takenOn = (tag: string) => {
    if (!used.has(tag)) used.set(tag, new Set(params.takenShares?.(tag) ?? []))
    return used.get(tag)!
  }
  const animals = params.animals.map((a) => ({ ...a }))
  const participants: Participant[] = []

  if (packageType === 'kambing') {
    for (const name of names) {
      const g = newAnimal(animals, programme, 'kambing', nowIso, idFn, params.retiredTags)
      g.sharesFilled = 1
      g.status = 'penuh'
      animals.push(g)
      participants.push({ name, animalTag: g.tag, shareNo: 1 })
    }
    return { animals, participants }
  }

  if (packageType === 'seekor_lembu') {
    const cow = newAnimal(animals, programme, 'lembu', nowIso, idFn, params.retiredTags)
    names.forEach((name, i) => participants.push({ name, animalTag: cow.tag, shareNo: i + 1 }))
    cow.sharesFilled = Math.min(7, names.length)
    cow.status = cow.sharesFilled >= 7 ? 'penuh' : 'mengisi'
    animals.push(cow)
    return { animals, participants }
  }

  for (const name of names) {
    let cow = animals
      .filter((a) => a.programmeId === programme.id && a.type === 'lembu' && a.status === 'mengisi' && a.sharesFilled < 7)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.tag.localeCompare(b.tag))[0]
    if (!cow) {
      cow = newAnimal(animals, programme, 'lembu', nowIso, idFn, params.retiredTags)
      animals.push(cow)
    }
    const t = takenOn(cow.tag)
    // Without takenShares (seed) shares are sequential; with it, a gap left by a refund or move is reused.
    const shareNo = params.takenShares ? (lowestFreeShare(t) ?? cow.sharesFilled + 1) : cow.sharesFilled + 1
    t.add(shareNo)
    cow.sharesFilled += 1
    participants.push({ name, animalTag: cow.tag, shareNo })
    if (cow.sharesFilled >= 7) cow.status = 'penuh'
  }
  return { animals, participants }
}

/** Units a booking consumes from its package quota (shares, cows or goats). */
export const unitsFor = (_type: PackageType, quantity: number) => quantity
export const namesFor = (type: PackageType, quantity: number) => (type === 'seekor_lembu' ? 7 : quantity)
