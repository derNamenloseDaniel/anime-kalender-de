import type { GeschichteArt, GeschichteEintrag } from '@shared/types.ts'
import { useLang } from '../../lib/i18n.tsx'
import { anbieterDerMeldung, datumKurz } from '../../lib/news-text.ts'
import { QuellenKnopf } from '../beleg-dialog.tsx'

const FARBE: Record<GeschichteArt, { marke: string; punkt: string }> = {
  lief: { marke: 'bg-ak-gut-grund text-ak-gut-text', punkt: 'bg-ak-gut' },
  abgang: { marke: 'bg-ak-flaeche-2 text-ak-leise', punkt: 'bg-ak-leise' },
  rueckkehr: { marke: 'bg-ak-info-grund text-ak-info-text', punkt: 'bg-ak-info' },
  disc: { marke: 'bg-ak-favorit/15 text-ak-favorit-text', punkt: 'bg-ak-favorit-text' },
  messung: { marke: 'bg-ak-warnung-grund text-ak-warnung-text', punkt: 'bg-ak-warnung' },
}

/** „Anfang März 2026“: der gerechnete Tag, so ungefähr wie die Quelle. */
export function ungefaehrText(tag: string): string {
  const d = Number(tag.slice(8, 10))
  const monat = new Date(`${tag}T12:00:00Z`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return `${d <= 10 ? 'Anfang' : d <= 20 ? 'Mitte' : 'Ende'} ${monat}`
}

/** Der Satz eines Eintrags; der Ereignistag steht als Marke daneben. */
export function geschichteSatz(e: GeschichteEintrag, t: ReturnType<typeof useLang>['t']): string {
  const anbieter = anbieterDerMeldung(e)
  if (e.art === 'abgang' && e.etwa) {
    /* Prime ohne Kanal ist das Angebot ohne Aufpreis, nicht ein Zusatzkanal. */
    const wo = e.platform === 'primevideo' && !e.kanal ? t('geschichte.inPrime') : t('geschichte.beiAnbieter', { anbieter })
    return t('geschichte.abgangEtwa', { quelle: e.beleg.name, zeit: ungefaehrText(e.am), wo })
  }
  if (e.art === 'abgang' && e.spaetestens) return t('geschichte.abgangSpaetestens', { datum: datumKurz(e.am), anbieter })
  return t(`geschichte.${e.art}` as never, { anbieter, quelle: e.beleg.name, ausgabe: e.ausgabe ?? '', ton: e.ton ?? '' })
}

/** Ein Eintrag der belegten Geschichte in der Zeitleiste des Panels (Issue 7938). */
export function GeschichteZeile({ e }: { e: GeschichteEintrag }) {
  const { t } = useLang()
  const satz = geschichteSatz(e, t)
  return (
    <li className="relative flex flex-col gap-1">
      <span aria-hidden className={`absolute -left-[17px] top-1.5 size-[9px] rounded-full ring-2 ring-ak-flaeche ${FARBE[e.art].punkt}`} />
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="shrink-0 rounded-md bg-ak-flaeche-2 px-1.5 py-0.5 text-t5 font-semibold tabular-nums text-ak-text">{e.etwa ? `≈ ${e.am.slice(5, 7)}.${e.am.slice(0, 4)}` : datumKurz(e.am)}</span>
        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-t5 font-semibold ${FARBE[e.art].marke}`}>{t(`geschichte.art.${e.art}` as never)}</span>
        <QuellenKnopf belege={[e.beleg]} betreff={satz} />
      </span>
      <span className="text-t4 font-semibold text-ak-text">{satz}</span>
    </li>
  )
}
