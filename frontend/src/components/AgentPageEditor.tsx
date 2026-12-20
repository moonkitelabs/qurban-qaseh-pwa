/** Halaman ejen form (application step and ejen portal), live review flags, and the full-page preview. */
import type { ReactNode } from 'react'
import { AlertTriangle, Eye } from 'lucide-react'
import type { AgentPageContent, AgentPageFlag, AgentPublicPage, AgentSocialKind, OrgType, ProgrammeCard } from '@/api/types'
import { brand } from '@/brand'
import { PAGE_LIMITS, SOCIAL_KINDS, resolveProgrammes } from '@/lib/agentPage'
import { ActivePage } from '@/portals/public/AgentPage'
import { GalleryEditor, ImageField, ListEditor } from './editors'
import { Alert, Button, Checkbox, Modal, SelectField, TextArea, TextField, cx } from './ui'

export interface PageMeta { code: string; orgName: string; orgType: OrgType; state: string }

const count = (v: string, max: number) => <span className={cx('tabular-nums', v.length > max && 'font-bold text-bad')}>{v.length}/{max}</span>

function Section({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <legend className="sr-only">{title}</legend>
      <div><h3 className="text-base font-extrabold" aria-hidden>{title}</h3>{sub && <p className="mt-0.5 text-sm text-text-3">{sub}</p>}</div>
      {children}
    </fieldset>
  )
}

export function AgentPageEditor({ value: c, onChange, errors = {}, programmes, disabled, individual }: {
  value: AgentPageContent; onChange: (c: AgentPageContent) => void; errors?: Record<string, string>; programmes: ProgrammeCard[]; disabled?: boolean
  /** An individual ejen shows a profile photo where an organisation shows its logo. */
  individual?: boolean
}) {
  const set = (patch: Partial<AgentPageContent>) => onChange({ ...c, ...patch })
  const setContact = (patch: Partial<AgentPageContent['contact']>) => set({ contact: { ...c.contact, ...patch } })
  const chosen = (id: string) => c.programmes.find((p) => p.programmeId === id)
  const toggleProgramme = (id: string, on: boolean) => set({ programmes: on ? [...c.programmes, { programmeId: id, note: '' }] : c.programmes.filter((p) => p.programmeId !== id) })
  const setNote = (id: string, note: string) => set({ programmes: c.programmes.map((p) => (p.programmeId === id ? { ...p, note } : p)) })
  return (
    <div className={cx('space-y-6', disabled && 'pointer-events-none opacity-60')} aria-disabled={disabled || undefined}>
      <Section title="Identiti" sub="Nama, jenis dan negeri organisasi diambil daripada permohonan yang diluluskan.">
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <div>
            <ImageField label={individual ? 'Foto profil *' : 'Logo organisasi *'} hint={individual ? 'Dipaparkan kepada umum di halaman ejen dan poster anda. Gambar wajah yang jelas dan sopan.' : undefined} value={c.logoUrl} onChange={(logoUrl) => set({ logoUrl })} purpose="agent_logo" aspect="aspect-square" accept="image/jpeg,image/png,image/webp,image/svg+xml" />
            {errors.logoUrl && <p className="field-error mt-1">{errors.logoUrl}</p>}
          </div>
          <div>
            <ImageField label="Foto muka depan (pilihan)" value={c.coverUrl} onChange={(coverUrl) => set({ coverUrl })} purpose="agent_cover" aspect="aspect-[3/1]" hint="Foto lebar, sebaiknya 1600 × 530 px. Aktiviti organisasi anda, bukan foto haiwan dari internet." />
          </div>
        </div>
        <TextField label="Slogan *" value={c.tagline} maxLength={PAGE_LIMITS.tagline + 20} error={errors.tagline} onChange={(e) => set({ tagline: e.target.value })}
          hint={<>Satu ayat tentang organisasi anda · {count(c.tagline, PAGE_LIMITS.tagline)}</>} />
      </Section>

      <Section title="Mesej daripada kami" sub="Kenapa organisasi anda berkongsi program qurban ini. Jangan sertakan harga, nombor akaun atau arahan bayaran.">
        <TextArea label="Mesej" rows={5} value={c.message} error={errors.message} onChange={(e) => set({ message: e.target.value })} hint={count(c.message, PAGE_LIMITS.message)} />
        <Checkbox checked={!!c.signatory} onChange={(on) => set({ signatory: on ? { name: '', position: '' } : null })} label="Tandatangan mesej dengan nama dan jawatan" />
        {c.signatory && (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Nama" value={c.signatory.name} maxLength={PAGE_LIMITS.signatory} onChange={(e) => set({ signatory: { ...c.signatory!, name: e.target.value } })} />
            <TextField label="Jawatan" value={c.signatory.position} maxLength={PAGE_LIMITS.signatory} onChange={(e) => set({ signatory: { ...c.signatory!, position: e.target.value } })} />
          </div>
        )}
        {errors.signatory && <p className="field-error">{errors.signatory}</p>}
      </Section>

      <Section title="Program yang dikongsi" sub="Tiada pilihan bermaksud semua program yang dibuka dipaparkan. Harga dan kuota sentiasa daripada sistem.">
        {!programmes.length && <p className="text-sm text-text-3">Tiada program dibuka buat masa ini.</p>}
        <ul className="space-y-3">
          {programmes.map((p) => {
            const x = chosen(p.id)
            return (
              <li key={p.id} className="rounded-xl border border-line bg-white p-3">
                <Checkbox checked={!!x} onChange={(on) => toggleProgramme(p.id, on)} label={<strong>{p.title}</strong>} description={`${p.country} · ${p.slug}`} />
                {x && <TextField className="mt-2" label="Nota anda (pilihan)" value={x.note} maxLength={PAGE_LIMITS.note + 20} onChange={(e) => setNote(p.id, e.target.value)} hint={<>cth. "Pilihan ramai ahli kami" · {count(x.note, PAGE_LIMITS.note)}</>} />}
              </li>
            )
          })}
        </ul>
        {errors.programmes && <p className="field-error">{errors.programmes}</p>}
      </Section>

      <Section title="Foto komuniti (pilihan)" sub={`Sehingga ${PAGE_LIMITS.gallery} foto aktiviti organisasi anda. Pastikan orang dalam foto bersetuju fotonya disiarkan.`}>
        <GalleryEditor items={c.gallery} onChange={(gallery) => set({ gallery })} purpose="agent_gallery" max={PAGE_LIMITS.gallery} links={false} />
        {errors.gallery && <p className="field-error">{errors.gallery}</p>}
      </Section>

      <Section title="Hubungi (pilihan)" sub="Untuk pertanyaan sahaja. Pelanggan menempah dan membayar sendiri di laman rasmi; amaran penipuan dipaparkan di sebelahnya.">
        <Checkbox checked={c.contact.showWhatsapp} onChange={(showWhatsapp) => setContact({ showWhatsapp })} label="Papar butang WhatsApp" />
        {c.contact.showWhatsapp && <TextField label="No. WhatsApp" inputMode="tel" value={c.contact.whatsapp} error={errors.whatsapp} onChange={(e) => setContact({ whatsapp: e.target.value })} hint="Nombor organisasi atau orang hubungan, cth. 012-3456789" />}
        <Checkbox checked={c.contact.showEmail} onChange={(showEmail) => setContact({ showEmail })} label="Papar e-mel" />
        {c.contact.showEmail && <TextField label="E-mel" type="email" value={c.contact.email} error={errors.email} onChange={(e) => setContact({ email: e.target.value })} />}
        <ListEditor items={c.socials} onChange={(socials) => set({ socials })} max={PAGE_LIMITS.socials} addLabel="Tambah media sosial" empty="Tiada pautan media sosial."
          newItem={() => ({ kind: 'facebook' as AgentSocialKind, url: 'https://' })}
          title={(s) => SOCIAL_KINDS.find((k) => k.kind === s.kind)?.label}
          render={(s, setS) => (
            <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <SelectField label="Jenis" value={s.kind} onChange={(e) => setS({ kind: e.target.value as AgentSocialKind })}>
                {SOCIAL_KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
              </SelectField>
              <TextField label="Pautan" value={s.url} onChange={(e) => setS({ url: e.target.value.trim() })} inputMode="url" />
            </div>
          )} />
        {errors.socials && <p className="field-error">{errors.socials}</p>}
      </Section>
    </div>
  )
}

/** Live list of things the reviewer will look at. */
export function PageFlags({ flags, reviewer }: { flags: AgentPageFlag[]; reviewer?: boolean }) {
  if (!flags.length) return null
  return (
    <Alert tone="warn" icon={<AlertTriangle className="size-5 text-warn" />} title={reviewer ? `${flags.length} perkara untuk disemak` : 'Penyemak akan meneliti perkara ini'}>
      <ul className="mt-1 space-y-1.5">
        {flags.map((f, i) => (
          <li key={i}><strong>{f.label}:</strong> {f.reason}<br /><span className="font-mono text-xs text-text-2">{f.excerpt}</span></li>
        ))}
      </ul>
      {!reviewer && <p className="mt-2 text-xs">{brand.agentLabel} tidak boleh mengutip wang atau memberi arahan bayaran. Semua bayaran dibuat terus kepada penganjur.</p>}
    </Alert>
  )
}


/** Build the public view in the browser, for previews. */
export function previewPage(meta: PageMeta, content: AgentPageContent, open: ProgrammeCard[]): Extract<AgentPublicPage, { active: true }> {
  const r = resolveProgrammes(content, open)
  return {
    active: true, code: meta.code, orgName: meta.orgName, orgType: meta.orgType, state: meta.state, starter: false,
    content: { ...content, gallery: content.gallery.filter((g) => !!g.url) },
    programmes: r.list, featuredSlug: null, featuredClosed: false,
  }
}

export function PreviewButton({ onClick, children = 'Pratonton' }: { onClick: () => void; children?: ReactNode }) {
  return <Button variant="outline" icon={<Eye className="size-4" />} onClick={onClick}>{children}</Button>
}

/** Full-page preview in a large dialog. Links inside are inert. */
export function AgentPagePreview({ open, onClose, meta, content, programmes, title, footer, top }: {
  open: boolean; onClose: () => void; meta: PageMeta; content: AgentPageContent | null; programmes: ProgrammeCard[]; title?: ReactNode; footer?: ReactNode
  /** Shown above the page (review details). */
  top?: ReactNode
}) {
  return (
    <Modal open={open} onClose={onClose} size="xl" title={title ?? `Pratonton · /e/${meta.code}`} footer={footer}>
      {top && <div className="mb-4 space-y-3">{top}</div>}
      {content ? (
        <div className={cx('-mx-5 -mb-4 overflow-hidden bg-bg', top ? 'border-t border-line' : '-mt-4')} inert>
          <ActivePage p={previewPage(meta, content, programmes)} preview />
        </div>
      ) : <p className="text-sm text-text-3">Tiada kandungan.</p>}
    </Modal>
  )
}
