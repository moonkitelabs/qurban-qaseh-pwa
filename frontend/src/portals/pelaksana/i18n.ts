import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const EN = {
  animals: 'Animals', upload: 'Upload', report: 'Report', profile: 'Profile', online: 'Online', offline: 'Offline',
  offlineBanner: 'Offline · saved on phone, uploads automatically', ready: 'Ready', slaughtered: 'Slaughtered', filling: 'Filling', distributed: 'Distributed',
  search: 'Search tag, e.g. K-012', scan: 'Scan tag', today: "Today's summary", names: 'names', viewNames: 'View names for lafaz', markReady: 'Mark ready',
  markSlaughtered: 'Mark slaughtered', markDistributed: 'Mark distributed', recordVideo: 'Record video', takePhoto: 'Take photo', uploadQueue: 'Upload queue',
  readNames: 'Read all 7 names clearly in the video.', waiting: 'Waiting for internet', uploading: 'Uploading', uploaded: 'Uploaded', submit: 'Submit report',
  location: 'Village or location', date: 'Date', families: 'Estimated families', packs: 'Meat packs', involved: 'Animals involved', photos: 'Photos',
  photoGuide: 'Show the distribution scene from a distance; avoid close-up faces, especially children.', addPhoto: 'Add photo', history: 'History',
  submittedReports: 'Submitted reports', uploads: 'Uploads', signOut: 'Sign out', language: 'Language', noAnimals: 'No animals assigned yet.', back: 'Back',
  shares: 'shares', status: 'Status', programme: 'Programme', media: 'Media', queueEmpty: 'Nothing in the queue.', slaughterDay: 'Slaughter day',
  signIn: 'Sign in', email: 'Email', password: 'Password', demoSignIn: 'Sign in as Kemboja partner (demo)', fieldAppSub: 'For implementing partners. Update animal status and upload slaughter videos, even offline.',
  scanning: 'Point the camera at the ear tag…', all: 'All', noMatch: 'No animal matches this tag.', queuedOffline: 'Saved on phone. Will upload when online.', queuedOnline: 'Added to upload queue',
  reportSaved: 'Report saved. It will be sent automatically.', photosHint: 'Add 3 to 5 photos', failed: 'Failed', retry: 'Retry', cancel: 'Cancel', confirm: 'Confirm',
  confirmStatus: 'This cannot be undone. Members are notified by email.', recordedMedia: 'Recorded media', namesHidden: 'Names only. No membership numbers or contacts are shown.',
  uploadedHistory: 'Uploaded', implementer: 'Implementer', selectAnimals: 'Select the animals distributed at this location', required: 'Please complete all fields',
  slaughteredToday: 'Slaughtered', toSlaughter: 'To slaughter', mediaMissing: 'Without video', none: 'None yet.', goatOneName: 'Goat · 1 name',
}
type Dict = typeof EN
const BM: Dict = {
  animals: 'Haiwan', upload: 'Muat naik', report: 'Laporan', profile: 'Profil', online: 'Dalam talian', offline: 'Luar talian',
  offlineBanner: 'Luar talian · disimpan dalam telefon, dimuat naik secara automatik', ready: 'Sedia', slaughtered: 'Disembelih', filling: 'Mengisi', distributed: 'Diagihkan',
  search: 'Cari tag, cth. K-012', scan: 'Imbas tag', today: 'Ringkasan hari ini', names: 'nama', viewNames: 'Lihat nama untuk lafaz', markReady: 'Tanda sedia',
  markSlaughtered: 'Tanda disembelih', markDistributed: 'Tanda diagihkan', recordVideo: 'Rakam video', takePhoto: 'Ambil foto', uploadQueue: 'Barisan muat naik',
  readNames: 'Baca ketujuh-tujuh nama dengan jelas dalam video.', waiting: 'Menunggu internet', uploading: 'Memuat naik', uploaded: 'Dimuat naik', submit: 'Hantar laporan',
  location: 'Kampung atau lokasi', date: 'Tarikh', families: 'Anggaran keluarga', packs: 'Pek daging', involved: 'Haiwan terlibat', photos: 'Foto',
  photoGuide: 'Tunjukkan suasana agihan dari jauh; elakkan wajah dekat, terutamanya kanak-kanak.', addPhoto: 'Tambah foto', history: 'Sejarah',
  submittedReports: 'Laporan dihantar', uploads: 'Muat naik', signOut: 'Log keluar', language: 'Bahasa', noAnimals: 'Belum ada haiwan ditugaskan.', back: 'Kembali',
  shares: 'bahagian', status: 'Status', programme: 'Program', media: 'Media', queueEmpty: 'Tiada dalam barisan.', slaughterDay: 'Hari sembelihan',
  signIn: 'Log masuk', email: 'E-mel', password: 'Kata laluan', demoSignIn: 'Log masuk sebagai rakan Kemboja (demo)', fieldAppSub: 'Untuk rakan pelaksana. Kemas kini status haiwan dan muat naik video sembelihan, walaupun luar talian.',
  scanning: 'Halakan kamera ke tag telinga…', all: 'Semua', noMatch: 'Tiada haiwan dengan tag ini.', queuedOffline: 'Disimpan dalam telefon. Akan dimuat naik apabila dalam talian.', queuedOnline: 'Ditambah ke barisan muat naik',
  reportSaved: 'Laporan disimpan. Akan dihantar secara automatik.', photosHint: 'Tambah 3 hingga 5 foto', failed: 'Gagal', retry: 'Cuba semula', cancel: 'Batal', confirm: 'Sahkan',
  confirmStatus: 'Tindakan ini tidak boleh dibatalkan. Ahli dimaklumkan melalui e-mel.', recordedMedia: 'Media dirakam', namesHidden: 'Nama sahaja. Tiada nombor keahlian atau maklumat hubungan.',
  uploadedHistory: 'Telah dimuat naik', implementer: 'Pelaksana', selectAnimals: 'Pilih haiwan yang diagihkan di lokasi ini', required: 'Sila lengkapkan semua medan',
  slaughteredToday: 'Disembelih', toSlaughter: 'Belum disembelih', mediaMissing: 'Tiada video', none: 'Belum ada.', goatOneName: 'Kambing · 1 nama',
}

export const useLang = create<{ lang: 'en' | 'bm'; setLang: (l: 'en' | 'bm') => void }>()(persist((set) => ({ lang: 'en', setLang: (lang) => set({ lang }) }), { name: 'kk-pelaksana-lang' }))
export function useT() {
  const lang = useLang((s) => s.lang)
  return { t: (k: keyof Dict) => (lang === 'en' ? EN : BM)[k], lang }
}
