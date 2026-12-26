import '../lib/i18n-spaet.ts' // Texte der nachgeladenen Ansichten
import type { AppRoute } from '../lib/router.ts'
import type { Dataset } from '../lib/data.ts'
import { DatenschutzView } from './Datenschutz.tsx'
import { ImpressumView, NewsletterView, SourcesView, SubscribeView } from './StaticViews.tsx'

/** Die Seiten ohne eigenes Paket — je Adresse eine; News, Saison und „Verpasst?“ lädt `SeitenAnsichtLazy.tsx` einzeln. */
export function SeitenAnsicht({ route, data }: { route: AppRoute; data: Dataset }) {
  switch (route.view) {
    case 'abo':
      return <SubscribeView meta={data.meta} />
    case 'newsletter':
      return <NewsletterView meta={data.meta} data={data} />
    case 'quellen':
      return <SourcesView meta={data.meta} />
    case 'impressum':
      return <ImpressumView />
    case 'datenschutz':
      return <DatenschutzView />
    default:
      return null
  }
}
