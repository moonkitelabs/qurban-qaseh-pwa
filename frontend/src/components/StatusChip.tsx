import { cx } from './ui'

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'forest'
/** One central map from every status in the system to its label and colour. */
const MAP: Record<string, [string, Tone]> = {
  // booking
  menunggu_bayaran: ['Menunggu bayaran', 'warn'], dibayar: ['Dibayar', 'ok'], gagal: ['Gagal', 'bad'], tamat_tempoh: ['Tamat tempoh', 'neutral'],
  dibatalkan: ['Dibatalkan', 'neutral'], dipulangkan: ['Dipulangkan', 'info'],
  // overall status view
  diagih: ['Diagih ke haiwan', 'forest'], agihan_dikemas_kini: ['Agihan dikemas kini', 'info'],
  // animal
  mengisi: ['Mengisi', 'warn'], penuh: ['Penuh · sedia', 'forest'], disembelih: ['Disembelih', 'ok'], diagihkan: ['Diagihkan', 'ok'],
  // programme
  draf: ['Draf', 'neutral'], dibuka: ['Dibuka', 'ok'], ditutup: ['Ditutup', 'bad'], selesai: ['Selesai', 'info'],
  // agent
  menunggu: ['Menunggu kelulusan', 'warn'], aktif: ['Aktif', 'ok'], ditolak: ['Ditolak', 'bad'], digantung: ['Digantung', 'bad'],
  tidak_aktif: ['Tidak aktif', 'bad'],
  // payment
  dicipta: ['Dicipta', 'neutral'], berjaya: ['Berjaya', 'ok'], tamat: ['Tamat', 'neutral'],
  // commission & payout
  terkumpul: ['Terkumpul', 'warn'], dalam_bayaran: ['Dalam bayaran', 'forest'], ditarik_balik: ['Ditarik balik', 'bad'], dijadualkan: ['Dijadualkan', 'warn'],
  // verification
  tidak_dijumpai: ['Tidak dijumpai', 'bad'], ic_tidak_padan: ['IC tidak padan', 'bad'], otp_gagal: ['OTP gagal', 'warn'],
  // uploads & docs
  dimuat_naik: ['Dimuat naik', 'ok'], menunggu_internet: ['Menunggu internet', 'warn'], memuat_naik: ['Memuat naik', 'forest'], disemak: ['Disemak', 'ok'],
  // reports
  belum_disemak: ['Perlu disemak', 'warn'], diterbitkan: ['Diterbitkan', 'ok'], menunggu_semakan: ['Menunggu semakan', 'warn'], diturunkan: ['Diturunkan', 'bad'],
}
const EN: Record<string, string> = {
  mengisi: 'Filling', penuh: 'Ready', disembelih: 'Slaughtered', diagihkan: 'Distributed', dimuat_naik: 'Uploaded', menunggu_internet: 'Waiting for internet', memuat_naik: 'Uploading',
}
const TONES: Record<Tone, string> = {
  ok: 'bg-ok-bg text-ok', warn: 'bg-warn-bg text-warn', bad: 'bg-bad-bg text-bad', info: 'bg-soft text-forest', neutral: 'bg-soft-2 text-text-2', forest: 'bg-forest text-white',
}

export const statusLabel = (s: string, lang: 'bm' | 'en' = 'bm') => (lang === 'en' ? EN[s] : undefined) ?? MAP[s]?.[0] ?? s

export function StatusChip({ status, lang = 'bm', className, label }: { status: string; lang?: 'bm' | 'en'; className?: string; label?: string }) {
  const tone = MAP[status]?.[1] ?? 'neutral'
  return <span className={cx('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', TONES[tone], className)}>{label ?? statusLabel(status, lang)}</span>
}
