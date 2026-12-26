import { adressGleich, adressKern } from '../../shared/adresse-kern.ts'
import { amazonTitelAdresse } from './amazon-adresse.ts'
import { gtiAus } from './amazon-gti.ts'
import type { DubCheck } from './dub-confirmed.ts'
import { notizSeite } from './kanal-titel.ts'
import type { GtiBelegt } from './prime-gleiche-gti.ts'

export interface GelesenMeldung {
  plattform: string
  /** Kennung der Seite, auf der gelesen wurde; fehlt sie (Altbestand), gilt die aufgerufene Adresse. */
  seite?: string | null
  /** Die erste Folge der gelesenen Liste. */
  asin?: string | null
  folgen: { unsere: number | null }[]
}

/** Welche Seiten unter einer aufgerufenen Adresse gelesen wurden, über alle Meldungen und Handbelege („Amazon-Seite <Kennung>“). */
function geleseneSeitenJeAdresse(meldungen: Readonly<Record<string, GelesenMeldung>>, belege: readonly DubCheck[]): Map<string, Set<string>> {
  const je = new Map<string, Set<string>>()
  const merke = (aufgerufen: string, seite: string): void => {
    const kern = adressKern(aufgerufen)
    const vorhanden = je.get(kern)
    if (vorhanden) vorhanden.add(adressKern(amazonTitelAdresse(seite)))
    else je.set(kern, new Set([adressKern(amazonTitelAdresse(seite))]))
  }
  for (const [schluessel, m] of Object.entries(meldungen)) if (m.plattform === 'primevideo' && m.seite) merke(schluessel, m.seite)
  for (const c of belege) {
    const seite = c.platform === 'primevideo' && c.url ? notizSeite(c) : undefined
    if (seite) merke(c.url!, seite)
  }
  return je
}

/**
 * **Belegt eine Prime-Meldung diese Adresse?** (26.12.2026) Nur die Seite, auf der gelesen wurde. Gemeldet wird unter der Adresse der
 * Prüfliste; nach einem Staffelwechsel liegt darunter eine andere Staffel (Monster Rancher 13201: das Deutsch an B0CVKVFXYC
 * stammte von B0D5843NGD, der ersten Staffel).
 *
 * Als dieselbe Seite zählen:
 * - die erste Folge der gelesenen Liste (`asin`): Eine Meldung von der Suche hat keine andere Adresse;
 * - zwei Adressen mit derselben gti (`data/amazon-gti-belegt.json`);
 * - eine umgeleitete Adresse: Unter ihr wurde immer dieselbe andere Seite gelesen, nie sie selbst, und die Meldung ordnet Folgen
 *   dieses Titels zu.
 */
export function baueSeitenUrteil(
  meldungen: Readonly<Record<string, GelesenMeldung>>,
  belege: readonly DubCheck[],
  gti: GtiBelegt,
): (meldung: GelesenMeldung, adresse: string | null) => boolean {
  const gelesen = geleseneSeitenJeAdresse(meldungen, belege)
  const gtiVon = (url: string): string | undefined => gtiAus(url) ?? gti[adressKern(url)]
  return (meldung, adresse) => {
    if (meldung.plattform !== 'primevideo' || !meldung.seite || !adresse) return true
    const seite = amazonTitelAdresse(meldung.seite)
    if (adressGleich(adresse, seite) || (meldung.asin && adressGleich(adresse, amazonTitelAdresse(meldung.asin)))) return true
    const inhalt = gtiVon(adresse)
    if (inhalt && inhalt === gtiVon(seite)) return true
    const unter = gelesen.get(adressKern(adresse))
    return unter?.size === 1 && unter.has(adressKern(seite)) && meldung.folgen.some((f) => f.unsere !== null)
  }
}
