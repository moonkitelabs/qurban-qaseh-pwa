import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '@/api'
import { queryClient } from '@/app/query'
import { Logo } from '@/components/domain'
import { Alert, Button, TextField } from '@/components/ui'
import { useLang, useT } from './i18n'

export default function LoginPage() {
  const { t } = useT()
  const { lang, setLang } = useLang()
  const nav = useNavigate()
  const [email, setEmail] = useState('kemboja@pelaksana.korbankasih.com')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const go = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr(null)
    try { await fn(); queryClient.clear(); nav('/pelaksana', { replace: true }) } catch (e) { setErr(e instanceof Error ? e.message : 'Error') } finally { setBusy(false) }
  }
  return (
    <div className="flex min-h-screen flex-col bg-forest px-5 py-8 text-white">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col">
        <div className="flex items-center justify-between"><Logo light /><button type="button" className="min-h-9 rounded-full border border-white/25 px-3 text-xs font-bold uppercase" onClick={() => setLang(lang === 'en' ? 'bm' : 'en')}>{lang === 'en' ? 'BM' : 'EN'}</button></div>
        <h1 className="mt-10 text-3xl font-extrabold">Field app</h1>
        <p className="mt-2 text-white/80">{t('fieldAppSub')}</p>
        <form className="mt-8 space-y-4 rounded-card bg-white p-5 text-ink" onSubmit={(e) => { e.preventDefault(); go(() => api.auth.staffLogin({ email, password: pw })) }}>
          <TextField label={t('email')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField label={t('password')} type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} hint="Demo: any password" />
          {err && <Alert tone="bad">{err}</Alert>}
          <Button type="submit" className="w-full" size="lg" loading={busy}>{t('signIn')}</Button>
        </form>
        <Button variant="accent" size="lg" className="mt-4 w-full" disabled={busy} onClick={() => go(() => api.demo.demoLogin('pelaksana-kh'))}>{t('demoSignIn')}</Button>
      </div>
    </div>
  )
}
