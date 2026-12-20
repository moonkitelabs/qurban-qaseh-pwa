// End-to-end: the 10 demo scripts (README) through the front end's own HTTP client (frontend/src/api/http)
// against a running API with DEMO_ENDPOINTS=true. Each step calls what the screens call, so the wire format
// (snake_case ⇄ camelCase, envelopes, errors) is checked as well as behaviour.
//
// From backend/ with the API up (docker compose up -d api) and the demo data loaded:
//   VITE_API_BASE_URL=http://localhost:8000 node --import ./database/seeders/demo/register.mjs \
//     --experimental-strip-types --no-warnings tests/E2E/demo-scripts.ts
import { httpApi as api } from '@/api/http'
import { ApiError, type CreateBookingInput } from '@/api/types'
import { getSession } from '@/api/session'

let passed = 0
const failures: string[] = []
let current = ''

function check(cond: unknown, what: string) {
  if (cond) passed++
  else failures.push(`${current}: ${what}`)
}

async function script(name: string, fn: () => Promise<void>) {
  current = name
  const before = failures.length
  try {
    await fn()
  } catch (e) {
    failures.push(`${name}: threw ${e instanceof ApiError ? `${e.status} ${e.code} ${e.message}` : String(e)}`)
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} ${name}`)
}

const as = (persona: Parameters<typeof api.demo.demoLogin>[0]) => api.demo.demoLogin(persona)
const guest = () => as('pelanggan-tetamu')
const payer = (n: string) => ({ name: `${n} bin Ujian`, email: `${n.toLowerCase()}.e2e@example.com`, emailConfirmation: `${n.toUpperCase()}.e2e@example.com`, phone: '012-3456780' })

function booking(over: Partial<CreateBookingInput> = {}): CreateBookingInput {
  return { programmeSlug: 'chad-2027', packageType: 'bahagian_lembu', quantity: 1, participants: ['Peserta Ujian'], payer: payer('Hakim'),
    marketingConsent: true, paymentMethod: 'FPX', referralCode: null, wakalahAccepted: true, ...over }
}

async function bookAndPay(input: CreateBookingInput, outcome: 'berjaya' | 'gagal' = 'berjaya') {
  await guest()
  const b = await api.bookings.createBooking(input)
  await api.payments.getGatewayBill(b.ref)
  const sim = await api.payments.simulateGateway({ ref: b.ref, outcome, method: input.paymentMethod, bank: input.paymentMethod === 'FPX' ? 'Maybank2u' : null })
  return { ...b, returnUrl: (sim as { returnUrl: string }).returnUrl }
}

/** Ejen responses must never carry customer contact details. */
function noPersonalData(json: unknown, emails: string[], anyContact = true) {
  const s = JSON.stringify(json)
  // Lists of customers' bookings carry no contact details at all (the ejen's own profile may).
  if (anyContact) check(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(s), 'no email address in an ejen response')
  if (anyContact) check(!/\+?60\d{8,10}|01\d-?\d{7,8}/.test(s), 'no phone number in an ejen response')
  for (const e of emails) check(!s.includes(e), `no ${e}`)
}

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 15, 4, 0, 9, 251, 3, 253, 227, 85, 242, 156, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130])

const state: { s1?: { ref: string; token: string } } = {}

await api.demo.resetDemo()

await script('1. Search customer', async () => {
  await guest()
  const list = await api.programmes.listProgrammes()
  check(list.some((p) => p.slug === 'chad-2027'), 'Chad 2027 listed')
  const p = await api.programmes.getProgramme('chad-2027')
  check(p.packages.every((k) => k.type !== 'kambing'), 'lembu only')
  const b = await bookAndPay(booking({ quantity: 2, participants: ['Ali bin Abu', 'Abu bin Bakar (arwah)'] }))
  check(b.returnUrl.includes(`/bayar/${b.ref}/keputusan?t=${b.token}`), 'return URL carries the token')
  const r = await api.payments.getPaymentResult(b.ref, b.token)
  check(r.status === 'dibayar' && r.bank === 'Maybank2u', 'paid by FPX Maybank2u')
  check(r.statusPath === `/s/${b.ref}-${b.token}`, 'status path')
  const s = await api.status.getStatus(`${b.ref}-${b.token}`)
  check(s.participants.length === 2 && s.participants.every((x) => x.animalTag && x.shareNo), 'both names on a cow with a share number')
  check(s.participants[1].name.endsWith('(arwah)'), '(arwah) kept')
  state.s1 = b
})

await script('2. Referred customer (MAF03)', async () => {
  await guest()
  const ref = await api.agents.checkReferral('MAF03', 'chad-2027')
  check(ref.valid && ref.code === 'MAF03', 'MAF03 link valid')
  const page = await api.agentPages.getPublicAgentPage('MAF03', 'chad-2027')
  check(!!page, 'ejen page')
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((x) => `Nama ${x} bin Ujian`)
  const b = await bookAndPay(booking({ packageType: 'seekor_lembu', participants: names, quantity: 1, paymentMethod: 'DuitNow QR', referralCode: 'MAF03', payer: payer('Rujukan') }))
  await as('agen-maf03')
  const tx = await api.agents.listReferredTransactions({ perPage: 50 })
  const row = tx.data.find((t) => t.ref === b.ref)
  check(row && row.commissionSen === Math.round(row.amountSen * 0.06), 'commission at 6%')
  noPersonalData(tx, ['rujukan.e2e@example.com', 'Rujukan bin Ujian', 'Nama A bin Ujian'])
})

await script('3. Implementer to customer', async () => {
  const b = state.s1!
  await guest()
  const tags = [...new Set((await api.status.getStatus(`${b.ref}-${b.token}`)).participants.map((p) => p.animalTag!))]
  const tag = tags[0]
  await as('pelaksana-td')
  const field = await api.animals.getFieldAnimal(tag)
  noPersonalData(field, ['hakim.e2e@example.com', 'Hakim bin Ujian'], false)
  check(JSON.stringify(field).includes('Ali bin Abu'), 'Pelaksana see participant names')
  // Certificates open once every animal in the booking is slaughtered (the names may sit on two cows).
  for (const t of tags) await api.animals.updateFieldAnimalStatus(t, 'disembelih')
  const up = await api.media.requestUploadUrl({ animalTag: tag, type: 'video', mime: 'video/mp4', sizeBytes: 1000, capturedAt: new Date().toISOString(), label: `Video sembelihan ${tag}` })
  await api.media.completeUpload(up.mediaId)
  const animal = await api.animals.listFieldAnimals()
  const programmeId = animal.find((a) => a.tag === tag)?.programmeId ?? 'prg-td27'
  const rep = await api.reports.submitReport({ clientUuid: crypto.randomUUID(), programmeId, location: 'Kampung Ujian', date: new Date().toISOString().slice(0, 10),
    estFamilies: 100, meatPacks: 200, animalTags: [tag], photos: ['Agihan', 'Penerima', 'Pek daging'], queuedOffline: true })
  check(rep.queuedOffline === true, 'offline report accepted')
  await as('penganjur')
  const reps = await api.reports.listReports()
  const mine = reps.find((r) => r.id === rep.id)
  check(mine && !mine.reviewed, 'report waiting for review')
  await api.reports.reviewReport(rep.id)
  await guest()
  const s = await api.status.getStatus(`${b.ref}-${b.token}`)
  const a = s.animals.find((x) => x.tag === tag)
  check(a && a.media.some((m) => m.id === up.mediaId), 'status page shows the video')
  check(s.reports.some((r) => r.id === rep.id), 'status page shows the report')
  const cert = await api.status.getCertificate(b.ref, 1, b.token)
  check(cert && JSON.stringify(cert).includes('Ali bin Abu'), 'certificate for the first name')
})

await script('4. Returning customer (Tempahan saya)', async () => {
  await guest()
  await api.customers.requestCustomerOtp({ email: 'siti.aminah@gmail.com' })
  const v = await api.customers.verifyCustomerOtp({ email: 'siti.aminah@gmail.com', code: '123456' })
  check(v.name === 'Siti Aminah binti Omar' && getSession().role === 'pelanggan', 'signed in as Siti')
  const mine = await api.customers.listMyBookings()
  const seasons = new Set(mine.map((b) => b.programme.season))
  check(mine.length >= 2 && seasons.size >= 2, 'bookings in more than one season')
  const past = mine.find((b) => b.programme.season === '1447H')
  check(!!past, 'a 1447H booking')
  if (past) {
    const t = await api.customers.getRebookTemplate(past.ref)
    check(t.names.length > 0 && t.programmeSlug === 'chad-2027', 'rebook with the same names into the open season')
  }
  const saved = await api.customers.getSavedNames()
  check(saved.includes('Omar bin Abdullah (arwah)'), 'saved names')
})

await script('5. Status lookup (KK27-0158)', async () => {
  await guest()
  const r = await api.status.lookupStatus({ ref: 'KK27-0158', emailOrPhone: '012-3456789' })
  check(r.emailMasked.includes('*') || r.emailMasked.includes('•'), 'masked email')
  const ok = await api.status.confirmLookupOtp({ ref: 'KK27-0158', code: '123456' })
  check(ok.statusPath.startsWith('/s/KK27-0158-'), 'status path')
  const s = await api.status.getStatus(ok.statusPath.slice(3))
  check(s.ref === 'KK27-0158', 'status page opens')
})

await script('6. Agent onboarding (PTM06)', async () => {
  await guest()
  const logo = await api.uploads.uploadApplicationFile(new File([PNG], 'logo.png', { type: 'image/png' }), 'agent_logo')
  const app = await api.agents.applyAsAgent({
    orgType: 'persatuan', orgName: 'Persatuan Penduduk Taman Melati', registrationNo: 'PPM-001-10-12345678', state: 'Selangor', estMembers: 300, suggestedCode: 'PTM06',
    contact: { name: 'Haslinda binti Ramli', position: 'Setiausaha', phone: '0123456789', email: 'ptm06.e2e@example.com' },
    bankName: 'Maybank', bankAccount: '512345678901', bankAccountHolder: 'Persatuan Penduduk Taman Melati',
    documents: [{ type: 'registration_cert', fileName: 'sijil.pdf' }, { type: 'ic_copy', fileName: 'mykad.pdf' }], termsAccepted: true,
    page: { logoUrl: logo.url, coverUrl: null, tagline: 'Bersama penduduk Taman Melati menunaikan qurban.', message: 'Ahli dan jiran dijemput menyertai qurban di Chad.',
      signatory: { name: 'Haslinda binti Ramli', position: 'Setiausaha' }, programmes: [], gallery: [],
      contact: { showWhatsapp: false, whatsapp: '', showEmail: false, email: '' }, socials: [] },
  })
  await as('admin')
  const apps = await api.agents.listApplications()
  const mine = apps.find((a) => a.id === app.id)
  check(mine && mine.orgName === 'Persatuan Penduduk Taman Melati', 'application listed for review')
  const review = await api.agentPages.listAgentPagesForReview('menunggu_semakan')
  const yik = review.find((r) => r.page.agentCode === 'YIK02')
  check(yik && yik.flags.length === 3, 'YIK02 pending edit with three flags')
  await api.agents.approveAgent(app.id, { code: 'PTM06', specialRate: null })
  await guest()
  const pub = await api.agentPages.getPublicAgentPage('PTM06', null)
  const json = JSON.stringify(pub)
  check(json.includes('Taman Melati menunaikan qurban'), '/e/PTM06 shows the published page')
  check(!json.includes('signature='), 'logo moved to public storage')

  // An individual: verified by MyKad, which comes back masked only.
  await guest()
  const photo = await api.uploads.uploadApplicationFile(new File([PNG], 'foto.png', { type: 'image/png' }), 'agent_logo')
  const person = await api.agents.applyAsAgent({
    orgType: 'individu', orgName: 'Ahmad Faizal bin Rahman', registrationNo: '850312-10-5527', state: 'Selangor', estMembers: 400, suggestedCode: 'AFR07',
    contact: { name: 'Ahmad Faizal bin Rahman', position: '', phone: '0132245871', email: 'afr07.e2e@example.com' },
    bankName: 'Maybank', bankAccount: '162034519877', bankAccountHolder: 'Ahmad Faizal bin Rahman',
    documents: [{ type: 'ic_copy', fileName: 'mykad.pdf' }, { type: 'selfie_ic', fileName: 'foto.jpg' }, { type: 'bank_statement', fileName: 'penyata.pdf' }], termsAccepted: true,
    page: { logoUrl: photo.url, coverUrl: null, tagline: 'Guru al-Quran di Shah Alam: qurban untuk ummah di Chad.', message: 'Keluarga dan rakan dijemput menyertai qurban di Chad.',
      signatory: null, programmes: [], gallery: [], contact: { showWhatsapp: false, whatsapp: '', showEmail: false, email: '' }, socials: [] },
  })
  await as('admin')
  const listed = (await api.agents.listApplications()).find((a) => a.id === person.id)
  check(listed?.orgType === 'individu' && listed.registrationNo === '••••••-••-5527', 'individual listed with a masked MyKad')
  check(!JSON.stringify(listed).includes('850312'), 'full MyKad never returned')
})

await script('7. Suspension (PPM04)', async () => {
  await as('admin')
  await api.agents.suspendAgent('PPM04', 'Ujian penggantungan')
  await guest()
  const r = await api.agents.checkReferral('PPM04', 'chad-2027')
  check(!r.valid, 'suspended link is not valid')
  const b = await api.bookings.createBooking(booking({ referralCode: 'PPM04', payer: payer('Gantung') }))
  await as('penganjur')
  const d = await api.bookings.getBooking(b.ref)
  check(d.source === 'carian_terus' && !d.agentCode, 'recorded as search/direct')
})

await script('8. Organiser operations', async () => {
  await as('penganjur')
  const all = await api.programmes.listAllProgrammes()
  const draft = all.find((p) => p.status === 'draf')
  check(draft?.title.includes('Ouaddaï'), 'Ouaddaï draft')
  if (draft) {
    const p = await api.programmes.setProgrammeStatus(draft.id, 'dibuka')
    check(p.status === 'dibuka', 'published')
  }
  const c002 = await api.animals.getAnimalAllocation('C-002')
  check(c002.animal.tag === 'C-002', 'Haiwan → C-002')
  const split = await api.bookings.getBooking('KK27-0046')
  const tags = new Set(split.participants.map((p) => p.animalTag))
  check(tags.size > 1, 'KK27-0046 is split across cows')
  const change = await api.animals.moveBookingToAnimal({ bookingRef: 'KK27-0046', toTag: 'C-002' })
  check(change.changedBookings.length >= 1, 'payers listed for emails')
  const after = await api.bookings.getBooking('KK27-0046')
  check(after.participants.every((p) => p.animalTag === 'C-002'), 'booking together on C-002')
  const lafaz = await api.animals.getLafaz('C-002')
  check(lafaz.names.length > 0, 'lafaz sheet')
  const animals = await api.animals.listAnimals({ perPage: 100 })
  const full = animals.data.find((a) => a.status === 'penuh')
  if (full) check((await api.animals.updateAnimalStatus(full.tag, 'disembelih')).status === 'disembelih', 'animal status updated')
  const customers = await api.customers.listCustomers({ perPage: 20 })
  check(customers.meta.total > 100, 'customers listed')
  const csv = await api.exports.exportCsv('customers', {})
  check(csv.includes('(tiada persetujuan)') || csv.split('\n').length > 10, 'customer CSV')
  const payouts = await api.commissions.listPayouts()
  const kgs = payouts.find((p) => p.agentCode === 'KGS01' && p.status !== 'dibayar')
  check(!!kgs, 'a KGS01 payout to record')
  if (kgs) {
    const paid = await api.commissions.recordPayout(kgs.id, { paidAt: new Date().toISOString(), bankRef: 'IBG-E2E-1' })
    check(paid.status === 'dibayar', 'KGS01 payout recorded')
  }
})

await script('9. Payment failure then retry', async () => {
  const b = await bookAndPay(booking({ paymentMethod: 'DuitNow QR', payer: payer('Gagal') }), 'gagal')
  const r1 = await api.payments.getPaymentResult(b.ref, b.token)
  check(r1.status === 'gagal', 'failed')
  const retry = await api.payments.retryPayment(b.ref, b.token, 'FPX')
  check(!!retry.paymentUrl, 'new payment link')
  await api.payments.simulateGateway({ ref: b.ref, outcome: 'berjaya', method: 'FPX', bank: 'CIMB Clicks' })
  const r2 = await api.payments.getPaymentResult(b.ref, b.token)
  check(r2.status === 'dibayar' && r2.method === 'FPX', 'paid by FPX after retry')
})

await script('10. Ejen page: edit to commission (KGS01)', async () => {
  await as('agen-kgs01')
  const mine = await api.agentPages.getMyAgentPage()
  const content = mine.page?.published ?? mine.starter
  const tagline = 'Koperasi warga pendidik: qurban bersama, pahala bersama.'
  const programmes = content.programmes.length ? content.programmes.map((p, i) => (i === 0 ? { ...p, note: 'Satu bahagian untuk diri atau ibu bapa.' } : p)) : [{ programmeId: 'prg-td27', note: 'Satu bahagian untuk diri atau ibu bapa.' }]
  await api.agentPages.saveAgentPageDraft({ ...content, tagline, programmes })
  await api.agentPages.submitAgentPage()
  await as('admin')
  const queue = await api.agentPages.listAgentPagesForReview('menunggu_semakan')
  const item = queue.find((r) => r.page.agentCode === 'KGS01')
  check(item && item.changed.includes('tagline'), 'admin sees the changed tagline')
  await api.agentPages.reviewAgentPage('KGS01', 'lulus')
  await guest()
  const pub = await api.agentPages.getPublicAgentPage('KGS01', 'chad-2027')
  check(JSON.stringify(pub).includes(tagline), 'new tagline published')
  const b = await bookAndPay(booking({ referralCode: 'KGS01', payer: payer('Kgs') }))
  await as('agen-kgs01')
  const tx = await api.agents.listReferredTransactions({ perPage: 50 })
  const row = tx.data.find((t) => t.ref === b.ref)
  check(row && row.commissionSen === Math.round(row.amountSen * 0.05), 'commission at 5%')
  noPersonalData(tx, ['kgs.e2e@example.com', 'Kgs bin Ujian', 'Peserta Ujian'])
  const summary = await api.agents.getAgentSummary()
  noPersonalData(summary, ['kgs.e2e@example.com', 'Kgs bin Ujian'], false)
})

console.log(`\n${passed} checks passed, ${failures.length} failed`)
for (const f of failures) console.log(`  - ${f}`)
process.exit(failures.length ? 1 : 0)
