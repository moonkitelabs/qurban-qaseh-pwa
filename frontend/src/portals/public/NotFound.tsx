import { Compass } from 'lucide-react'
import { Seo } from '@/components/Seo'
import { ButtonLink } from '@/components/ui'

export default function NotFound({ title = 'Halaman tidak dijumpai', text = 'Pautan ini mungkin salah atau telah dipindahkan.' }: { title?: string; text?: string }) {
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <Seo title={title} noindex />
      <div>
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-soft text-forest"><Compass className="size-7" aria-hidden /></div>
        <h1 className="mt-5 text-2xl font-extrabold">{title}</h1>
        <p className="mt-2 text-text-2">{text}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/">Ke laman utama</ButtonLink>
          <ButtonLink to="/semak-status" variant="outline">Semak status tempahan</ButtonLink>
        </div>
      </div>
    </div>
  )
}
