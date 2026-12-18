import { useEffect, useState } from 'react'
import { Eye, Save } from 'lucide-react'
import { api, ApiError, type OrganisationProfile, type ProfileActivity, type ProfileCollaboration, type ProfileDocument, type ProfilePerson, type ProfileRepresentative } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { CardListEditor, FileField, GalleryEditor, ImageField, ListEditor, StringListEditor } from '@/components/editors'
import { Alert, Button, ButtonLink, Card, CardHeader, Checkbox, ErrorState, PageHeader, SelectField, SkeletonPage, Tabs, TextArea, TextField } from '@/components/ui'
import { brand } from '@/brand'
import { num } from '@/lib/format'

type Tab = 'umum' | 'kepimpinan' | 'syariah' | 'wakil' | 'usahasama' | 'aktiviti' | 'bukti' | 'agen'
const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return <Card><CardHeader title={title} subtitle={subtitle} /><div className="space-y-4 p-5">{children}</div></Card>
}

/** Penganjur → Profil organisasi: everything on /tentang-kami and the Home proof section. */
export default function OrganisationProfilePage() {
  const q = useApi(['organisation-profile-edit'], api.content.getOrganisationProfileForEdit)
  const [p, setP] = useState<OrganisationProfile | null>(null)
  const [tab, setTab] = useState<Tab>('umum')
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({})
  useEffect(() => { if (q.data) setP(structuredClone(q.data)) }, [q.data])
  const save = useApiMutation((v: OrganisationProfile) => api.content.updateOrganisationProfile(v), { success: 'Profil organisasi disimpan dan dipaparkan di laman awam', silentError: true, onSuccess: () => setFieldErr({}) })
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  if (!p) return <SkeletonPage />
  const set = <K extends keyof OrganisationProfile>(k: K, v: OrganisationProfile[K]) => setP({ ...p, [k]: v })
  const submit = () => save.mutate(p, { onError: (e) => setFieldErr(e instanceof ApiError && e.fields ? e.fields : { _: e.message }) })
  const privateCount = p.people.filter((x) => !x.public).length + p.collaborations.filter((x) => !x.public).length + p.documents.filter((x) => !x.public).length

  return (
    <>
      <Seo title="Profil organisasi · Penganjur" noindex />
      <PageHeader title="Profil organisasi" subtitle={`Organisasi di sebalik ${brand.name}. Dipaparkan di /tentang-kami, laman utama dan halaman ejen.`}
        actions={<><ButtonLink variant="outline" to="/tentang-kami" target="_blank" icon={<Eye className="size-4" />}>Lihat sebagai umum</ButtonLink><Button icon={<Save className="size-4" />} loading={save.isPending} onClick={submit}>Simpan</Button></>} />
      {Object.keys(fieldErr).length > 0 && <Alert tone="bad" className="mb-4" title="Belum disimpan">{Object.values(fieldErr).join(' · ')}</Alert>}
      <Alert tone="warn" className="mb-4" title="Persetujuan sebelum diterbitkan">Pastikan setiap orang, wakil dan organisasi rakan bersetuju sebelum nama atau foto mereka dipaparkan, dan terbitkan surat rakan dalam salinan yang telah disunting (tandatangan dan nombor telefon). Foto mesti rakaman sebenar. {privateCount > 0 && `${privateCount} item kini peribadi (tidak dipaparkan).`}</Alert>
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[
        { id: 'umum', label: 'Umum' }, { id: 'kepimpinan', label: 'Kepimpinan', count: p.people.length }, { id: 'syariah', label: 'Syariah' },
        { id: 'wakil', label: 'Wakil', count: p.representatives.length }, { id: 'usahasama', label: 'Usahasama & dokumen' }, { id: 'aktiviti', label: 'Aktiviti', count: p.activities.length },
        { id: 'bukti', label: 'Bukti (laman utama)' }, { id: 'agen', label: brand.agentLabel },
      ]} />

      <div className="space-y-5">
        {tab === 'umum' && <>
          <Section title="Identiti" subtitle="Nama rasmi, alamat dan nombor pendaftaran diurus oleh Platform Admin dalam Tetapan.">
            <div className="grid gap-4 md:grid-cols-3">
              <TextField label="Nama organisasi" value={p.name} error={fieldErr.name} onChange={(e) => set('name', e.target.value)} />
              <TextField label="Nama pendek" value={p.shortName} onChange={(e) => set('shortName', e.target.value)} />
              <TextField label="Slogan" value={p.slogan} onChange={(e) => set('slogan', e.target.value)} />
            </div>
            <TextArea label="Pengenalan" rows={4} value={p.intro} error={fieldErr.intro} onChange={(e) => set('intro', e.target.value)} />
            <div className="grid gap-4 md:grid-cols-2">
              <TextArea label="Objektif program korban" rows={3} value={p.objective} onChange={(e) => set('objective', e.target.value)} />
              <TextArea label="Visi" rows={3} value={p.vision} onChange={(e) => set('vision', e.target.value)} />
            </div>
          </Section>
          <Section title="Misi"><StringListEditor items={p.mission} onChange={(v) => set('mission', v)} multiline label={(i) => `Misi ${i + 1}`} addLabel="Tambah misi" /></Section>
          <Section title="Bidang tumpuan"><CardListEditor items={p.focusAreas} onChange={(v) => set('focusAreas', v)} /></Section>
          <Section title="Nilai teras"><CardListEditor items={p.coreValues} onChange={(v) => set('coreValues', v)} /></Section>
          <Section title="Kenapa pilih kami" subtitle="Juga dipaparkan di laman utama."><CardListEditor items={p.whyUs} onChange={(v) => set('whyUs', v)} max={9} /></Section>
          <Section title="Proses pelaksanaan"><CardListEditor items={p.process} onChange={(v) => set('process', v)} addLabel="Tambah langkah" max={8} /></Section>
        </>}

        {tab === 'kepimpinan' && <Section title="Kepimpinan" subtitle="Hanya orang yang ditanda 'Papar kepada umum' dipaparkan.">
          {fieldErr.people && <p className="field-error">{fieldErr.people}</p>}
          <ListEditor<ProfilePerson> items={p.people} onChange={(v) => set('people', v)} addLabel="Tambah orang"
            newItem={() => ({ id: uid('ppl'), name: '', knownAs: '', role: '', photoUrl: null, summary: '', credentials: [], quote: '', public: false })}
            title={(x) => <>{x.name || 'Orang baharu'}{x.role && <span className="font-normal text-text-3"> · {x.role}</span>}{!x.public && <span className="ml-2 rounded-full bg-soft px-2 py-0.5 text-xs text-text-2">peribadi</span>}</>}
            render={(x, upd) => (
              <div className="grid gap-4 md:grid-cols-[200px_1fr]">
                <ImageField label="Foto" value={x.photoUrl} onChange={(photoUrl) => upd({ photoUrl })} purpose="profile" aspect="aspect-[4/5]" />
                <div className="space-y-3">
                  <div className="grid gap-3 md:grid-cols-3">
                    <TextField label="Nama penuh" value={x.name} onChange={(e) => upd({ name: e.target.value })} />
                    <TextField label="Dikenali sebagai" value={x.knownAs} onChange={(e) => upd({ knownAs: e.target.value })} hint="pilihan" />
                    <TextField label="Jawatan" value={x.role} onChange={(e) => upd({ role: e.target.value })} />
                  </div>
                  <TextArea label="Ringkasan" rows={2} value={x.summary} onChange={(e) => upd({ summary: e.target.value })} />
                  <TextArea label="Kelayakan & pengalaman (satu setiap baris)" rows={4} value={x.credentials.join('\n')} onChange={(e) => upd({ credentials: e.target.value.split('\n') })} />
                  <TextArea label="Petikan" rows={2} value={x.quote} onChange={(e) => upd({ quote: e.target.value })} />
                  <Checkbox checked={x.public} onChange={(v) => upd({ public: v })} label="Papar kepada umum" description="Tanda hanya selepas persetujuan bertulis diterima." />
                </div>
              </div>
            )} />
        </Section>}

        {tab === 'syariah' && <Section title="Rujukan syariah" subtitle="Dipaparkan dalam profil dan soalan lazim. Minta penasihat syariah menyemak teks sebelum diterbitkan.">
          <TextField label="Penasihat syariah" value={p.shariah.advisorName} onChange={(e) => set('shariah', { ...p.shariah, advisorName: e.target.value })} />
          <TextField label="Keputusan fatwa" value={p.shariah.rulingTitle} onChange={(e) => set('shariah', { ...p.shariah, rulingTitle: e.target.value })} />
          <StringListEditor items={p.shariah.rulingPoints} onChange={(v) => set('shariah', { ...p.shariah, rulingPoints: v })} label={(i) => `Keputusan ${i + 1}`} addLabel="Tambah keputusan" />
          <TextArea label="Pandangan ulama (nota)" rows={3} value={p.shariah.note} onChange={(e) => set('shariah', { ...p.shariah, note: e.target.value })} hint="Petik dalam teks sahaja; jangan gunakan foto tokoh tanpa kebenaran." />
        </Section>}

        {tab === 'wakil' && <Section title="Wakil di luar negara" subtitle="Secara lalai hanya negara dipaparkan. Papar nama dan foto hanya dengan persetujuan wakil dan jika selamat di kawasan mereka.">
          {fieldErr.representatives && <p className="field-error">{fieldErr.representatives}</p>}
          <ListEditor<ProfileRepresentative> items={p.representatives} onChange={(v) => set('representatives', v)} addLabel="Tambah wakil"
            newItem={() => ({ id: uid('wkl'), name: '', country: '', region: '', continent: 'afrika', photoUrl: null, showName: false })}
            title={(x) => <>{x.country || 'Wakil baharu'}{x.region && ` · ${x.region}`}<span className="font-normal text-text-3"> · {x.name || 'tiada nama'}{x.showName ? '' : ' (nama disembunyikan)'}</span></>}
            render={(x, upd) => (
              <div className="grid gap-4 md:grid-cols-[160px_1fr]">
                <ImageField label="Foto" value={x.photoUrl} onChange={(photoUrl) => upd({ photoUrl })} purpose="profile" aspect="aspect-square" />
                <div className="grid gap-3 md:grid-cols-2">
                  <TextField label="Nama" value={x.name} onChange={(e) => upd({ name: e.target.value })} />
                  <TextField label="Negara" value={x.country} onChange={(e) => upd({ country: e.target.value })} />
                  <TextField label="Wilayah / bandar" value={x.region} onChange={(e) => upd({ region: e.target.value })} />
                  <SelectField label="Rantau" value={x.continent} onChange={(e) => upd({ continent: e.target.value as ProfileRepresentative['continent'] })}>
                    <option value="afrika">Afrika</option><option value="asia">Asia</option><option value="lain">Lain-lain</option>
                  </SelectField>
                  <div className="md:col-span-2"><Checkbox checked={x.showName} onChange={(v) => upd({ showName: v })} label="Papar nama dan foto kepada umum" /></div>
                </div>
              </div>
            )} />
        </Section>}

        {tab === 'usahasama' && <>
          <Section title="Pengalaman usahasama" subtitle="Korban yang diuruskan bagi NGO lain. Papar nama rakan hanya dengan persetujuan mereka; jumlah keseluruhan sentiasa dipaparkan.">
            <p className="text-sm text-text-2">Jumlah: <strong>{num(p.collaborations.reduce((s, c) => s + (c.animals || 0), 0))} ekor</strong> bagi {p.collaborations.length} rakan.</p>
            <ListEditor<ProfileCollaboration> items={p.collaborations} onChange={(v) => set('collaborations', v)} addLabel="Tambah rakan"
              newItem={() => ({ id: uid('ush'), partner: '', animals: 0, public: false })} title={(x) => `${x.partner || 'Rakan baharu'} · ${num(x.animals || 0)} ekor${x.public ? '' : ' (peribadi)'}`}
              render={(x, upd) => (
                <div className="grid gap-3 md:grid-cols-[1fr_160px_auto] md:items-end">
                  <TextField label="Rakan" value={x.partner} onChange={(e) => upd({ partner: e.target.value })} />
                  <TextField label="Bilangan haiwan" type="number" min={0} value={x.animals || ''} onChange={(e) => upd({ animals: Number(e.target.value) })} />
                  <div className="pb-2"><Checkbox checked={x.public} onChange={(v) => upd({ public: v })} label="Papar nama" /></div>
                </div>
              )} />
          </Section>
          <Section title="Dokumen kerjasama" subtitle="Surat rakan dan pihak berautoriti. Muat naik salinan yang telah disunting sahaja.">
            {fieldErr.documents && <p className="field-error">{fieldErr.documents}</p>}
            <ListEditor<ProfileDocument> items={p.documents} onChange={(v) => set('documents', v)} addLabel="Tambah dokumen"
              newItem={() => ({ id: uid('dok'), title: '', issuer: '', date: '', summary: '', fileUrl: null, public: false })} title={(x) => `${x.title || 'Dokumen baharu'}${x.public ? '' : ' (peribadi)'}`}
              render={(x, upd) => (
                <div className="grid gap-3 md:grid-cols-2">
                  <TextField label="Tajuk" value={x.title} onChange={(e) => upd({ title: e.target.value })} />
                  <TextField label="Dikeluarkan oleh" value={x.issuer} onChange={(e) => upd({ issuer: e.target.value })} />
                  <TextField label="Tarikh" type="date" value={x.date} onChange={(e) => upd({ date: e.target.value })} />
                  <FileField label="Fail (PDF atau imej)" value={x.fileUrl} onChange={(fileUrl) => upd({ fileUrl })} />
                  <TextArea className="md:col-span-2" label="Ringkasan" rows={2} value={x.summary} onChange={(e) => upd({ summary: e.target.value })} />
                  <div className="md:col-span-2"><Checkbox checked={x.public} onChange={(v) => upd({ public: v })} label="Papar kepada umum" description="Ringkasan dipaparkan; fail boleh dibuka jika dimuat naik." /></div>
                </div>
              )} />
          </Section>
        </>}

        {tab === 'aktiviti' && <Section title="Aktiviti">
          <ListEditor<ProfileActivity> items={p.activities} onChange={(v) => set('activities', v)} addLabel="Tambah aktiviti"
            newItem={() => ({ id: uid('akt'), title: '', text: '', photos: [] })} title={(x) => x.title || 'Aktiviti baharu'}
            render={(x, upd) => (
              <div className="space-y-3">
                <TextField label="Tajuk" value={x.title} onChange={(e) => upd({ title: e.target.value })} />
                <TextArea label="Penerangan" rows={3} value={x.text} onChange={(e) => upd({ text: e.target.value })} />
                <div><p className="field-label">Foto</p><GalleryEditor items={x.photos} onChange={(photos) => upd({ photos })} purpose="profile" max={6} /></div>
              </div>
            )} />
        </Section>}

        {tab === 'bukti' && <>
          <Section title="Bahagian bukti di laman utama" subtitle="Angka dan foto sebenar pelaksanaan. Jangan gunakan imej ilustrasi atau testimoni rekaan.">
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="Tajuk" value={p.proof.title} onChange={(e) => set('proof', { ...p.proof, title: e.target.value })} />
              <TextField label="Nota sumber" value={p.proof.note} onChange={(e) => set('proof', { ...p.proof, note: e.target.value })} hint="cth. dari mana angka diambil" />
            </div>
            <ListEditor items={p.proof.stats} onChange={(stats) => set('proof', { ...p.proof, stats })} max={4} addLabel="Tambah angka" newItem={() => ({ value: '', label: '' })} title={(x) => `${x.value} ${x.label}`.trim() || 'Angka baharu'}
              render={(x, upd) => <div className="grid gap-3 md:grid-cols-[160px_1fr]"><TextField label="Angka" value={x.value} onChange={(e) => upd({ value: e.target.value })} /><TextField label="Label" value={x.label} onChange={(e) => upd({ label: e.target.value })} /></div>} />
          </Section>
          <Section title="Galeri bukti" subtitle="Foto pertama dipaparkan paling besar."><GalleryEditor items={p.proof.gallery} onChange={(gallery) => set('proof', { ...p.proof, gallery })} purpose="proof" /></Section>
        </>}

        {tab === 'agen' && <Section title={`Faedah menjadi ${brand.agentLabel.toLowerCase()}`} subtitle={`Dipaparkan di /agen/daftar dan bahagian "Jadi ${brand.agentLabel.toLowerCase()}" laman utama. Kit closing diurus di halaman Kit ${brand.agentLabel.toLowerCase()}.`}>
          <CardListEditor items={p.agentBenefits} onChange={(v) => set('agentBenefits', v)} max={6} />
        </Section>}
      </div>
      <div className="mt-6 flex justify-end"><Button icon={<Save className="size-4" />} loading={save.isPending} onClick={submit}>Simpan profil</Button></div>
    </>
  )
}
