import type { Agent, AgentPage, AgentPageContent } from '@/api/types'
import { orgTypeLabel } from '@/lib/format'
import { monogramLogo } from '@/lib/agentPage'

const empty = (): Omit<AgentPageContent, 'tagline' | 'message'> => ({
  logoUrl: null, coverUrl: null, signatory: null, programmes: [], gallery: [],
  contact: { showWhatsapp: false, whatsapp: '', showEmail: false, email: '' }, socials: [],
})

/** Shown for an approved ejen that has not published a page yet. The backend generates the same. */
export function starterContent(a: Pick<Agent, 'orgName' | 'orgType' | 'state'>): AgentPageContent {
  return {
    ...empty(),
    tagline: `${orgTypeLabel[a.orgType] ?? 'Organisasi'} di ${a.state} yang menyokong program qurban luar negara.`,
    message: `${a.orgName} ialah ejen berdaftar yang berkongsi program qurban ini kepada ahli dan komuniti kami. Pilih program di bawah dan tempah sendiri di laman rasmi. Bayaran dibuat terus kepada penganjur.`,
  }
}

/** Demo logos: plain monograms (real ejen upload their own). */
const LOGO: Record<string, [string, string]> = { KGS01: ['KGS', '#1F5135'], YIK02: ['YIK', '#7A4B12'], MAF03: ['MAF', '#085233'], NGO05: ['PIP', '#4F3A6B'] }

const published = (agentCode: string, content: AgentPageContent, at: string): AgentPage => ({
  agentCode, status: 'diterbitkan', published: { ...content, logoUrl: content.logoUrl ?? (LOGO[agentCode] ? monogramLogo(...LOGO[agentCode]) : null) }, draft: null, reviewNote: null,
  submittedAt: at, publishedAt: at, reviewedBy: 'Farah Nadia binti Ismail',
})

/**
 * Demo pages: KGS01 and MAF03 published; YIK02 published with a pending edit that the review flags catch;
 * PPM04 on the starter page; NGO05 published but suspended; two applications pending with their pages.
 */
export function seedAgentPages(nowIso: string): AgentPage[] {
  const approved = '2026-09-12T15:30:00+08:00'
  const yesterday = new Date(new Date(nowIso).getTime() - 26 * 3600 * 1000).toISOString()
  const yik: AgentPageContent = {
    ...empty(),
    tagline: 'Yayasan kebajikan di Kuala Lumpur: daging qurban untuk keluarga yang benar-benar memerlukan.',
    message: 'Yayasan Ikhlas Kebajikan menyokong program qurban luar negara kerana di Chad, ramai keluarga hanya merasai daging setahun sekali. Kongsikan pautan ini kepada keluarga dan rakan.',
    programmes: [],
  }
  return [
    published('KGS01', {
      ...empty(),
      tagline: 'Koperasi warga pendidik Selangor: berkongsi pahala qurban bersama 18,500 ahli dan keluarga.',
      message: 'Setiap tahun ramai ahli bertanya bagaimana untuk berqurban di tempat yang paling memerlukan. Tahun ini koperasi berkongsi program qurban di Chad. Ahli dan keluarga boleh menempah sendiri di laman ini; bayaran terus kepada penganjur, dan setiap peserta menerima video sembelihan, laporan agihan serta sijil.',
      signatory: { name: 'Rosmah binti Ali', position: 'Pengurus Besar' },
      programmes: [{ programmeId: 'prg-td27', note: 'Pilihan ramai ahli: satu bahagian lembu untuk diri sendiri atau ibu bapa.' }],
    }, approved),
    {
      ...published('YIK02', yik, approved),
      status: 'menunggu_semakan', submittedAt: yesterday,
      draft: {
        ...yik, logoUrl: monogramLogo(...LOGO.YIK02),
        tagline: 'Yayasan kebajikan di Kuala Lumpur: qurban untuk anak yatim dan keluarga asnaf di Chad.',
        message: `${yik.message}\n\nAhli yang mahu kami uruskan tempahan boleh bank in ke akaun yayasan atau hubungi 012-555 0102.`,
        programmes: [{ programmeId: 'prg-td27', note: 'Sebahagian lembu dari RM320 sahaja.' }],
      },
    },
    published('MAF03', {
      ...empty(),
      tagline: 'Qurban bersama jemaah dan keluarga, untuk ummah yang memerlukan di Chad.',
      message: 'Jemaah boleh menyertai satu bahagian atau seekor lembu (7 nama) bersama keluarga. Nama peserta dibacakan semasa penyembelihan, dan videonya dihantar ke pautan status setiap tempahan. Tempah sendiri di laman ini; masjid tidak mengutip wang qurban.',
      signatory: { name: 'Ustaz Haslan bin Mahmud', position: 'Setiausaha Qariah' },
      programmes: [{ programmeId: 'prg-td27', note: 'Seekor lembu untuk 7 nama: sesuai untuk satu keluarga.' }],
      contact: { showWhatsapp: true, whatsapp: '011-1000 0303', showEmail: false, email: '' },
    }, approved),
    published('NGO05', {
      ...empty(),
      tagline: 'Pertubuhan kebajikan di Pahang.',
      message: 'Sertai program qurban bersama kami.',
    }, approved),
    {
      agentCode: 'NHA08', status: 'menunggu_semakan', published: null, reviewNote: null, submittedAt: nowIso, publishedAt: null, reviewedBy: null,
      draft: {
        ...empty(),
        logoUrl: monogramLogo('NH', '#6B2D5C'),
        tagline: 'Ustazah dan guru KAFA di Alor Setar: qurban bersama keluarga dan jiran, untuk ummah di Chad.',
        message: 'Saya berkongsi program qurban luar negara dengan keluarga, jiran dan ibu bapa murid. Tempah sendiri di laman ini; saya tidak mengutip wang qurban.',
        signatory: { name: 'Nurul Huda binti Abdullah', position: 'Ejen individu' },
      },
    },
    ...(['PBPJ', 'MARB'] as const).map((agentCode): AgentPage => ({
      agentCode, status: 'menunggu_semakan', published: null, reviewNote: null, submittedAt: nowIso, publishedAt: null, reviewedBy: null,
      draft: {
        ...empty(),
        logoUrl: monogramLogo(agentCode === 'PBPJ' ? 'PBP' : 'MAR', agentCode === 'PBPJ' ? '#1F3A5F' : '#085233'),
        tagline: agentCode === 'PBPJ' ? 'Persatuan bekas anggota polis Johor: berbakti hingga ke Chad.' : 'Qariah Masjid Ar-Rahman Bangi: qurban bersama jemaah.',
        message: 'Kami berkongsi program qurban luar negara kepada ahli dan keluarga. Tempah sendiri di laman rasmi.',
      },
    })),
  ]
}
