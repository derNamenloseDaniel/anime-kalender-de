import { resolve } from 'node:path'
import { ROOT, log } from '../lib/util.ts'
import { ladeBelegeEntfernt, wegIstGesperrt } from '../lib/belege-entfernt.ts'
import type { BelegEntfernt } from '../lib/sperr-kern.ts'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'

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

/**
 * Einträge mit `wegEntfaellt` (Issue 8049 G, Heidi an einer Filmseite): Der Weg fällt am Titel weg, auch unter „Weitere Anbieter“
 * (`watchLinks`, Café Terrace Staffel 2 an einer Amazon-Seite ohne Folgen), und Termine desselben Titels verlieren die Adresse. Der Termin selbst bleibt, er ist eigens belegt.
 */
export function entferneGesperrteWege(titles: Iterable<Title>, termine: readonly (Release | ReleaseEvent)[], entfernt: readonly BelegEntfernt[]): string[] {
  const sperren = entfernt.filter((x) => x.wegEntfaellt)
  const weg: string[] = []
  if (!sperren.length) return weg
  for (const title of titles) {
    const weitere = (title.watchLinks ?? []).filter((w) => !wegIstGesperrt(sperren, title.id, w))
    for (const w of title.watchLinks ?? []) if (!weitere.includes(w)) weg.push(`${title.id} ${w.name} ${w.url}`)
    if (title.watchLinks) title.watchLinks = weitere
    const bleibt = (title.streams ?? []).filter((s) => !wegIstGesperrt(sperren, title.id, s))
    if (bleibt.length === (title.streams ?? []).length) continue
    for (const s of title.streams) if (!bleibt.includes(s)) weg.push(`${title.id} ${s.platform} ${s.url}`)
    title.streams = bleibt
  }
  /* Nur Releases tragen `platformUrl`; an einem Ereignis ohne das Feld passiert nichts. */
  for (const t of termine as Release[]) if (t.platformUrl && wegIstGesperrt(sperren, t.titleId, { url: t.platformUrl })) delete t.platformUrl
  return weg
}

/** Der Aufruf im Bau, mit Meldung je Weg. */
export function entferneGesperrteWegeImBau(titles: Iterable<Title>, termine: readonly (Release | ReleaseEvent)[]): number {
  const weg = entferneGesperrteWege(titles, termine, ladeBelegeEntfernt(resolve(ROOT, 'data/belege-entfernt.yaml')))
  if (weg.length) log(`${weg.length} Weg(e) laut belege-entfernt.yaml entfallen: ${weg.join('; ')}`)
  return weg.length
}
