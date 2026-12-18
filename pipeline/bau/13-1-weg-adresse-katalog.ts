import { type StreamLink, type Title } from '../../shared/types.ts'
import { type KatalogEintrag } from '../lib/rtlplus-gattung.ts'
import { log, readJson } from '../lib/util.ts'

/** Der Sammler-Katalog der RTL+-Programmseiten (`pipeline/fetch-rtlplus-katalog.mjs`), je Titelkennung ein Eintrag. */
export type RtlKatalog = Record<string, KatalogEintrag>

export function ladeRtlKatalog(lies: typeof readJson = readJson): RtlKatalog {
  /* `_verworfen` und `_ohneJahr` sind Merklisten des Sammlers, keine Titel. */
  const roh = lies<Record<string, unknown>>('data/rtlplus-katalog.json', {})
  return Object.fromEntries(Object.entries(roh).filter(([k]) => !k.startsWith('_'))) as RtlKatalog
}

/**
 * Die Katalogseite für einen RTL+-Weg ohne Adresse. Nur ein Eintrag mit `beleg` zählt: den setzt der Sammler erst, wenn die Seite gegen
 * den Titel bestanden hat (Folgentitel oder Jahr). Ein bloßer Namenstreffer im Slug reicht nicht (17.12.2026: `wickie-…-p_5062` ist die
 * CGI-Neuauflage von 2013 und stand seit 30.08.2026 unter Wickie 1974).
 */
export function katalogAdresse(weg: StreamLink, titelId: number, katalog: RtlKatalog): string | undefined {
  if (weg.platform !== 'rtlplus' || weg.url) return undefined
  const e = katalog[String(titelId)]
  if (!e || e.gattung !== 'video' || typeof e.beleg !== 'string' || !e.beleg) return undefined
  return /^https:\/\/plus\.rtl\.de\/[^?#]+-p_\d+$/.test(e.url) ? e.url : undefined
}

/**
 * **Ein RTL+-Weg ohne Adresse nimmt die geprüfte Seite aus dem Katalog** (17.12.2026, Heidi und Wickie bei RTL+: Anime2You-Termin und
 * Weg blieben leer, der Katalog wurde gesammelt, aber von keinem Bauschritt gelesen). Danach gibt `adresseDesWegs` sie an den Termin weiter.
 * Gibt zurück, wie vielen Wegen die Adresse ergänzt wurde.
 */
export function uebernehmeKatalogAdressen(titles: Title[], katalog: RtlKatalog): number {
  const ergaenzt: string[] = []
  for (const titel of titles) {
    for (const weg of titel.streams ?? []) {
      const url = katalogAdresse(weg, titel.id, katalog)
      if (!url || titel.streams.some((s) => s.url === url)) continue
      weg.url = url
      ergaenzt.push(`${titel.titleDe ?? titel.titleEn ?? titel.id} → ${url}`)
    }
  }
  if (ergaenzt.length) log(`${ergaenzt.length} RTL+-Wege ohne Adresse haben die geprüfte Seite aus data/rtlplus-katalog.json übernommen: ${ergaenzt.join(', ')}`)
  return ergaenzt.length
}
