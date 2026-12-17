import { Helmet } from 'react-helmet-async'
import { brand, siteUrl } from '@/brand'

export function Seo({ title, description, path, noindex }: { title: string; description?: string; path?: string; noindex?: boolean }) {
  const full = title.includes(brand.name) ? title : `${title} | ${brand.name}`
  const desc = description ?? `${brand.tagline}. Sahkan keahlian, bayar penuh dengan FPX atau DuitNow QR, dan terima video, laporan agihan serta sijil digital.`
  return (
    <Helmet>
      <title>{full}</title>
      <meta name="description" content={desc} />
      <meta property="og:title" content={full} />
      <meta property="og:description" content={desc} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={brand.name} />
      <meta property="og:locale" content="ms_MY" />
      {path && <meta property="og:url" content={siteUrl(path)} />}
      {path && <link rel="canonical" href={siteUrl(path)} />}
      {noindex && <meta name="robots" content="noindex" />}
    </Helmet>
  )
}
