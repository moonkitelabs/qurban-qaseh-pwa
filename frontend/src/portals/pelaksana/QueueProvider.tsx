import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from '@/api'
import { queryClient } from '@/app/query'
import { getQueue, saveQueue, type QueueItem } from './queue'

interface Ctx {
  items: QueueItem[]
  online: boolean
  setOnline: (v: boolean) => void
  enqueue: (item: Omit<QueueItem, 'id' | 'createdAt' | 'state' | 'progress'>) => Promise<void>
}
const QueueCtx = createContext<Ctx | null>(null)
export const useQueue = () => useContext(QueueCtx)!

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Simulated offline-first uploads: queue in IndexedDB; process when "online". */
export function QueueProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<QueueItem[]>([])
  const [online, setOnlineState] = useState(() => localStorage.getItem('kk-pelaksana-online') !== '0')
  const itemsRef = useRef<QueueItem[]>([])
  const running = useRef(false)

  const commit = useCallback(async (next: QueueItem[]) => {
    itemsRef.current = next
    setItems(next)
    await saveQueue(next)
  }, [])
  const patch = useCallback((id: string, p: Partial<QueueItem>) => commit(itemsRef.current.map((x) => (x.id === id ? { ...x, ...p } : x))), [commit])

  useEffect(() => { getQueue().then((q) => { itemsRef.current = q; setItems(q) }) }, [])

  const process = useCallback(async () => {
    if (running.current) return
    running.current = true
    try {
      for (;;) {
        if (localStorage.getItem('kk-pelaksana-online') === '0') break
        const item = itemsRef.current.find((x) => x.state === 'menunggu_internet')
        if (!item) break
        await patch(item.id, { state: 'memuat_naik', progress: 5 })
        try {
          if (item.kind === 'media') {
            // 1. pre-signed URL  2. PUT to storage (simulated progress)  3. complete
            const { mediaId } = await api.media.requestUploadUrl({ animalTag: item.animalTag!, type: item.mediaType!, mime: item.mediaType === 'video' ? 'video/mp4' : 'image/jpeg', sizeBytes: item.sizeBytes ?? 1_000_000, capturedAt: item.createdAt, label: item.label })
            for (let p = 15; p <= 95; p += 16) { await sleep(item.mediaType === 'video' ? 260 : 120); await patch(item.id, { progress: p, mediaId }) }
            await api.media.completeUpload(mediaId)
          } else {
            for (let p = 20; p <= 80; p += 30) { await sleep(150); await patch(item.id, { progress: p }) }
            await api.reports.submitReport(item.report!)
          }
          await patch(item.id, { state: 'dimuat_naik', progress: 100 })
          queryClient.invalidateQueries()
        } catch (e) {
          await patch(item.id, { state: 'gagal', error: e instanceof Error ? e.message : 'Upload failed' })
        }
      }
    } finally { running.current = false }
  }, [patch])

  const setOnline = (v: boolean) => {
    localStorage.setItem('kk-pelaksana-online', v ? '1' : '0')
    setOnlineState(v)
    if (v) {
      commit(itemsRef.current.map((x) => (x.state === 'gagal' ? { ...x, state: 'menunggu_internet' as const, error: undefined } : x))).then(process)
    }
  }

  useEffect(() => { if (online) process() }, [online, items.length, process])

  const enqueue: Ctx['enqueue'] = async (item) => {
    const full: QueueItem = { ...item, id: `q_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date().toISOString(), state: 'menunggu_internet', progress: 0 }
    await commit([full, ...itemsRef.current].slice(0, 60))
  }

  return <QueueCtx.Provider value={{ items, online, setOnline, enqueue }}>{children}</QueueCtx.Provider>
}
