import type { Animal, PackageType, Participant, Programme } from '@/api/types'

const pad = (n: number) => String(n).padStart(3, '0')
export const goatPrefix = (prefix: string) => prefix.replace(/-$/, '') + 'G-'

function nextTag(animals: Animal[], programme: Programme, type: Animal['type']) {
  const prefix = type === 'lembu' ? programme.tagPrefix : goatPrefix(programme.tagPrefix)
  const n = animals.filter((a) => a.programmeId === programme.id && a.type === type).length + 1
  return `${prefix}${pad(n)}`
}

function newAnimal(animals: Animal[], programme: Programme, type: Animal['type'], nowIso: string, idFn: () => string): Animal {
  const days = Math.max(1, Math.round((new Date(programme.slaughterEnd).getTime() - new Date(programme.slaughterStart).getTime()) / 86400000) + 1)
  const count = animals.filter((a) => a.programmeId === programme.id).length
  const day = new Date(new Date(programme.slaughterStart).getTime() + (Math.floor(count / 12) % days) * 86400000)
  return {
    id: idFn(),
    tag: nextTag(animals, programme, type),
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
}): { animals: Animal[]; participants: Participant[] } {
  const { programme, packageType, names, nowIso, idFn } = params
  const animals = params.animals.map((a) => ({ ...a }))
  const participants: Participant[] = []

  if (packageType === 'kambing') {
    for (const name of names) {
      const g = newAnimal(animals, programme, 'kambing', nowIso, idFn)
      g.sharesFilled = 1
      g.status = 'penuh'
      animals.push(g)
      participants.push({ name, animalTag: g.tag, shareNo: 1 })
    }
    return { animals, participants }
  }

  if (packageType === 'seekor_lembu') {
    const cow = newAnimal(animals, programme, 'lembu', nowIso, idFn)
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
      cow = newAnimal(animals, programme, 'lembu', nowIso, idFn)
      animals.push(cow)
    }
    cow.sharesFilled += 1
    participants.push({ name, animalTag: cow.tag, shareNo: cow.sharesFilled })
    if (cow.sharesFilled >= 7) cow.status = 'penuh'
  }
  return { animals, participants }
}

/** Units a booking consumes from its package quota (shares, cows or goats). */
export const unitsFor = (_type: PackageType, quantity: number) => quantity
export const namesFor = (type: PackageType, quantity: number) => (type === 'seekor_lembu' ? 7 : quantity)
