import { db, tx } from '@/store/db'
import type { DB } from '@/data/seed'
import { starterContent } from '@/data/agentPages'
import { changedKeys, pageFlags, resolveProgrammes, validatePageContent } from '@/lib/agentPage'
import type {
  AgentPage, AgentPageContent, AgentPageReview, AgentPageReviewAction, AgentPageStatus, AgentPublicPage, MyAgentPage,
} from '../types'
import { audit, delay, fail, programmeCard, requireRole } from './_util'

/** Contact details the ejen did not opt in to are never sent to the public page. */
function publicContent(c: AgentPageContent): AgentPageContent {
  return {
    ...c,
    contact: {
      showWhatsapp: c.contact.showWhatsapp, whatsapp: c.contact.showWhatsapp ? c.contact.whatsapp : '',
      showEmail: c.contact.showEmail, email: c.contact.showEmail ? c.contact.email : '',
    },
    gallery: c.gallery.filter((g) => !!g.url),
  }
}

export function buildPublicPage(d: DB, code: string, programmeSlug?: string | null): AgentPublicPage {
  const c = code.trim().toUpperCase()
  const a = d.agents.find((x) => x.code === c)
  const page = d.agentPages.find((p) => p.agentCode === c)
  // Suspended, pending or rejected ejen, and pages taken down, are not shown. The link no longer credits.
  if (!a || a.status !== 'aktif' || page?.status === 'diturunkan') return { active: false, code: c }
  const content = publicContent(page?.published ?? starterContent(a))
  const open = d.programmes.filter((p) => p.status === 'dibuka')
  const r = resolveProgrammes(content, open, programmeSlug)
  return {
    active: true, code: c, orgName: a.orgName, orgType: a.orgType, state: a.state, starter: !page?.published, content,
    programmes: r.list.map((x) => ({ programme: programmeCard(d, x.programme), note: x.note })),
    featuredSlug: r.featuredSlug, featuredClosed: r.featuredClosed,
  }
}

/** GET /api/agents/{code}/page?programme={slug} — public, cacheable; no click recorded (the page calls /referrals/{code} for that). */
export async function getPublicAgentPage(code: string, programmeSlug?: string | null): Promise<AgentPublicPage> {
  await delay(200, 400)
  return buildPublicPage(db(), code, programmeSlug)
}

// ---------- ejen portal ----------

const myCode = () => requireRole('agen').subjectId!

function mine(d: DB, code: string): MyAgentPage {
  const a = d.agents.find((x) => x.code === code)
  if (!a) return fail('NOT_FOUND', 'Ejen tidak dijumpai.', 404)
  return { code, orgName: a.orgName, orgType: a.orgType, state: a.state, page: d.agentPages.find((p) => p.agentCode === code) ?? null, starter: starterContent(a) }
}

function checkContent(c: AgentPageContent) {
  const fields = validatePageContent(c)
  if (Object.keys(fields).length) fail('VALIDATION_ERROR', 'Sila semak maklumat halaman.', 422, fields)
}

function editable(d: DB, code: string): AgentPage {
  let p = d.agentPages.find((x) => x.agentCode === code)
  if (p?.status === 'diturunkan') fail('FORBIDDEN', 'Halaman anda telah diturunkan. Hubungi Platform Admin.', 403)
  if (!p) {
    p = { agentCode: code, status: 'draf', published: null, draft: null, reviewNote: null, submittedAt: null, publishedAt: null, reviewedBy: null }
    d.agentPages.push(p)
  }
  return p
}

/** GET /api/agen/page */
export async function getMyAgentPage(): Promise<MyAgentPage> {
  await delay(150, 300)
  return mine(db(), myCode())
}

/** PUT /api/agen/page/draft — saving after submitting takes the page out of review (it must be submitted again). */
export async function saveAgentPageDraft(content: AgentPageContent): Promise<MyAgentPage> {
  await delay()
  const code = myCode()
  checkContent(content)
  return tx((d) => {
    const p = editable(d, code)
    p.draft = content
    p.status = 'draf'
    return mine(d, code)
  })
}

/** POST /api/agen/page/submit */
export async function submitAgentPage(): Promise<MyAgentPage> {
  await delay()
  const code = myCode()
  return tx((d) => {
    const p = editable(d, code)
    if (!p.draft) return fail('VALIDATION_ERROR', 'Tiada perubahan untuk dihantar.', 422)
    checkContent(p.draft)
    p.status = 'menunggu_semakan'
    p.submittedAt = new Date().toISOString()
    p.reviewNote = null
    audit(d, `Hantar halaman ejen ${code} untuk semakan`, changedKeys(p.draft, p.published).join(', '))
    return mine(d, code)
  })
}

/** POST /api/agen/page/withdraw — back to draft; the published version stays live. */
export async function withdrawAgentPage(): Promise<MyAgentPage> {
  await delay()
  const code = myCode()
  return tx((d) => {
    const p = editable(d, code)
    if (p.status !== 'menunggu_semakan') return fail('VALIDATION_ERROR', 'Halaman tidak sedang disemak.', 422)
    p.status = 'draf'
    return mine(d, code)
  })
}

/** DELETE /api/agen/page/draft — drop unpublished changes. */
export async function discardAgentPageDraft(): Promise<MyAgentPage> {
  await delay()
  const code = myCode()
  return tx((d) => {
    const p = editable(d, code)
    p.draft = null
    p.status = p.published ? 'diterbitkan' : 'draf'
    p.reviewNote = null
    return mine(d, code)
  })
}

// ---------- admin ----------

function review(d: DB, p: AgentPage): AgentPageReview {
  const a = d.agents.find((x) => x.code === p.agentCode)!
  const content = p.draft ?? p.published
  return {
    page: p, orgName: a.orgName, orgType: a.orgType, state: a.state, agentStatus: a.status,
    flags: content ? pageFlags(content) : [], changed: changedKeys(p.draft, p.published),
  }
}

/** GET /api/admin/agent-pages?status= — includes pages of pending applications (approved with the application). */
export async function listAgentPagesForReview(status?: AgentPageStatus): Promise<AgentPageReview[]> {
  await delay()
  requireRole('admin')
  const d = db()
  return d.agentPages
    .filter((p) => (!status || p.status === status) && d.agents.some((a) => a.code === p.agentCode))
    .map((p) => review(d, p))
    .sort((x, y) => (y.page.submittedAt ?? '').localeCompare(x.page.submittedAt ?? ''))
}

/** POST /api/admin/agent-pages/{code}/approve · /reject · /takedown · /restore  { note } */
export async function reviewAgentPage(code: string, action: AgentPageReviewAction, note = ''): Promise<AgentPageReview> {
  await delay()
  const s = requireRole('admin')
  if ((action === 'tolak' || action === 'turunkan') && !note.trim()) fail('VALIDATION_ERROR', 'Nyatakan sebab.', 422, { note: 'Wajib' })
  return tx((d) => {
    const p = d.agentPages.find((x) => x.agentCode === code)
    const a = d.agents.find((x) => x.code === code)
    if (!p || !a) return fail('NOT_FOUND', 'Halaman tidak dijumpai.', 404)
    const now = new Date().toISOString()
    if (action === 'lulus') {
      if (p.status !== 'menunggu_semakan' || !p.draft) return fail('VALIDATION_ERROR', 'Tiada perubahan menunggu semakan.', 422)
      if (a.status === 'menunggu') return fail('VALIDATION_ERROR', 'Halaman ini diluluskan bersama permohonan ejen (Kelulusan ejen).', 422)
      p.published = p.draft; p.draft = null; p.status = 'diterbitkan'; p.publishedAt = now; p.reviewNote = null
      audit(d, `Terbitkan halaman ejen ${code}`, a.orgName)
    } else if (action === 'tolak') {
      if (p.status !== 'menunggu_semakan') return fail('VALIDATION_ERROR', 'Tiada perubahan menunggu semakan.', 422)
      p.status = 'ditolak'; p.reviewNote = note.trim()
      audit(d, `Tolak perubahan halaman ejen ${code}`, note.trim())
    } else if (action === 'turunkan') {
      if (p.status === 'diturunkan') return fail('VALIDATION_ERROR', 'Halaman telah diturunkan.', 422)
      p.status = 'diturunkan'; p.reviewNote = note.trim()
      audit(d, `Turunkan halaman ejen ${code}`, note.trim())
    } else {
      if (p.status !== 'diturunkan') return fail('VALIDATION_ERROR', 'Halaman tidak diturunkan.', 422)
      p.status = p.draft ? 'draf' : p.published ? 'diterbitkan' : 'draf'; p.reviewNote = null
      audit(d, `Pulihkan halaman ejen ${code}`, a.orgName)
    }
    p.reviewedBy = s.name ?? 'Platform Admin'
    return review(d, p)
  })
}
