/** Was die Auswahl von einem Katalogtitel ohne Synchro braucht. */
export type KatalogTitel = { id: number; format?: string; jpYear?: number }

export type TitelAuswahl = {
  /** Hat der Titel eine aniSearch-Kennung und ist seine Lesung fällig? */
  faellig: (t: KatalogTitel) => boolean
  /** Mitglieder einer Reihenliste: sie sind sichtbar und kommen ohne Ansehen von Format und Jahr, und zwar vorn. */
  inReihe: ReadonlySet<number>
  /** `--alle`: ohne Format- und Jahresfilter. */
  alle: boolean
  /** Das laufende Jahr. */
  jahr: number
}

/**
 * Serien ab 2015; dazu Filme ab dem Vorjahr: Der Jahres- und Formatfilter spart Abrufe im Altbestand, ein neuer Film außerhalb einer Reihe
 * bekam so nie einen deutschen Namen. Ab dem Vorjahr, damit ein Dezemberfilm am 1. Januar nicht herausfällt.
 */
const imBlick = (t: KatalogTitel, jahr: number): boolean =>
  (['TV', 'ONA'].includes(t.format ?? '') && (t.jpYear ?? 0) >= 2015) || (t.format === 'MOVIE' && (t.jpYear ?? 0) >= jahr - 1)

/** Die Warteschlange des Titel-Laufs: Reihenmitglieder zuerst, dann neuestes Jahr. */
export function titelWarteschlange<T extends KatalogTitel>(ohne: T[], o: TitelAuswahl): T[] {
  return ohne
    .filter(o.faellig)
    .filter((t) => o.alle || o.inReihe.has(t.id) || imBlick(t, o.jahr))
    .sort((a, b) => {
      const r = Number(o.inReihe.has(b.id)) - Number(o.inReihe.has(a.id))
      return r !== 0 ? r : (b.jpYear ?? 0) - (a.jpYear ?? 0)
    })
}
