import { db } from '@/store/db'
import { fileToDataUrl, shrinkImage } from '@/lib/image'
import type { UploadPurpose, UploadResult } from '../types'
import { delay, fail, requireRole } from './_util'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
const MAX_BYTES = 10 * 1024 * 1024
/** The demo keeps files inside localStorage (about 5 MB in total), so it refuses to grow past this. */
const DEMO_STORE_LIMIT = 4.4 * 1024 * 1024

/**
 * POST /api/uploads (multipart: file, purpose) → { url, name, size_bytes, mime }.
 * Admin and Penganjur only. Images for every purpose; PDF also for `document`. SVG only for `logo`.
 * Mock: the file becomes a data URL (images shrunk first) that lives in the demo store.
 */
export async function uploadFile(file: File, purpose: UploadPurpose): Promise<UploadResult> {
  await delay(250, 500)
  requireRole('admin', 'penganjur')
  const isPdf = file.type === 'application/pdf'
  if (!IMAGE_TYPES.includes(file.type) && !(isPdf && purpose === 'document')) {
    fail('VALIDATION_ERROR', purpose === 'document' ? 'Hanya imej (JPG, PNG, WebP) atau PDF.' : 'Hanya imej JPG, PNG atau WebP.', 422, { file: 'Jenis fail tidak disokong' })
  }
  if (file.type === 'image/svg+xml' && purpose !== 'logo') fail('VALIDATION_ERROR', 'SVG hanya untuk logo.', 422, { file: 'Jenis fail tidak disokong' })
  if (file.size > MAX_BYTES) fail('VALIDATION_ERROR', 'Fail mesti 10 MB atau kurang.', 422, { file: 'Fail terlalu besar' })
  const url = isPdf ? await fileToDataUrl(file) : await shrinkImage(file, purpose === 'logo' ? 600 : 1400)
  const used = JSON.stringify(db()).length
  if (used + url.length > DEMO_STORE_LIMIT) {
    fail('VALIDATION_ERROR', 'Storan demo penuh. Buang beberapa foto atau dokumen dahulu, atau tetapkan semula data demo. (Pelayan sebenar tidak mempunyai had ini.)', 422, { file: 'Storan demo penuh' })
  }
  return { url, name: file.name, sizeBytes: file.size, mime: file.type }
}
