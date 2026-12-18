import {
  BadgeCheck, BookOpen, ChartLine, Camera, Coins, Ear, Eye, FileText, Gem, Globe2, GraduationCap, HandCoins, Handshake, Headset,
  Heart, Landmark, MapPin, Megaphone, Settings, ShieldCheck, Sprout, Target, Users, Beef, type LucideIcon,
} from 'lucide-react'
import type { ContentIconName } from '@/api/types'
import { cx } from './ui'

/** The fixed icon set the content editors offer (stored by name so the API stays icon-library free). */
export const CONTENT_ICONS: Record<ContentIconName, { icon: LucideIcon; label: string }> = {
  masjid: { icon: Landmark, label: 'Masjid / institusi' },
  syariah: { icon: BadgeCheck, label: 'Syariah / disahkan' },
  perisai: { icon: ShieldCheck, label: 'Perisai / amanah' },
  tangan: { icon: HandCoins, label: 'Tangan memberi' },
  komuniti: { icon: Users, label: 'Komuniti' },
  kamera: { icon: Camera, label: 'Kamera / dokumentasi' },
  dunia: { icon: Globe2, label: 'Dunia / antarabangsa' },
  hati: { icon: Heart, label: 'Hati / ihsan' },
  buku: { icon: BookOpen, label: 'Buku / dakwah' },
  graduan: { icon: GraduationCap, label: 'Pendidikan' },
  syiling: { icon: Coins, label: 'Syiling / dana' },
  lembu: { icon: Beef, label: 'Ternakan' },
  peta: { icon: MapPin, label: 'Lokasi' },
  dokumen: { icon: FileText, label: 'Dokumen' },
  jabat: { icon: Handshake, label: 'Jabat tangan' },
  megafon: { icon: Megaphone, label: 'Promosi' },
  sokongan: { icon: Headset, label: 'Sokongan' },
  sasaran: { icon: Target, label: 'Sasaran' },
  mata: { icon: Eye, label: 'Visi' },
  berlian: { icon: Gem, label: 'Nilai' },
  gear: { icon: Settings, label: 'Proses' },
  telinga: { icon: Ear, label: 'Dengar' },
  tumbuh: { icon: Sprout, label: 'Pertumbuhan' },
  carta: { icon: ChartLine, label: 'Laporan / carta' },
}

export function ContentIcon({ name, className = 'size-5' }: { name: ContentIconName; className?: string }) {
  const I = CONTENT_ICONS[name]?.icon ?? Heart
  return <I className={className} aria-hidden />
}

/** Round badge used on cards: theme primary background with the accent icon. */
export function IconBadge({ name, tone = 'forest', className }: { name: ContentIconName; tone?: 'forest' | 'plum' | 'soft' | 'ghost'; className?: string }) {
  return (
    <span className={cx('grid size-11 shrink-0 place-items-center rounded-xl', tone === 'forest' ? 'bg-forest text-gold' : tone === 'plum' ? 'bg-plum text-white' : tone === 'ghost' ? 'bg-white/10 text-gold' : 'bg-soft text-forest', className)}>
      <ContentIcon name={name} />
    </span>
  )
}
