import { db, tx, nextId } from '@/store/db'
import type { MediaItem, UploadUrlInput, UploadUrlResult } from '../types'
import { audit, delay, fail, requireRole } from './_util'

/** POST /api/pelaksana/media/upload-url → pre-signed PUT URL (Spaces) + media id. */
export async function requestUploadUrl(input: UploadUrlInput): Promise<UploadUrlResult> {
  await delay(150, 300)
  const s = requireRole('pelaksana')
  if (input.type === 'video' && input.sizeBytes > 500 * 1024 * 1024) fail('VALIDATION_ERROR', 'Video must be 500 MB or less.', 422)
  if (input.type === 'photo' && input.sizeBytes > 15 * 1024 * 1024) fail('VALIDATION_ERROR', 'Photo must be 15 MB or less.', 422)
  return tx((d) => {
    const a = d.animals.find((x) => x.tag === input.animalTag && x.implementerId === s.subjectId)
    if (!a) return fail('NOT_FOUND', 'Animal not found.', 404)
    const id = nextId(d, 'med')
    d.media.push({ id, animalTag: input.animalTag, type: input.type, label: input.label, uploadedBy: s.name ?? 'Pelaksana', createdAt: input.capturedAt, state: 'memuat_naik' })
    const prg = d.programmes.find((p) => p.id === a.programmeId)!
    return { mediaId: id, uploadUrl: `https://korbankasih-media.sgp1.digitaloceanspaces.com/media/${prg.slug}/${a.tag}/${id}.${input.type === 'video' ? 'mp4' : 'jpg'}?X-Amz-Signature=mock` }
  })
}

/** POST /api/pelaksana/media/{id}/complete */
export async function completeUpload(mediaId: string): Promise<MediaItem> {
  await delay(150, 300)
  requireRole('pelaksana')
  return tx((d) => {
    const m = d.media.find((x) => x.id === mediaId)
    if (!m) return fail('NOT_FOUND', 'Upload not found.', 404)
    m.state = 'dimuat_naik'
    audit(d, `Muat naik ${m.type === 'video' ? 'video' : 'foto'} ${m.animalTag}`, m.label)
    return m
  })
}

/** GET /api/pelaksana/media */
export async function listMyUploads(): Promise<MediaItem[]> {
  await delay()
  const s = requireRole('pelaksana')
  const d = db()
  const tags = new Set(d.animals.filter((a) => a.implementerId === s.subjectId).map((a) => a.tag))
  return d.media.filter((m) => tags.has(m.animalTag)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
