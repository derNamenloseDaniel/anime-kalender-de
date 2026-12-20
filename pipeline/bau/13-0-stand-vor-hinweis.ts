import { log } from '../lib/util.ts'
import { sperrKern } from '../lib/sperr-kern.ts'
import type { StreamLink, Title, WatchLink } from '../../shared/types.ts'
import { reihenVon, type Reihen } from './11-2-9-folgenlage.ts'

/** Ein Hinweis auf einen Anbieter, den unser eigener Stand überholt hat: Titel, Weg, Anbieter und der Stand, der ihn überholt. */
export type UeberholterHinweis = { titleId: number; art: 'stream' | 'link'; plattform: string; url: string; stand: string }

/**
 * **Unser Stand schlägt einen Hinweis ohne Sprachangabe, solange kein neuerer Anlass vorliegt** (Daniel, 19.12.2026, Black Clover Staffel 2).
 *
 * Ein Hinweis ist ein Weg, der keine Aussage zur Sprache trägt (kein `dub`, keine `dubRanges`, kein „laut JustWatch“): ein Link aus JustWatch, TMDB
 * oder aniSearch. Er zeigt „Sprache offen“ und besagt nur, dass es den Anbieter gibt. Hat derselbe Anbieter unter **derselben Seite** (`sperrKern`) schon
 * einen eigenen, datierten Stand (`dubBeleg`) zu einer früheren Staffel der Reihe (niedrigere Staffelnummer), und sagt dieser Stand am Ende „kein Deutsch“
 * (`dub: false` oder letzter Bereich `dub: false`: Black Clover bei Netflix Folgen 1-155 ja, 156-170 nein, `hand@2026-08-31`), ist die Frage für die spätere
 * Staffel nicht offen: Es gibt keinen Anlass, dort Deutsch zu vermuten.
 *
 * **Nicht gebaut: Netflix' Staffelliste als Stand** (`data/anbieter-staffeln.json`, „die Liste endet vor der Staffel“). Gemessen am Bestand 19.12.2026: 3 Treffer,
 * 2 davon falsch (T・P Bon Staffel 2, Titipo 2: unsere Folgenzahl zählt die Netflix-Staffeln anders, die Staffel steht bei Netflix). Die Liste trägt nur, wo sie
 * Position für Position aufgeht (`anbieter-zuschnitt.ts`).
 *
 * Ein neuerer Anlass ist ein Weg mit eigener Sprachangabe (`dub`, `dubRanges`, „laut JustWatch“ mit `dubQuelle`): Er ist kein Hinweis und bleibt, mit Quelle
 * und Datum gekennzeichnet; er steht außerdem auf der Prüfliste der Erweiterung (`tools/pruef-bestand.mjs` liest jeden Weg ohne Urteil). Der Hinweis fällt
 * hier nicht stumm: Jeder Fall steht im Baulog mit Titel, Anbieter und Stand.
 */
export function findeUeberholteHinweise(titles: readonly Title[], reihen: Reihen = reihenVon(new Map(titles.map((t) => [t.id, t])))): UeberholterHinweis[] {
  const gefunden: UeberholterHinweis[] = []
  for (const t of titles) {
    if (t.franchiseId === undefined) continue
    const hinweise: { art: 'stream' | 'link'; plattform: string; url: string }[] = [
      ...(t.streams ?? []).filter(istStreamHinweis).map((s) => ({ art: 'stream' as const, plattform: s.platform, url: s.url })),
      ...(t.watchLinks ?? []).filter(istLinkHinweis).map((w) => ({ art: 'link' as const, plattform: w.name, url: w.url })),
    ]
    /* Die Staffelnummer (`staffelDesTitels`) kostet je Titel einen Durchlauf seiner Reihe: erst rechnen, wo ein Hinweis steht und die Reihe mehr als einen Titel hat. */
    if (!hinweise.length || reihen.reihe(t).length < 2 || !reihen.nummer(t)) continue
    for (const h of hinweise) {
      const stand = standZu(t, h.url, reihen)
      if (stand) gefunden.push({ titleId: t.id, ...h, stand: stand.text })
    }
  }
  return gefunden
}

const istStreamHinweis = (s: StreamLink): boolean => s.dub === undefined && !s.dubRanges?.length && !s.dubBeleg && !s.dubQuelle && !s.dubHintOnly
const istLinkHinweis = (w: WatchLink): boolean => w.kind === 'stream' && !w.dubRanges?.length

/** Das Datum eines datierten Stands (`hand@JJJJ-MM-TT`, `katalog@JJJJ-MM-TT`); `meldung`, `tonspur` und ein fehlender Beleg tragen keins. */
export function standDatum(dubBeleg: string | undefined): string | undefined {
  return /^(?:hand|katalog)@(\d{4}-\d\d-\d\d)$/.exec(dubBeleg ?? '')?.[1]
}

/** Der Stand, der den Hinweis an dieser Seite für Titel `t` überholt (Text für das Baulog, Datum des Belegs), oder `undefined`. */
function standZu(t: Title, url: string, reihen: Reihen): { text: string; datum: string | undefined } | undefined {
  const nummer = reihen.nummer(t)!
  const kern = sperrKern(url)
  for (const s of reihen.reihe(t)) {
    const nummerS = reihen.nummer(s)
    if (s.id === t.id || !nummerS || nummerS >= nummer) continue
    const eigen = (s.streams ?? []).find((x) => x.dubBeleg && sperrKern(x.url) === kern && endetOhneDeutsch(x))
    if (eigen) return { text: `Stand ${eigen.dubBeleg} an Titel ${s.id}: am Ende kein Deutsch`, datum: standDatum(eigen.dubBeleg) }
  }
  return undefined
}

/** Sagt der Stand am Ende „kein Deutsch“: `dub: false` oder der Bereich mit der höchsten Folge ist `dub: false`? */
export function endetOhneDeutsch(s: Pick<StreamLink, 'dub' | 'dubRanges'>): boolean {
  if (!s.dubRanges?.length) return s.dub === false
  const letzter = [...s.dubRanges].sort((a, b) => b.to - a.to)[0]!
  return letzter.dub === false
}

/** Der Aufruf im Bau: nimmt die überholten Hinweise von den Titeln und meldet jeden (kein stiller Verwurf). */
export function entferneUeberholteHinweise(titles: Title[]): number {
  const funde = findeUeberholteHinweise(titles)
  const je = new Map<number, UeberholterHinweis[]>()
  for (const f of funde) je.set(f.titleId, [...(je.get(f.titleId) ?? []), f])
  for (const t of titles) {
    const weg = je.get(t.id)
    if (!weg) continue
    /* Nur der Hinweis selbst fällt: ein Weg mit Sprachangabe an derselben Adresse bleibt. */
    t.streams = (t.streams ?? []).filter((s) => !(istStreamHinweis(s) && weg.some((f) => f.art === 'stream' && f.url === s.url)))
    t.watchLinks = (t.watchLinks ?? []).filter((w) => !(istLinkHinweis(w) && weg.some((f) => f.art === 'link' && f.url === w.url)))
  }
  log(`Stand schlägt Hinweis: ${funde.length} Weg(e) ohne Sprachangabe bei ${je.size} Titel(n) nicht gezeigt${funde.length ? ` (${funde.map((f) => `${f.titleId} ${f.plattform}: ${f.stand}`).join('; ')})` : ''}`)
  return funde.length
}
