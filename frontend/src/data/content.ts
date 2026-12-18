/**
 * Default organisation content, taken from Cahaya Care Global's company profile and
 * Closing Kit (docs/profiles/*.pdf). Penganjur edits all of it in the portal; this is only
 * the starting point for the demo store and for a fresh backend (DemoSeeder).
 *
 * Deliberate differences from the PDFs (see docs/ccg-profile-sync-proposal.md §5):
 * - Payment is only through the official FPX / DuitNow QR page, never "akaun rasmi".
 * - Ejen share links; they never fill in forms, hold places or take money for customers.
 * - No photos are seeded: the PDF images look illustrative. Real photos are uploaded.
 * - Partners and letters start private until their consent / a redacted copy is ready.
 */
import type { ClosingKit, ContentCard, GalleryItem, OrganisationProfile } from '@/api/types'

const ph = (id: string, caption: string): GalleryItem => ({ id, url: null, caption })

export function defaultProfile(now: string): OrganisationProfile {
  return {
    name: 'Cahaya Care Global',
    shortName: 'CCG',
    slogan: 'Bersama Membina Ummah Lebih Baik',
    intro: 'Cahaya Care Global (CCG) ialah organisasi kebajikan Islam yang menguruskan program korban Korban Kasih. CCG dipimpin oleh individu berpengalaman dalam dakwah, syariah dan pembangunan ummah, dan bekerja bersama rakan berautoriti di negara pelaksanaan untuk memastikan ibadah korban dilaksanakan dengan amanah dan sampai kepada yang benar-benar memerlukan.',
    focusAreas: [
      { icon: 'graduan', title: 'Pendidikan', text: 'Memperluas akses kepada pendidikan berkualiti melalui bantuan pembelajaran dan pembangunan ilmu.' },
      { icon: 'syiling', title: 'Pembasmian kemiskinan', text: 'Menyalurkan bantuan kewangan dan sokongan ekonomi bagi meningkatkan taraf kehidupan masyarakat.' },
      { icon: 'buku', title: 'Dakwah & pemerkukuhan akidah', text: 'Memperkukuhkan akidah, iman dan kefahaman Islam melalui program dakwah yang berterusan.' },
      { icon: 'komuniti', title: 'Perkhidmatan sosial', text: 'Memberikan bantuan kemanusiaan dan khidmat kebajikan kepada golongan yang memerlukan.' },
      { icon: 'masjid', title: 'Institusi agama', text: 'Menyokong pembangunan dan pemerkasaan masjid, surau serta institusi agama demi manfaat ummah.' },
    ],
    objective: 'Menjadi medium terbaik untuk masyarakat melaksanakan ibadah korban secara amanah, patuh syariah dan memberi manfaat kepada ummah yang benar-benar memerlukan.',
    vision: 'Melahirkan ummah yang sejahtera dan lestari.',
    mission: [
      'Membasmi kemiskinan melalui bantuan kewangan, keperluan asas serta program motivasi dan latihan pembangunan ekonomi.',
      'Menyediakan program dakwah bagi memperkukuh iman serta memastikan masyarakat berpegang teguh pada ajaran Islam.',
      'Menyediakan bantuan pendidikan merangkumi pembiayaan, bahan pembelajaran dan kemudahan pendidikan.',
      'Menyalurkan bantuan kecemasan ketika berlaku bencana alam.',
      'Membantu menaik taraf masjid dan musolla melalui bantuan kewangan serta penyediaan kemudahan masyarakat.',
    ],
    coreValues: [
      { icon: 'jabat', title: 'Amanah', text: 'Melaksanakan amanah dengan telus dan bertanggungjawab.' },
      { icon: 'hati', title: 'Ihsan', text: 'Membantu dengan kasih sayang dan keikhlasan.' },
      { icon: 'perisai', title: 'Integriti', text: 'Berpegang kepada prinsip yang benar dan profesional.' },
      { icon: 'gear', title: 'Profesional', text: 'Mengurus program dengan cekap, teratur dan berkualiti.' },
      { icon: 'komuniti', title: 'Prihatin ummah', text: 'Sentiasa memikirkan manfaat kepada ummah dalam jangka panjang.' },
    ],
    whyUs: [
      { icon: 'masjid', title: 'Patuh syariah', text: 'Pelaksanaan korban mengikut syariat dengan bimbingan penasihat syariah dan rujukan ulama.' },
      { icon: 'dokumen', title: 'Penyembelih bertauliah', text: 'Haiwan disembelih oleh penyembelih Muslim yang bertauliah dan berpengalaman mengikut hukum syarak.' },
      { icon: 'perisai', title: 'Pengurusan amanah', text: 'Bayaran terus ke akaun penganjur melalui FPX atau DuitNow QR, dan setiap proses direkodkan.' },
      { icon: 'komuniti', title: 'Agihan tersusun', text: 'Daging diagihkan kepada golongan yang benar-benar memerlukan melalui rangkaian tempatan yang dipercayai.' },
      { icon: 'kamera', title: 'Dokumentasi program', text: 'Video sembelihan dengan nama dibacakan, foto dan laporan agihan untuk setiap haiwan.' },
      { icon: 'dunia', title: 'Kerjasama antarabangsa', text: 'Pelaksanaan melalui kerjasama rasmi dengan institusi Islam di negara sasaran.' },
    ],
    process: [
      { icon: 'dokumen', title: 'Pendaftaran peserta', text: 'Tempahan dibuka kepada individu, keluarga, organisasi dan institusi melalui laman rasmi ini.' },
      { icon: 'lembu', title: 'Pemilihan ternakan', text: 'Haiwan dipilih mengikut syariat: sihat, cukup umur dan berkualiti, dari pasaran ternakan tempatan.' },
      { icon: 'masjid', title: 'Penyembelihan mengikut syariah', text: 'Dilaksanakan oleh petugas berpengalaman dengan lafaz nama peserta dan niat yang jelas.' },
      { icon: 'tangan', title: 'Pengagihan daging', text: 'Daging diagihkan kepada keluarga fakir, miskin, anak yatim dan masyarakat setempat.' },
      { icon: 'carta', title: 'Laporan pelaksanaan', text: 'Video, foto dan laporan agihan dihantar ke pautan status peribadi setiap peserta.' },
    ],
    shariah: {
      advisorName: 'Datuk Prof. Dr. Mohamad Akram Laldin',
      rulingTitle: 'Muzakarah Jawatankuasa Fatwa Majlis Kebangsaan Bagi Hal Ehwal Agama Islam Malaysia kali ke-66 (25 November 2004)',
      rulingPoints: ['Wakalah dalam ibadah korban adalah harus.', 'Pengagihan daging korban ke negara lain adalah diharuskan.'],
      note: 'Menurut Dr. Zulkifli Mohamad Al-Bakri (mantan Menteri di Jabatan Perdana Menteri, Hal Ehwal Agama), korban di tempat sendiri lebih afdhal, namun korban di luar negara melalui wakalah adalah sah apabila terdapat keperluan yang lebih besar.',
    },
    people: [
      { id: 'ppl-1', name: 'Datuk Prof. Dr. Mohamad Akram Laldin', knownAs: '', role: 'Penasihat Syariah', photoUrl: null, public: true,
        summary: 'Tokoh terkemuka dalam bidang Fiqh, Usul al-Fiqh, Perbankan dan Kewangan Islam di peringkat nasional dan antarabangsa.',
        credentials: ['Profesor, INCEIF University', 'Ahli Majlis Penasihat Syariah Bank Negara Malaysia', 'Bekas Pengarah Eksekutif ISRA (2008–2023)', 'Ph.D. Usul al-Fiqh, University of Edinburgh'],
        quote: 'Program korban adalah satu amanah besar untuk memastikan ibadah dilaksanakan mengikut syariat serta memberi manfaat kepada masyarakat yang memerlukan.' },
      { id: 'ppl-2', name: 'Syamsul Amri bin Ismail', knownAs: 'Ustaz Syamsul Debat', role: 'Managing Director', photoUrl: null, public: true,
        summary: 'Pendakwah bebas, pakar motivasi, peguam dan personaliti media sosial yang aktif menyampaikan dakwah di seluruh Malaysia.',
        credentials: ['Universiti Teknologi MARA (UiTM)', 'Presiden Pertubuhan Alumni Debat Malaysia (ADAM)', 'Aktif di TV AlHijrah, RTM, Astro dan IKIM FM'],
        quote: 'Korban bukan sekadar ibadah peribadi, tetapi peluang untuk kita menggerakkan saudara seagama yang sangat memerlukan.' },
      { id: 'ppl-3', name: 'Mohamed Asri Jaafar', knownAs: '', role: 'Chief Operation Officer', photoUrl: null, public: true,
        summary: 'Pemimpin korporat dengan lebih 28 tahun pengalaman dalam transformasi korporat, tadbir urus dan perkongsian strategik.',
        credentials: ['Jawatan kepimpinan kanan, Telekom Malaysia & TM USA (2004–2015)', 'Ketua Pegawai Eksekutif, Fiberail Sdn Bhd (2019–2021)', 'Pengarah Urusan, Badai Kencana Sdn Bhd (2025–kini)'],
        quote: '' },
      { id: 'ppl-4', name: 'Azlan bin Abdul Jalil', knownAs: '', role: 'Social Service Manager', photoUrl: null, public: true,
        summary: 'Berpengalaman dalam latihan, kaunseling dan pengurusan program masyarakat.',
        credentials: ['Ijazah Sarjana Muda Undang-Undang, Universiti Al-Azhar', 'Pengarah Urusan, IP Minda Training & Consultancy (2006–kini)'],
        quote: 'Khidmat masyarakat, asas kesejahteraan ummah.' },
      { id: 'ppl-5', name: 'Jamaluddin Hussain', knownAs: '', role: 'Program Director', photoUrl: null, public: true,
        summary: 'Berpengalaman dalam perhubungan antarabangsa dan khidmat komuniti.',
        credentials: ['B.A. Usuluddin & Dakwah, Al-Azhar University of Mansoura', 'Ketua Jabatan MEDIU Community Service (sejak 2010)', 'Presiden Pertubuhan Kebajikan Atta\'awun Selangor'],
        quote: 'Bersama merealisasikan ummah sejahtera dan lestari.' },
      { id: 'ppl-6', name: 'Abdul Rahman bin Ismail', knownAs: '', role: 'Legal Affairs', photoUrl: null, public: true,
        summary: 'Peguam Bela dan Peguam Cara Mahkamah Tinggi Malaya dengan 16 tahun pengalaman guaman.',
        credentials: ['LL.B. (Hons.), UIAM', 'LL.M., Universiti Malaya', 'Peguam Bela dan Peguam Cara (2014)'],
        quote: '' },
    ],
    representatives: [
      ['Dr. Touri Mahi', 'Ivory Coast', '', 'afrika'], ['Ustaz Abdurrahman', 'Burkina Faso', '', 'afrika'], ['Syeikh Jibril', 'Nigeria', 'Taraba', 'afrika'],
      ['Mr. Sukhairone Adoum', 'Chad', '', 'afrika'], ['Hussain al Habshi', 'Kenya', 'Mombasa', 'afrika'], ['Abdirazak', 'Kenya', 'Dadaab & Garissa', 'afrika'],
      ['Dr. Assad Moindze', 'Comoros', '', 'afrika'], ['Cikgu Mousa bin Ibrahim', 'Tanzania', 'Dar es Salaam', 'afrika'], ['Jazim', 'Tanzania', 'Pulau Zanzibar', 'afrika'],
      ['Usmanove', 'Uzbekistan', '', 'asia'], ['Muslim Ahmad', 'Kemboja', '', 'asia'], ['Ustaz Bahrul Ulum', 'Filipina', '', 'asia'],
      ['Dr. Abd Karim', 'Rwanda', '', 'afrika'], ['Abu Bakar Gnali', 'Ghana', '', 'afrika'], ['Dr. Osman', 'Indonesia', 'Medan', 'asia'],
      ['Dr. Amal', 'Indonesia', 'Sulawesi', 'asia'], ['Hussein Sulaiman', 'Burundi', '', 'afrika'],
    ].map(([name, country, region, continent], i) => ({ id: `wkl-${i + 1}`, name, country, region, continent: continent as 'afrika' | 'asia', photoUrl: null, showName: false })),
    collaborations: [
      ['Al-Madinah Universiti', 10000], ['Pertubuhan Mahabbah Malaysia', 3000], ['EZ Qurban', 17000], ['AQ4U', 1000],
      ['Pertubuhan Kakitangan Suruhanjaya Sekuriti Malaysia', 10000], ['Nadi Sehat', 2000], ['Pertubuhan Kakitangan Islam Maybank', 5000], ['ICQ Global', 20000],
    ].map(([partner, animals], i) => ({ id: `ush-${i + 1}`, partner: partner as string, animals: animals as number, public: false })),
    documents: [
      { id: 'dok-1', title: 'Notifikasi bekalan haiwan korban 2026/1447H', issuer: 'High Council of Islamic Affairs, Chad (CSAI)', date: '2025-12-15', fileUrl: null, public: false,
        summary: 'Pelaksanaan 27–30 Mei 2026 di 100+ lokasi kampung dan bandar dalam 4 wilayah: 6,000 lembu untuk 90,000 keluarga (450,000 penerima), dibantu 1,000 sukarelawan.' },
      { id: 'dok-2', title: 'Surat persetujuan kerjasama Korban 2027', issuer: 'National Council for Islamic Affairs of Chad (NCIA)', date: '2026-09-13', fileUrl: null, public: false,
        summary: 'Rangka kerjasama perancangan, penyelarasan dan pelaksanaan Program Qurban 2027 di Chad, termasuk bimbingan agama, penentuan lokasi dan pemantauan agihan.' },
      { id: 'dok-3', title: 'Surat kolaborasi Program Qurban 2027/1448H', issuer: 'As-Safa Educational Foundation, Nigeria', date: '2026-02-01', fileUrl: null, public: false,
        summary: 'Bekalan 10,000–20,000 ekor lembu, unta, biri-biri dan kambing untuk agihan kepada golongan rentan dan pelarian dalam negeri (IDP) di Nigeria.' },
    ],
    activities: [
      { id: 'akt-1', title: 'Bertemu Mufti Chad', text: 'Kunjungan hormat kepada Mufti Chad, Syeikh Ahmat Mahamat Annour, bagi mengukuhkan kerjasama pelaksanaan korban. Silaturahim merentasi sempadan, menyatukan usaha untuk ummah.', photos: [ph('akt-1-1', 'Pertemuan bersama Mufti Chad')] },
      { id: 'akt-2', title: 'Korban di Dar es Salaam', text: 'Proses sembelihan dan pelapahan di pusat sembelihan dilaksanakan secara sistematik: perancangan tersusun, petugas berdisiplin, pemantauan ketat, kebersihan terjaga dan agihan kepada komuniti.', photos: [ph('akt-2-1', 'Pusat sembelihan, Dar es Salaam'), ph('akt-2-2', 'Agihan kepada komuniti')] },
    ],
    proof: {
      title: 'Korban kami di Chad',
      note: 'Angka 1447H berdasarkan notis High Council of Islamic Affairs Chad (15 Dis 2025). Foto dan video di bawah ialah rakaman sebenar pelaksanaan.',
      stats: [
        { value: '6,000', label: 'lembu, korban Chad 1447H' },
        { value: '90,000', label: 'keluarga menerima daging' },
        { value: '100+', label: 'lokasi dalam 4 wilayah' },
      ],
      gallery: [
        ph('bkt-1', 'Video sembelihan dengan nama peserta dibacakan'),
        ph('bkt-2', 'Pasar ternakan di Chad'),
        ph('bkt-3', 'Agihan daging kepada komuniti'),
        ph('bkt-4', 'Pek daging sedia diagih'),
        ph('bkt-5', 'Laporan agihan & sijil digital'),
      ],
    },
    agentBenefits: [
      { icon: 'syiling', title: 'Jana dana organisasi', text: 'Komisen atas setiap tempahan yang dibayar melalui pautan anda, dibayar setiap bulan ke akaun bank organisasi.' },
      { icon: 'megafon', title: 'Bahan promosi disediakan', text: 'Poster, kod QR, teks WhatsApp dan kit closing yang sudah mengandungi kod organisasi anda.' },
      { icon: 'dokumen', title: 'Pendaftaran mudah', text: 'Pelanggan menempah dan membayar sendiri dalam talian tanpa akaun. Anda hanya kongsi pautan.' },
      { icon: 'perisai', title: 'Kerjasama rasmi dan dipercayai', text: 'Program dilaksanakan bersama majlis hal ehwal Islam di negara pelaksanaan melalui jaringan rasmi.' },
      { icon: 'sokongan', title: 'Sokongan sepanjang kempen', text: 'Pasukan penganjur membantu dari perancangan, bahan promosi hingga laporan agihan selesai.' },
    ],
    updatedAt: now,
  }
}

/** "Mengapa Chad" (Closing Kit p.4), used as the Chad programme's highlights. */
export const CHAD_HIGHLIGHTS: ContentCard[] = [
  { icon: 'masjid', title: 'Kerjasama rasmi dengan pihak berautoriti Islam', text: 'Program dilaksanakan bersama majlis hal ehwal Islam Chad, badan autoriti hal ehwal Islam di negara tersebut.' },
  { icon: 'komuniti', title: 'Komuniti Muslim yang besar dan memerlukan', text: 'Ramai keluarga Muslim hidup dalam keadaan serba kekurangan, terutama di kawasan luar bandar dan pedalaman.' },
  { icon: 'syiling', title: 'Harga berpatutan', text: 'Kos ternakan tempatan membolehkan harga penyertaan yang mampu milik untuk umat Islam di Malaysia.' },
  { icon: 'jabat', title: 'Berpengalaman dalam pengurusan korban', text: 'Pelaksanaan melalui jaringan kerjasama rasmi dengan institusi Islam di Chad, memastikan agihan tersusun dan dipercayai.' },
  { icon: 'lembu', title: 'Bekalan ternakan yang kukuh', text: 'Chad terkenal dengan penternakan lembu, kambing, biri-biri dan unta, sekali gus membantu ekonomi penternak tempatan.' },
  { icon: 'kamera', title: 'Dokumentasi program yang telus', text: 'Peserta menerima video, foto dan laporan pelaksanaan sebagai bukti agihan korban.' },
]

export function defaultClosingKit(now: string, orgShort = 'CCG'): ClosingKit {
  const o = (id: number, objection: string, quote: string, answer: string) => ({ id: `ojk-${id}`, objection, quote, answer })
  return {
    intro: 'Jawab soalan, atasi keraguan, bina keyakinan. Ingat: ejen hanya berkongsi pautan rujukan dan kod QR. Pelanggan mengisi borang dan membayar sendiri di laman rasmi melalui FPX atau DuitNow QR. Ejen tidak menerima wang, tidak menempah bagi pihak pelanggan dan tidak boleh menyimpan tempat.',
    formula: [
      { icon: 'telinga', title: 'Dengar', text: 'Fahami keperluan dan kebimbangan pelanggan.' },
      { icon: 'perisai', title: 'Yakinkan', text: 'Dengan fakta, hukum syarak dan manfaat yang jelas.' },
      { icon: 'hati', title: 'Sentuh hati', text: 'Tunjukkan impak kepada umat Islam yang memerlukan.' },
      { icon: 'sasaran', title: 'Ajak bertindak', text: 'Kongsi pautan rujukan anda supaya mereka menempah sendiri hari ini.' },
    ],
    objections: [
      o(1, 'Harga terlalu mahal', 'Kosnya nampak tinggi, lebih baik saya lakukan sendiri di tempat lain.', 'Harga ditentukan berdasarkan kos sebenar: pembelian haiwan, penyembelihan, agihan, logistik dan dokumentasi. Harga sama untuk semua dan dipaparkan di laman rasmi. Ia bukan semata-mata harga, tetapi pelaburan pahala dan manfaat kepada ramai.'),
      o(2, 'Bimbang korban tidak sampai kepada yang berhak', 'Boleh jadi nanti tidak sampai, atau tersalah sasaran.', `${orgShort} bekerjasama dengan majlis hal ehwal Islam Chad dan rangkaian tempatan yang dipercayai. Setiap haiwan bertag; video sembelihan dengan nama dibacakan, foto dan laporan agihan dihantar ke pautan status peribadi peserta.`),
      o(3, 'Korban di luar negara tidak sah', 'Adakah korban di luar negara sah menurut syarak?', 'Ya, sah. Muzakarah Jawatankuasa Fatwa Kebangsaan kali ke-66 (2004) memutuskan wakalah dalam korban adalah harus dan agihan daging ke negara lain diharuskan. Dr. Zulkifli Mohamad Al-Bakri juga menjelaskan korban melalui wakalah di luar negara sah apabila terdapat keperluan yang lebih besar.'),
      o(4, 'Kenapa Chad? Banyak negara lain lebih dekat', 'Kenapa tidak di negara lain yang lebih mudah diakses?', 'Chad mempunyai komuniti Muslim yang besar dan ramai keluarga yang memerlukan bantuan, serta kerjasama rasmi dengan majlis hal ehwal Islam di sana. Ini menjadikan impak lebih besar dan tepat sasaran.'),
      o(5, 'Saya sudah ada tempat korban lain', 'Saya sudah berdaftar di tempat lain, tidak perlu lagi.', 'Alhamdulillah. Jika berkesempatan, korban di Chad adalah peluang menambah pahala dan memberi manfaat kepada mereka yang lebih jauh dan sangat memerlukan.'),
      o(6, 'Saya belum pasti dan ingin fikir dulu', 'Boleh saya tanya dulu keluarga?', 'Tiada masalah. Simpan pautan rujukan ini dan tempah sendiri bila-bila masa sebelum tarikh tutup. Kuota terhad dan tempat hanya disahkan selepas bayaran, jadi lebih baik sahkan awal.'),
      o(7, 'Bagaimana dengan kualiti daging dan kesihatan haiwan?', 'Adakah haiwan sihat dan dagingnya berkualiti?', 'Haiwan dipilih mengikut syarat syarak dan kesihatan yang baik. Penyembelihan dilakukan oleh petugas Muslim yang berpengalaman dan mengikut kaedah Islam.'),
      o(8, 'Adakah ada dokumentasi dan laporan?', 'Saya perlukan bukti pelaksanaan yang jelas.', 'Ya. Setiap haiwan disertakan video sembelihan dengan nama peserta dibacakan, foto dan laporan agihan, serta sijil digital untuk setiap nama, semuanya di pautan status peribadi.'),
      o(9, 'Adakah bantuan ini benar-benar sampai kepada mereka yang memerlukan?', 'Kanak-kanak dan orang tua di Chad sangat memerlukan. Adakah ia sampai?', `Ya. ${orgShort} menyalurkan daging kepada keluarga miskin, anak yatim, ibu tunggal, warga emas dan komuniti setempat melalui kerjasama dengan pihak berautoriti Islam di Chad.`),
      o(10, 'Saya ingin berkongsi rezeki bersama keluarga', 'Bagaimana caranya untuk melibatkan ahli keluarga atau rakan-rakan?', 'Sangat baik. Pilih seekor lembu (7 nama) dan isi nama setiap ahli keluarga, atau setiap orang menempah bahagian sendiri melalui pautan yang sama.'),
    ],
    partnerFormula: ['Dengar keperluan organisasi', 'Rancang & yakinkan penyelesaian', 'Sebarkan kepada komuniti', 'Jana dana bersama-sama', 'Lebih banyak manfaat untuk ummah'],
    pdfUrl: null,
    updatedAt: now,
  }
}
