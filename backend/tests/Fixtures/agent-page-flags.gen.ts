// Regenerate: node --experimental-strip-types --no-warnings tests/Fixtures/agent-page-flags.gen.ts > tests/Fixtures/agent-page-flags.json (from backend/)
import { pageFlags, validatePageContent, changedKeys, emptyPageContent } from '../../../frontend/src/lib/agentPage.ts'
import type { AgentPageContent } from '../../../frontend/src/api/types.ts'

const base = (o: Partial<AgentPageContent>): AgentPageContent => ({ ...emptyPageContent(), logoUrl: 'https://cdn.example/l.png', tagline: 'Koperasi warga pendidik', ...o })
const cases: Record<string, AgentPageContent> = {
  clean: base({ message: 'Kongsikan pautan ini kepada keluarga dan rakan.' }),
  yik_draft: base({
    tagline: 'Yayasan kebajikan di Kuala Lumpur: qurban untuk anak yatim dan keluarga asnaf di Chad.',
    message: 'Yayasan Ikhlas Kebajikan menyokong program qurban luar negara.\n\nAhli yang mahu kami uruskan tempahan boleh bank in ke akaun yayasan atau hubungi 012-555 0102.',
    programmes: [{ programmeId: 'prg-td27', note: 'Sebahagian lembu dari RM320 sahaja.' }],
  }),
  links_and_account: base({ message: 'Lawati www.contoh.my atau https://x.y/z untuk maklumat. Akaun 1234 5678 9012 34.', gallery: [{ id: 'g1', url: 'https://cdn/x.jpg', caption: 'Tunai diterima di masjid' }] }),
  signatory_and_site: base({ signatory: { name: 'Haji Ali', position: 'Bendahari, transfer ke 0123456789' }, socials: [{ kind: 'website', url: 'https://masjid.example.my' }, { kind: 'facebook', url: 'https://facebook.com/x' }] }),
  long_text: base({ message: 'Program qurban '.repeat(10) + 'bayaran terus kepada kami melalui pegawai kami di masjid pada hari Jumaat selepas solat ' + 'ya '.repeat(10) }),
  invalid: { ...emptyPageContent(), tagline: 'x'.repeat(121), signatory: { name: '', position: 'Pengerusi' }, gallery: [{ id: 'g', url: null, caption: '' }], contact: { showWhatsapp: true, whatsapp: '03-1234567', showEmail: true, email: 'bukan-emel' }, socials: [{ kind: 'instagram', url: 'https://facebook.com/x' }] },
  bad_social_scheme: base({ socials: [{ kind: 'tiktok', url: 'http://tiktok.com/@x' }] }),
}
const snake = (v: unknown): unknown => Array.isArray(v) ? v.map(snake) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()), snake(x)])) : v
const out = Object.entries(cases).map(([name, c]) => ({
  name, content: snake(c), flags: pageFlags(c), errors: snake(validatePageContent(c)),
  changed_vs_clean: changedKeys(c, cases.clean), changed_vs_null: changedKeys(c, null),
}))
console.log(JSON.stringify(out, null, 2))
