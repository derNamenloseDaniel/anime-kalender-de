import { Suspense, type ComponentProps } from 'react'
import { useLang } from '../lib/i18n.tsx'
import { lazyMitRueckfall } from './lazy-mit-rueckfall.tsx'

type Spaet = typeof import('./news-spaet.tsx')
const laden = () => import('./news-spaet.tsx')
const Kino = lazyMitRueckfall<ComponentProps<Spaet['KinoKarussell']>>(laden, (m) => m.KinoKarussell)
const Liste = lazyMitRueckfall<ComponentProps<Spaet['NewsMeldungsListe']>>(laden, (m) => m.NewsMeldungsListe)

/** Holt das Paket, sobald das größte Bild steht, nicht erst beim Klick: Ein alter Tab fände es nach einem Deploy nicht mehr. */
export const newsSpaetVorab = (): Promise<unknown> => Promise.all([Kino.vorab(), Liste.vorab()])

/** Hält den Platz des Karussells (Maße wie `news-kino.tsx` und `kino-karte.tsx`), damit darunter nichts springt. */
function KinoPlatz({ zahl = 9 }: { zahl?: number }) {
  const { t } = useLang()
  return (
    <div className="mb-6" data-kino-platz="">
      <h2 className="mb-2 font-display text-t1 leading-tight font-bold tracking-[-0.01em] text-ak-text">{t('news.kino.titel')}</h2>
      <div aria-hidden="true" className="flex gap-3 overflow-hidden pb-2">
        {Array.from({ length: Math.min(zahl, 9) }, (_, i) => (
          <span key={i} className="w-28 shrink-0 pb-9">
            <span className="block aspect-[2/3] w-full rounded bg-ak-flaeche-2" />
          </span>
        ))}
      </div>
    </div>
  )
}

/** Das Karussell; solange die Filme oder das Paket fehlen, sein Platz. */
export function NewsKino(p: ComponentProps<typeof Kino>): React.JSX.Element | null {
  const erst = p.data.newsErst
  if (erst) return erst.kino > 0 ? <KinoPlatz zahl={erst.kino} /> : null
  return (
    <Suspense fallback={<KinoPlatz />}>
      <Kino {...p} />
    </Suspense>
  )
}

export const NewsMeldungsListe = (p: ComponentProps<typeof Liste>): React.JSX.Element => (
  <Suspense fallback={null}>
    <Liste {...p} />
  </Suspense>
)
