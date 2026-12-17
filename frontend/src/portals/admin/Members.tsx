import { useState } from 'react'
import { BadgeCheck, Download, FileSpreadsheet, Upload, Users } from 'lucide-react'
import { api, type ImportPreview, type MemberRecord } from '@/api'
import { useApi, useApiMutation } from '@/app/query'
import { Seo } from '@/components/Seo'
import { DataTable, FilterSelect, SearchInput, useTableState, type Column } from '@/components/DataTable'
import { ImportPreviewTable } from '@/components/ImportPreviewTable'
import { StatusChip } from '@/components/StatusChip'
import { FileUploadMock } from '@/components/inputs'
import { Alert, Button, Card, CardHeader, Checkbox, Modal, PageHeader, RadioCard, StatTile, toast } from '@/components/ui'
import { fmtDate, fmtDateTime, num } from '@/lib/format'
import { downloadText } from '@/lib/csv'

export const SAMPLE_CSV = `no_keahlian,no_kp,nama,koperasi,emel,telefon,status
AGK-100500,920815-10-5678,Nur Hidayah binti Kassim,Koperasi Peneroka Pahang Berhad,nurhidayah.kassim@gmail.com,017-2234567,aktif
AGK-100501,880404-06-5121,Mohd Ridzuan bin Kamal,Koperasi Peneroka Pahang Berhad,ridzuan.kamal88@gmail.com,013-9981234,aktif
AGK-100502,910630-03-5442,Nor Azlina binti Jusoh,Koperasi Guru Kelantan Berhad,azlina.jusoh@yahoo.com,019-9087766,aktif
AGK-100245,850312-10-5524,Siti Aminah binti Omar,Koperasi Guru Selangor Berhad,siti.aminah@gmail.com,012-3456789,aktif
AGK-100388,900101-14-5521,Ahmad Fauzi bin Rahim,Koperasi Pesara Kerajaan Malaysia Berhad,ahmad.fauzi90@yahoo.com,019-8812345,aktif
AGK-100977,780220-08-6612,Rosli bin Hassan,Koperasi Peneroka Felda Berhad,rosli.hassan78@gmail.com,013-4471209,tidak_aktif
AGK-100503,950212-01-6633,Farhan bin Mazlan,,farhan.mazlan@gmail.com,011-23345566,aktif
AGK-10050X,870101-10-1111,Baris Ralat Contoh,Koperasi Contoh,ralat@contoh.com,012-0000000,aktif
AGK-100504,8801-10-5555,Zuraidah binti Ahmad,Koperasi Tentera Berhad,zuraidah.a@gmail.com,012-4455667,aktif
AGK-100505,930909-14-5878,Hazwan bin Roslan,Koperasi Kakitangan Kerajaan Selangor Berhad,hazwan.roslan@outlook.com,017-6655443,aktif
AGK-100506,790512-11-5020,Rohani binti Yaakob,Koperasi Jururawat Malaysia Berhad,rohani.y79@gmail.com,019-3344221,aktif
AGK-100507,820707-05-5339,Kamaruddin bin Said,Koperasi Pesara Kerajaan Malaysia Berhad,kamaruddin.said@yahoo.com,013-2211998,aktif`

function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [file, setFile] = useState<{ name: string; content: string } | null>(null)
  const [full, setFull] = useState(false)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const confirm = useApiMutation(() => api.admin.confirmImport({ fileName: file!.name, content: file!.content, fullImport: full }), { success: (r) => `Import selesai: ${r.added} ditambah, ${r.updated} dikemas kini`, onSuccess: () => close() })
  const close = () => { setFile(null); setPreview(null); setErr(null); setFull(false); onClose() }
  const runPreview = async () => {
    setBusy(true); setErr(null)
    try { setPreview(await api.admin.previewImport({ fileName: file!.name, content: file!.content, fullImport: full })) } catch (e) { setErr(e instanceof Error ? e.message : 'Ralat') } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={close} size="xl" title={preview ? 'Semak pratonton import' : 'Import senarai ahli ANGKASA'} footer={preview ? <>
      <Button variant="ghost" onClick={() => setPreview(null)}>Kembali</Button>
      <Button loading={confirm.isPending} onClick={() => confirm.mutate(undefined)}>Sahkan import ({num(preview.added + preview.updated)} rekod)</Button>
    </> : <>
      <Button variant="ghost" onClick={close}>Batal</Button>
      <Button disabled={!file} loading={busy} onClick={runPreview}>Pratonton</Button>
    </>}>
      {preview ? <ImportPreviewTable p={preview} /> : (
        <div className="space-y-4">
          <p className="text-sm text-text-2">Muat naik fail CSV atau XLSX daripada ANGKASA. Lajur yang dikenali: no. keahlian, IC, nama, koperasi, e-mel, telefon, status. Rekod dikemas kini mengikut nombor keahlian.</p>
          {file ? (
            <FileUploadMock label="Fail senarai ahli" value={file.name} onChange={() => setFile(null)} />
          ) : (
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-sand bg-white p-6 text-center hover:border-forest">
              <FileSpreadsheet className="size-8 text-forest" aria-hidden />
              <span className="font-bold">Pilih fail CSV / XLSX</span><span className="text-xs text-text-3">Demo: fail CSV dibaca terus dalam pelayar</span>
              <input type="file" accept=".csv,.xlsx" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const content = f.name.endsWith('.csv') ? await f.text() : SAMPLE_CSV; setFile({ name: f.name, content }) }} />
            </label>
          )}
          {!file && <div className="flex flex-wrap gap-2"><Button variant="accent" icon={<Upload className="size-4" />} onClick={() => setFile({ name: 'senarai_ahli_angkasa_dis2026.csv', content: SAMPLE_CSV })}>Guna fail contoh (termasuk AGK-100500)</Button><Button variant="ghost" icon={<Download className="size-4" />} onClick={() => downloadText('contoh_senarai_ahli.csv', SAMPLE_CSV)}>Muat turun fail contoh</Button></div>}
          <Checkbox checked={full} onChange={setFull} label="Import penuh (nyahaktifkan yang tiada)" description="Ahli yang tiada dalam fail akan ditanda tidak aktif. Gunakan hanya untuk senarai lengkap daripada ANGKASA." />
          {full && <Alert tone="warn">Import penuh dengan fail contoh akan menyahaktifkan hampir semua ahli sampel. Biarkan tidak bertanda untuk demo biasa.</Alert>}
          {err && <Alert tone="bad">{err}</Alert>}
        </div>
      )}
    </Modal>
  )
}

export default function Members() {
  const sum = useApi(['member-summary'], api.admin.getMemberListSummary)
  const imports = useApi(['imports'], api.admin.listImports)
  const settings = useApi(['settings'], api.settings.getSettings)
  const t = useTableState({ perPage: 15, filters: { status: '' } })
  const list = useApi(['members', t.params], () => api.admin.searchMembers(t.params))
  const [open, setOpen] = useState(false)
  const setMode = useApiMutation((mode: 'senarai_diimport') => api.settings.updateSettings('membership', { ...settings.data!.membership, verificationMode: mode }), { success: 'Mod pengesahan disimpan' })
  const cols: Column<MemberRecord>[] = [
    { key: 'no', header: 'No. keahlian', sortKey: 'membershipNo', render: (m) => <span className="whitespace-nowrap font-mono font-bold">{m.membershipNo}</span> },
    { key: 'ic', header: 'IC', render: (m) => <span className="whitespace-nowrap font-mono text-text-2">{m.icMasked}</span> },
    { key: 'name', header: 'Nama', sortKey: 'fullName', render: (m) => m.fullName },
    { key: 'kop', header: 'Koperasi', hideOnMobile: true, render: (m) => <span className="text-text-2">{m.koperasi ?? '-'}</span> },
    { key: 'status', header: 'Status', render: (m) => <StatusChip status={m.status} /> },
    { key: 'ver', header: 'Di Korban Kasih', render: (m) => m.verifiedOnPlatform ? <span className="inline-flex items-center gap-1 text-xs font-bold text-ok"><BadgeCheck className="size-4" />Disahkan</span> : <span className="text-xs text-text-3">Belum</span> },
  ]
  return (
    <>
      <Seo title="Ahli ANGKASA · Platform Admin" noindex />
      <PageHeader title="Senarai ahli ANGKASA" subtitle="Senarai ini menentukan siapa boleh mengesahkan keahlian dan menempah." actions={<Button variant="accent" icon={<Upload className="size-4" />} onClick={() => setOpen(true)}>Import senarai ahli</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile tone="forest" label="Jumlah rekod" value={num(sum.data?.totalDisplay ?? 0)} hint={`Sampel demo: ${num(sum.data?.total ?? 0)} rekod`} icon={<Users className="size-5" />} />
        <StatTile label="Aktif" value={num(sum.data?.active ?? 0)} hint="Dalam sampel" />
        <StatTile label="Tidak aktif" value={num(sum.data?.inactive ?? 0)} hint="Dalam sampel" />
        <StatTile label="Import terakhir" value={sum.data?.lastImportAt ? fmtDate(sum.data.lastImportAt) : '-'} hint={imports.data?.[0]?.fileName} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-5 2xl:grid-cols-[1fr_360px]">
        <DataTable rowKey={(m) => m.membershipNo} columns={cols} rows={list.data?.data} total={list.data?.meta.total} page={t.page} perPage={15} onPage={t.setPage} sort={t.sort} onSort={t.setSort}
          loading={list.isFetching} error={list.error} onRetry={() => list.refetch()}
          toolbar={<>
            <SearchInput className="min-w-60 flex-1" value={t.searchInput} onChange={t.setSearchInput} placeholder="Cari no. keahlian, nama atau IC penuh" />
            <FilterSelect label="Status" value={t.filters.status} onChange={(v) => t.setFilter('status', v)} options={[{ value: '', label: 'Semua status' }, { value: 'aktif', label: 'Aktif' }, { value: 'tidak_aktif', label: 'Tidak aktif' }]} />
            <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={async () => { const csv = await api.exports.exportCsv('members', { ...t.params }); downloadText('ahli_angkasa.csv', csv); toast.ok('CSV dimuat turun') }}>CSV</Button>
          </>} />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-1 2xl:content-start">
          <Card>
            <CardHeader title="Mod pengesahan" subtitle="Sumber rekod untuk pengesahan keahlian" />
            <div className="space-y-2 p-4">
              <RadioCard name="mode" checked={settings.data?.membership.verificationMode !== 'api_angkasa'} onSelect={() => setMode.mutate('senarai_diimport')} title="Senarai diimport" description="Fail daripada ANGKASA diimport secara berkala oleh admin" right={<StatusChip status="aktif" />} />
              <RadioCard name="mode" checked={false} onSelect={() => undefined} disabled title="API ANGKASA" description="Semakan masa nyata terus dengan ANGKASA" right={<span className="rounded-full bg-soft px-2 py-0.5 text-xs font-bold text-forest">Akan datang</span>} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Sejarah import" />
            <ul className="divide-y divide-line">{imports.data?.map((i) => (
              <li key={i.id} className="px-5 py-3 text-sm">
                <p className="truncate font-semibold">{i.fileName}</p>
                <p className="text-xs text-text-3">{fmtDateTime(i.at)} · {i.by}</p>
                <p className="mt-1 text-xs"><span className="text-ok">+{num(i.added)}</span> · <span className="text-forest">{num(i.updated)} dikemas kini</span> · <span className="text-warn">{num(i.deactivated)} dinyahaktif</span> · <span className="text-bad">{i.errors} ralat</span></p>
              </li>
            ))}</ul>
          </Card>
        </div>
      </div>
      <ImportModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}
