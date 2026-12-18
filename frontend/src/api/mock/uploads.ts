import { db } from '@/store/db'
import { fileToDataUrl, shrinkImage } from '@/lib/image'
import type { UploadPurpose, UploadResult } from '../types'
import { delay, fail, requireRole } from './_util'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
const MAX_BYTES = 10 * 1024 * 1024
/** The demo keeps files inside localStorage (about 5 MB in total), so it refuses to grow past this. */
const DEMO_STORE_LIMIT = 4.4 * 1024 * 1024

const AGENT_PURPOSES: UploadPurpose[] = ['agent_logo', 'agent_cover', 'agent_gallery']
const SVG_OK: UploadPurpose[] = ['logo', 'agent_logo']

async function store(file: File, purpose: UploadPurpose, maxBytes: number): Promise<UploadResult> {
  const isPdf = file.type === 'application/pdf'
  if (!IMAGE_TYPES.includes(file.type) && !(isPdf && purpose === 'document')) {
    fail('VALIDATION_ERROR', purpose === 'document' ? 'Hanya imej (JPG, PNG, WebP) atau PDF.' : 'Hanya imej JPG, PNG atau WebP.', 422, { file: 'Jenis fail tidak disokong' })
  }
  if (file.type === 'image/svg+xml' && !SVG_OK.includes(purpose)) fail('VALIDATION_ERROR', 'SVG hanya untuk logo.', 422, { file: 'Jenis fail tidak disokong' })
  if (file.size > maxBytes) fail('VALIDATION_ERROR', `Fail mesti ${maxBytes / 1024 / 1024} MB atau kurang.`, 422, { file: 'Fail terlalu besar' })
  const small = purpose === 'logo' || purpose === 'agent_logo'
  const url = isPdf ? await fileToDataUrl(file) : await shrinkImage(file, small ? 600 : purpose === 'agent_gallery' ? 1000 : 1400)
  const used = JSON.stringify(db()).length
  if (used + url.length > DEMO_STORE_LIMIT) {
    fail('VALIDATION_ERROR', 'Storan demo penuh. Buang beberapa foto atau dokumen dahulu, atau tetapkan semula data demo. (Pelayan sebenar tidak mempunyai had ini.)', 422, { file: 'Storan demo penuh' })
  }
  return { url, name: file.name, sizeBytes: file.size, mime: file.type }
}

/**
 * POST /api/uploads (multipart: file, purpose) → { url, name, size_bytes, mime }.
 * Admin and Penganjur for every purpose; Ejen only for agent_logo, agent_cover and agent_gallery.
 * Images for every purpose; PDF also for `document`. SVG only for `logo` and `agent_logo`.
 * Mock: the file becomes a data URL (images shrunk first) that lives in the demo store.
 */
export async function uploadFile(file: File, purpose: UploadPurpose): Promise<UploadResult> {
  await delay(250, 500)
  if (AGENT_PURPOSES.includes(purpose)) requireRole('admin', 'penganjur', 'agen')
  else requireRole('admin', 'penganjur')
  return store(file, purpose, MAX_BYTES)
}

/**
 * POST /api/applications/uploads (multipart: file, purpose) — for ejen applicants, who have no account yet.
 * Unauthenticated, rate-limited, agent_* purposes and images only, 5 MB. The real API keeps these files private
 * until the application is approved and deletes files no application used after 30 days.
 */
export async function uploadApplicationFile(file: File, purpose: UploadPurpose): Promise<UploadResult> {
  await delay(250, 500)
  if (!AGENT_PURPOSES.includes(purpose)) fail('FORBIDDEN', 'Jenis muat naik tidak dibenarkan.', 403)
  return store(file, purpose, 5 * 1024 * 1024)
}
