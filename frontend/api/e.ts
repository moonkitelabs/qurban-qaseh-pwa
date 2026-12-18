/**
 * Share card for ejen links (halaman ejen, phase 3).
 *
 * vercel.json rewrites /e/{CODE} and /e/{CODE}/{slug} here. The function returns the SPA's
 * index.html with og:/twitter: tags for that ejen, so WhatsApp, Facebook and Telegram previews
 * show the organisation's name, tagline and picture instead of the generic site card.
 * The browser then boots the SPA as usual: the page and the click are handled client-side.
 *
 * It needs the real API (VITE_API_MODE=http and VITE_API_BASE_URL, read at runtime) and calls
 * the public, cacheable GET /api/agents/{code}/page. In mock mode, or when the API is slow or
 * fails, the plain index.html is served unchanged, so the link always works.
 *
 * The site name is read from index.html (og:site_name), so the brand stays in src/brand.ts
 * and index.html only.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

/** The fields of GET /agents/{code}/page (snake_case, inside `data`) that the card uses. */
export interface SharePage {
  active: boolean
  code?: string
  org_name?: string
  org_type?: string
  state?: string
  content?: { tagline?: string; logo_url?: string | null; cover_url?: string | null }
  programmes?: { programme: { slug: string; title: string; cover_url?: string | null } }[]
  featured_slug?: string | null
}

/** Mirrors orgTypeLabel in src/lib/format.ts (the function cannot import the Vite app); lain_lain reads better as "Organisasi" in a preview. */
const ORG_TYPE: Record<string, string> = {
  yayasan: 'Yayasan', koperasi: 'Koperasi', ngo: 'NGO', persatuan: 'Persatuan', qariah_masjid: 'Qariah Masjid', lain_lain: 'Organisasi',
}
const CODE_RE = /^[A-Za-z0-9_-]{1,32}$/
const SLUG_RE = /^[a-z0-9-]{1,80}$/

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

function metaContent(html: string, key: string) {
  const m = html.match(new RegExp(`<meta\\s+(?:name|property)="${key}"\\s+content="([^"]*)"`, 'i'))
  return m ? m[1] : ''
}

/** Replace a <meta name|property="key"> tag, or add it before </head>. */
function setMeta(html: string, key: string, value: string) {
  const attr = key.startsWith('og:') ? 'property' : 'name'
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`
  const re = new RegExp(`<meta\\s+(?:name|property)="${key}"[^>]*>`, 'i')
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`)
}

/** WhatsApp and Facebook need an absolute raster image: skip data: URLs and SVG. */
function shareImage(urls: (string | null | undefined)[], origin: string) {
  for (const u of urls) {
    if (!u || u.startsWith('data:')) continue
    let abs: URL
    try { abs = new URL(u, origin) } catch { continue }
    if (!/^https?:$/.test(abs.protocol) || /\.svg$/i.test(abs.pathname)) continue
    return abs.href
  }
  return ''
}

/** index.html with the ejen's title, description, URL and image. Pure: tested without a server. */
export function renderShare(html: string, page: SharePage, opts: { origin: string; path: string; slug?: string }) {
  if (!page.active || !page.org_name) return html
  const site = metaContent(html, 'og:site_name')
  const name = page.org_name
  const featured = opts.slug && page.featured_slug === opts.slug ? page.programmes?.find((p) => p.programme.slug === opts.slug)?.programme : undefined
  const suffix = site ? ` | ${site}` : ''
  const title = featured ? `${featured.title} bersama ${name}${suffix}` : `${name}${suffix}`
  const who = [ORG_TYPE[page.org_type ?? ''] ?? '', page.state ?? ''].filter(Boolean).join(' · ')
  const tagline = page.content?.tagline?.trim() ?? ''
  const fallback = `Tempah qurban luar negara melalui ${name}${site ? `, ejen sah ${site}` : ''}. Bayar penuh di laman rasmi dengan FPX atau DuitNow QR.`
  const description = clip([tagline || fallback, who].filter(Boolean).join(' — '), 200)
  const url = `${opts.origin}${opts.path}`
  const image = shareImage([page.content?.cover_url, featured?.cover_url, page.content?.logo_url], opts.origin)

  let out = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(title)}</title>`)
  out = setMeta(out, 'description', description)
  out = setMeta(out, 'og:title', title)
  out = setMeta(out, 'og:description', description)
  out = setMeta(out, 'og:url', url)
  out = setMeta(out, 'twitter:card', image ? 'summary_large_image' : 'summary')
  if (image) out = setMeta(out, 'og:image', image)
  return out.replace('</head>', `    <link rel="canonical" href="${esc(url)}" />\n  </head>`)
}

let indexCache: string | null = null

async function indexHtml(origin: string) {
  if (indexCache) return indexCache
  try {
    // vercel.json includes dist/index.html in this function's bundle.
    indexCache = await readFile(join(process.cwd(), 'dist', 'index.html'), 'utf8')
  } catch {
    const res = await fetch(`${origin}/index.html`)
    if (!res.ok) throw new Error(`index.html ${res.status}`)
    indexCache = await res.text()
  }
  return indexCache
}

async function fetchPage(code: string, slug: string | undefined): Promise<SharePage | null> {
  if (process.env.VITE_API_MODE !== 'http') return null
  const base = (process.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
  if (!base) return null
  const q = slug ? `?programme=${encodeURIComponent(slug)}` : ''
  try {
    const res = await fetch(`${base}/api/agents/${encodeURIComponent(code)}/page${q}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) return null
    const json = (await res.json()) as { data?: SharePage }
    return json.data ?? null
  } catch {
    return null
  }
}

export async function GET(request: Request) {
  const reqUrl = new URL(request.url)
  const origin = (process.env.VITE_SITE_URL || reqUrl.origin).replace(/\/$/, '')
  const code = reqUrl.searchParams.get('code') ?? ''
  const slug = reqUrl.searchParams.get('slug') || undefined
  const validCode = CODE_RE.test(code)
  const validSlug = !slug || SLUG_RE.test(slug)

  let html: string
  try {
    html = await indexHtml(reqUrl.origin)
  } catch {
    return new Response('Halaman tidak dapat dimuatkan. Sila cuba lagi.', { status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }
  const page = validCode && validSlug ? await fetchPage(code, slug) : null
  const path = `/e/${encodeURIComponent(code)}${slug && validSlug ? `/${slug}` : ''}`
  const body = page ? renderShare(html, page, { origin, path, slug }) : html
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Browsers always revalidate (new deploys ship new assets); the CDN keeps the card for 5 minutes.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'CDN-Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  })
}

export const HEAD = GET
