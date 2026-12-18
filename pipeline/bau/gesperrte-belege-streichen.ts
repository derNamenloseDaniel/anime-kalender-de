import { resolve } from 'node:path'
import { ROOT, log } from '../lib/util.ts'
import { ladeBelegeEntfernt, wegIstGesperrt } from '../lib/belege-entfernt.ts'
import type { BelegEntfernt } from '../lib/sperr-kern.ts'
import type { Title } from '../../shared/types.ts'

/**
 * **Ein Eintrag in `data/belege-entfernt.yaml` sperrt das Paar (Titel, Seite) für jede Quelle** (18.12.2026).
 *
 * Die Sperrliste griff bisher nur dort, wo ein Leser sie selbst fragte (Meldungen, Merkliste, Handbelege). Chaika Staffel 2
 * (20719) stand trotz Eintrag für `B07MXMCF4V` mit `dub: true` ohne Beleg im Bestand: Das Urteil aus Stufe 3
 * (`urteilSchliesstLuecken`, `data/urteile.json`) setzt `dub` je Titel und Anbieter, nicht je Adresse, und fragte die Liste nie.
 * Statt jede der Stellen einzeln zu stopfen, die `dub` setzen, nimmt dieser Schritt am Ende des Baus jede Sprachangabe von einem
 * gesperrten Paar. Der Verweis selbst bleibt (er sagt „hier gibt es das“); er trägt dann kein Deutsch mehr, also „🇩🇪 ?“.
 * Vergleich über `sperrKern`: `/dp/` und `/gp/video/detail/` sind dieselbe Seite; auch die Seitenkennung am Weg (`seite`) zählt.
 */
export function streicheGesperrteBelege(titles: Iterable<Title>, entfernt: readonly BelegEntfernt[]): string[] {
  const gestrichen: string[] = []
  if (!entfernt.length) return gestrichen
  for (const title of titles) {
    for (const stream of title.streams ?? []) {
      if (stream.dub === undefined && !stream.dubBeleg && !stream.dubRanges?.length) continue
      if (!wegIstGesperrt(entfernt, title.id, stream)) continue
      delete stream.dub
      delete stream.dubRanges
      delete stream.dubBeleg
      gestrichen.push(`${title.id} ${stream.platform} ${stream.url}`)
    }
  }
  return gestrichen
}

/** Der Aufruf im Bau: liest `data/belege-entfernt.yaml` und meldet jeden Streich (kein stiller Verwurf). */
export function streicheGesperrteBelegeImBau(titles: Iterable<Title>): number {
  const gestrichen = streicheGesperrteBelege(titles, ladeBelegeEntfernt(resolve(ROOT, 'data/belege-entfernt.yaml')))
  if (gestrichen.length) log(`${gestrichen.length} Sprachangabe(n) an gesperrten Paaren (belege-entfernt.yaml) gestrichen: ${gestrichen.join('; ')}`)
  return gestrichen.length
}
