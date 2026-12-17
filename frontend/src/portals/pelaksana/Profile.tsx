import { useNavigate } from 'react-router'
import { LogOut, MapPin } from 'lucide-react'
import { api, useSession } from '@/api'
import { useApi, queryClient } from '@/app/query'
import { StatusChip } from '@/components/StatusChip'
import { Button, cx } from '@/components/ui'
import { fmtDate, num } from '@/lib/format'
import { useLang, useT } from './i18n'

export default function ProfilePage() {
  const { t } = useT()
  const { lang, setLang } = useLang()
  const nav = useNavigate()
  const name = useSession((s) => s.name)
  const sub = useSession((s) => s.subjectId)
  const reports = useApi(['my-reports'], api.reports.listMyReports)
  const animals = useApi(['field-animals'], api.animals.listFieldAnimals)
  return (
    <div className="space-y-4 pb-20">
      <section className="rounded-card bg-forest p-5 text-white">
        <p className="text-xs font-bold uppercase tracking-wider text-gold">{t('implementer')}</p>
        <p className="mt-1 text-xl font-extrabold">{name}</p>
        <p className="text-sm text-white/80">{animals.data?.[0]?.country ?? ''} · {sub}</p>
        <p className="mt-2 text-sm text-white/80">{[...new Set(animals.data?.map((a) => a.programmeTitle))].join(' · ')}</p>
      </section>
      <section className="rounded-card bg-white p-4 shadow-sm">
        <p className="font-bold">{t('language')}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">{(['en', 'bm'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={cx('min-h-12 rounded-xl border-2 font-bold', lang === l ? 'border-forest bg-forest text-white' : 'border-line')}>{l === 'en' ? 'English' : 'Bahasa Melayu'}</button>)}</div>
      </section>
      <section className="rounded-card bg-white p-4 shadow-sm">
        <p className="font-bold">{t('submittedReports')}</p>
        <ul className="mt-2 divide-y divide-line">{(reports.data ?? []).map((r) => (
          <li key={r.id} className="py-3 text-sm"><div className="flex items-start justify-between gap-2"><span className="flex items-start gap-1.5 font-semibold"><MapPin className="mt-0.5 size-4 shrink-0 text-forest" />{r.location}</span><StatusChip status={r.reviewed ? 'disemak' : 'belum_disemak'} /></div>
            <p className="mt-1 pl-5.5 text-xs text-text-3">{fmtDate(r.date)} · {num(r.estFamilies)} {t('families').toLowerCase()} · {r.animalTags.length} {t('animals').toLowerCase()}</p></li>
        ))}{!reports.data?.length && <li className="py-3 text-sm text-text-3">{t('none')}</li>}</ul>
      </section>
      <Button variant="outline" size="lg" className="w-full" icon={<LogOut className="size-5" />} onClick={async () => { await api.auth.logout(); queryClient.clear(); nav('/pelaksana/log-masuk', { replace: true }) }}>{t('signOut')}</Button>
    </div>
  )
}
