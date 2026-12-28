import { useMemo } from 'react'
import { zaehleErst, type NewsErst } from '@shared/news-teil.ts'
import { type NewsEintrag } from '@shared/types.ts'
import { type Dataset } from './data.ts'
import { ecchiZeigen, ohneAusgeblendete } from './ecchi.ts'
import { gruppeVon, type NewsGruppe } from './news-gruppen.ts'
import { ohneEingeordnete, verlaeufeAus, type Verlaeufe } from './news-verlauf.ts'

export interface NewsListe {
  verlaeufe: Verlaeufe
  jeArt: Map<NewsGruppe, number>
  tage: [string, NewsEintrag[]][]
  aeltereGibtEs: boolean
}

/**
 * Aus den geladenen Meldungen die Tagesliste ableiten: Zeitfenster, Ausblendungen, Verläufe, Filter. `erst`: Es ist nur der Anfang da; dann stehen nur seine
 * vollständigen Tage in der Liste, die Zahlen an den Filtern kommen aus der Kopfdatei und stimmen schon.
 */
export function useNewsListe(
  data: Dataset,
  meldungen: NewsEintrag[] | null,
  grenze: string,
  filter: NewsGruppe | null,
  erst?: NewsErst,
): NewsListe {
  /* Überholte Meldungen stehen unter der, die sie überholt hat — nicht mehr in ihrer eigenen Tagesliste. */
  const verlaeufe = useMemo(() => verlaeufeAus(meldungen ?? []), [meldungen])
  const sichtbar = useMemo(
    () => ohneEingeordnete(ohneAusgeblendete((meldungen ?? []).filter((e) => e.am >= grenze), data.titleById), verlaeufe.eingeordnet),
    [meldungen, grenze, verlaeufe, data],
  )
  const aeltereGibtEs = ohneEingeordnete(ohneAusgeblendete(meldungen ?? [], data.titleById), verlaeufe.eingeordnet).some((e) => e.am < grenze)

  /* Wie oft jede Art vorkommt — die Filterleiste zeigt nur, was es gibt. */
  const jeArt = useMemo(() => {
    if (erst) return zaehleErst(erst, grenze, ecchiZeigen()) as Map<NewsGruppe, number>
    const zahl = new Map<NewsGruppe, number>()
    for (const e of sichtbar) for (const m of e.meldungen) zahl.set(gruppeVon(m), (zahl.get(gruppeVon(m)) ?? 0) + 1)
    return zahl
  }, [sichtbar, erst, grenze])

  const tage = useMemo(() => {
    const jeTag = new Map<string, NewsEintrag[]>()
    for (const e of sichtbar) {
      if (filter && !e.meldungen.some((m) => gruppeVon(m) === filter)) continue
      /* Gruppiert wird nach dem Tag, nicht nach dem Zeitstempel — sonst bekäme jede Uhrzeit ihre eigene Überschrift. */
      const tag = e.am.slice(0, 10)
      if (erst && tag < erst.ab) continue
      const liste = jeTag.get(tag) ?? []
      liste.push(e)
      jeTag.set(tag, liste)
    }
    return [...jeTag.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [sichtbar, filter, erst])

  return { verlaeufe, jeArt, tage, aeltereGibtEs }
}
