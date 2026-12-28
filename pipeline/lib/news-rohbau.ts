/**
 * Die großen Kacheln und die neueste Ausgabe der News im HTML von `/news/` (28.12.2026): der Rohbau (`ansicht-rohbau.ts`) aus ihrer Kopfdatei.
 *
 * Meldungen wechseln oft, und nicht jeder sieht dieselben. Darum gilt hier mehr als bei der Datenbank:
 * - Er entsteht aus derselben `news-kopf.json`, deren Kennung die Seite trägt, und die Wache nach dem Bau vergleicht beide (`rohbauMangel`).
 * - Trägt die neueste Ausgabe eine zurückgezogene Meldung, bleibt die ganze Ausgabe weg: Die Seite streicht die Meldung durch, der Rohbau zeigt sie nie.
 * - Wer sich Titel gemerkt, welche ausgeblendet oder Ecchi eingeschaltet hat, bekommt ihn nicht (`ohne`): Der Kasten der Favoriten schöbe die Seite, andere Kacheln
 *   stünden vorn.
 */
import { createElement as h } from 'react'
import { aufmacherAus } from '../../shared/news-aufmacher.ts'
import { erstReicht } from '../../shared/news-teil.ts'
import { START_KOEPFE, type StartKopf } from '../../shared/start-koepfe.ts'
import type { DataMeta } from '../../shared/types.ts'
import { istEcchi } from '../../web/src/lib/ecchi.ts'
import { GESEHEN_SCHLUESSEL } from '../../web/src/lib/gesehen-schluessel.ts'
import { aufmacherBild } from '../../web/src/lib/news-bild.ts'
import { nichts, zeichneRohbau, type Rohbau } from './ansicht-rohbau.ts'

/** Kein Tag liegt danach: Mit ihm als erstem ganzen Tag (`NewsErst.ab`) zeichnet die Ansicht keine Ausgabe; auch das Kino dahinter entfällt, es rückte sonst nach oben. */
const NIE = '9999-12-31'

/** Die Kopfdatei ohne ihre Ausgabe, wenn darin eine Meldung zurückgezogen ist. Die großen Kacheln tragen nie eine (`meldungGilt`). */
function ohneZurueckgezogene(kopf: StartKopf): StartKopf {
  const { news = [], erst } = kopf
  const weg = news.some((e) => e.am.slice(0, 10) >= erst!.ab && e.meldungen.some((m) => m.zurueckgezogen))
  return weg ? { ...kopf, erst: { ...erst!, ab: NIE, kino: 0 } } : kopf
}

/** Das HTML der ersten Bildschirmseite für `heute`; leer ohne große Kachel mit Bild und an einem Tag, für den die Kopfdatei nicht reicht. */
export async function newsHtml(kopf: StartKopf, meta: DataMeta, heute: string): Promise<string> {
  const ecchi = new Set(kopf.titles.filter(istEcchi).map((t) => t.id))
  const [grosse] = aufmacherAus(kopf.news ?? [], heute, (id) => ecchi.has(id))
  if (!kopf.erst || !erstReicht(kopf.erst, heute) || !grosse || !aufmacherBild(grosse.e).src) return ''
  return zeichneRohbau('news', async () => {
    const [{ NewsView }, { kopfDatensatz }] = await Promise.all([import('../../web/src/components/NewsView.tsx'), import('../../web/src/lib/kopf-datensatz.ts')])
    return h(NewsView, { data: kopfDatensatz(ohneZurueckgezogene(kopf), meta), oeffne: nichts })
  })
}

export const NEWS_ROHBAU: Rohbau<StartKopf> = {
  ansicht: 'news',
  kopfDatei: START_KOEPFE.news,
  html: newsHtml,
  gelesen: (meta) => [GESEHEN_SCHLUESSEL, meta.patchnotesStand ?? ''],
  ohne: [['favorites', '\\d'], ['hidden', '\\d'], ['ecchiZeigen', '1']],
}
