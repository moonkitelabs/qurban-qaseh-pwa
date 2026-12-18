import { db } from '@/store/db'
import type { DB } from '@/data/seed'
import { starterContent } from '@/data/agentPages'
import type { AgentPageContent, AgentPublicPage } from '../types'
import { delay, programmeCard } from './_util'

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
  const starter = !page?.published
  const content = publicContent(page?.published ?? starterContent(a))
  const open = d.programmes.filter((p) => p.status === 'dibuka')
  const chosen = content.programmes.length
    ? content.programmes.flatMap((x) => { const p = open.find((o) => o.id === x.programmeId); return p ? [{ p, note: x.note }] : [] })
    : []
  // Nothing chosen, or every chosen programme has closed: show every open programme.
  const list = chosen.length ? chosen : open.map((p) => ({ p, note: '' }))
  const slug = programmeSlug?.trim() || null
  const featured = slug ? open.find((p) => p.slug === slug) ?? null : null
  if (featured && !list.some((x) => x.p.id === featured.id)) list.unshift({ p: featured, note: '' })
  if (featured) list.sort((x, y) => (x.p.id === featured.id ? -1 : y.p.id === featured.id ? 1 : 0))
  return {
    active: true, code: c, orgName: a.orgName, orgType: a.orgType, state: a.state, starter, content,
    programmes: list.map((x) => ({ programme: programmeCard(d, x.p), note: x.note })),
    featuredSlug: featured?.slug ?? null, featuredClosed: !!slug && !featured,
  }
}

/** GET /api/agents/{code}/page?programme={slug} — public, cacheable; no click recorded (the page calls /referrals/{code} for that). */
export async function getPublicAgentPage(code: string, programmeSlug?: string | null): Promise<AgentPublicPage> {
  await delay(200, 400)
  return buildPublicPage(db(), code, programmeSlug)
}
