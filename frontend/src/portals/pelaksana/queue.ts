import { get, set, del } from 'idb-keyval'
import type { MediaType, SubmitReportInput } from '@/api/types'

/** The offline upload queue lives in IndexedDB (not the app store), as in the real PWA. */
export interface QueueItem {
  id: string
  kind: 'media' | 'report'
  label: string
  animalTag?: string
  mediaType?: MediaType
  sizeBytes?: number
  createdAt: string
  state: 'menunggu_internet' | 'memuat_naik' | 'dimuat_naik' | 'gagal'
  progress: number
  report?: SubmitReportInput
  mediaId?: string
  error?: string
}

const KEY = 'kk-upload-queue'
export const getQueue = async () => ((await get<QueueItem[]>(KEY)) ?? [])
export const saveQueue = (items: QueueItem[]) => set(KEY, items)
export const clearQueue = () => del(KEY)
