import { log } from '../lib/util.ts'
import { sperrKern } from '../lib/sperr-kern.ts'
import type { StreamLink, Title, WatchLink } from '../../shared/types.ts'
import { reihenVon, type Reihen } from './11-2-9-folgenlage.ts'
import { istBeleg } from './beleg-art.ts'

/** Ein Hinweis auf einen Anbieter, den unser eigener Stand überholt hat: Titel, Weg, Anbieter und der Stand, der ihn überholt. */
export type UeberholterHinweis = { titleId: number; art: 'stream' | 'link'; plattform: string; url: string; stand: string; dubStand?: string }

/** Ein „Deutsch laut JustWatch“-Hinweis, der jünger ist als der Stand an derselben Seite: er bleibt (nur Hinweis, nie ✓) und steht im Baulog. */
export type NeuerHinweis = { titleId: number; plattform: string; url: string; dubStand: string; stand: string }

/** Beide Ergebnisse eines Durchlaufs: was der Stand überholt, und was neuer ist als er. */
export type HinweisFunde = { ueberholt: UeberholterHinweis[]; neuer: NeuerHinweis[] }

/**
 * **Unser Stand schlägt einen Hinweis ohne Sprachangabe, solange kein neuerer Anlass vorliegt** (Daniel, 19.12.2026, Black Clover Staffel 2).
 *
 * Ein Hinweis ist ein Weg, der keine Aussage zur Sprache trägt (kein `dub`, keine `dubRanges`, kein „laut JustWatch“): ein Link aus JustWatch, TMDB
 * oder aniSearch. Er zeigt „Sprache offen“ und besagt nur, dass es den Anbieter gibt. Hat derselbe Anbieter unter **derselben Seite** (`sperrKern`) schon
 * einen eigenen Stand mit Beleg (`istBeleg`; die Kennzeichen „an dieser Seite nicht geprüft“ zählen nicht) zu einer früheren Staffel der Reihe (niedrigere Staffelnummer), und sagt dieser Stand am Ende „kein Deutsch“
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
 *
 * **Deutsch laut JustWatch gegen einen datierten Stand** (20.12.2026, N-828): Auch ein Weg „Deutsch laut JustWatch“ (`dubQuelle: 'justwatch'`, ohne `dub`) ist nur ein
 * Hinweis, nie ein Beleg. Ist sein Befund nicht jünger als der Stand (`dubStand <= Datum`, gleicher Tag: der Stand gilt), fällt er wie ein Hinweis ohne Sprache; ist er jünger,
 * bleibt er und steht im Baulog als „neuerer Hinweis“. `dubStand` ist das Abrufdatum des Befunds, nicht der Tag, an dem JustWatch Deutsch erstmals nannte: Es führt nie zum Zeigen,
 * nur zur Prüfliste. Ein Stand ohne Datum (`meldung`, `tonspur`) vergleicht nichts.
 */
export function findeUeberholteHinweise(titles: readonly Title[], reihen: Reihen = reihenVon(new Map(titles.map((t) => [t.id, t])))): UeberholterHinweis[] {
  return pruefeHinweise(titles, reihen).ueberholt
}

type Kandidat = { art: 'stream' | 'link'; plattform: string; url: string; dubStand?: string }

/** Ein Durchlauf: je Hinweis der Stand der früheren Staffel; Hinweise ohne Sprache und ältere JustWatch-Hinweise fallen, jüngere JustWatch-Hinweise sind „neuer“. */
export function pruefeHinweise(titles: readonly Title[], reihen: Reihen = reihenVon(new Map(titles.map((t) => [t.id, t])))): HinweisFunde {
  const funde: HinweisFunde = { ueberholt: [], neuer: [] }
  for (const t of titles) {
    if (t.franchiseId === undefined) continue
    const hinweise: Kandidat[] = [
      ...(t.streams ?? []).filter((s) => istStreamHinweis(s) || istJwHinweis(s)).map((s) => ({ art: 'stream' as const, plattform: s.platform, url: s.url, dubStand: istJwHinweis(s) ? s.dubStand : undefined })),
      ...(t.watchLinks ?? []).filter(istLinkHinweis).map((w) => ({ art: 'link' as const, plattform: w.name, url: w.url })),
    ]
    /* Die Staffelnummer (`staffelDesTitels`) kostet je Titel einen Durchlauf seiner Reihe: erst rechnen, wo ein Hinweis steht und die Reihe mehr als einen Titel hat. */
    if (!hinweise.length || reihen.reihe(t).length < 2 || !reihen.nummer(t)) continue
    for (const h of hinweise) {
      const stand = standZu(t, h.url, reihen)
      if (stand) sortiere(funde, t.id, h, stand)
    }
  }
  return funde
}

/** Ordnet einen Hinweis mit Stand ein: ohne `dubStand` überholt; mit `dubStand` nur gegen einen datierten Stand, nicht jünger = überholt, jünger = neuer. */
function sortiere(funde: HinweisFunde, titleId: number, h: Kandidat, stand: { text: string; datum: string | undefined }): void {
  const { dubStand, ...rest } = h
  if (dubStand === undefined) return void funde.ueberholt.push({ titleId, ...rest, stand: stand.text })
  if (stand.datum === undefined) return
  if (dubStand <= stand.datum) funde.ueberholt.push({ titleId, ...rest, stand: stand.text, dubStand })
  else funde.neuer.push({ titleId, plattform: h.plattform, url: h.url, dubStand, stand: stand.text })
}

const istStreamHinweis = (s: StreamLink): boolean => s.dub === undefined && !s.dubRanges?.length && !s.dubBeleg && !s.dubQuelle && !s.dubHintOnly
/** „Deutsch laut JustWatch“ mit Datum, ohne eigene Sprachangabe: ein Hinweis, kein Beleg; ohne Datum (Fehler, `jwKennzeichnungFehler` meldet ihn) kein Fall. */
export const istJwHinweis = (s: StreamLink): boolean => s.dub === undefined && s.dubQuelle === 'justwatch' && /^\d{4}-\d\d-\d\d$/.test(s.dubStand ?? '')
const istLinkHinweis = (w: WatchLink): boolean => w.kind === 'stream' && !w.dubRanges?.length

/** Das Datum eines datierten Stands (`hand@JJJJ-MM-TT`, `katalog@JJJJ-MM-TT`); `meldung`, `tonspur` und ein fehlender Beleg tragen keins. */
export function standDatum(dubBeleg: string | undefined): string | undefined {
  return /^(?:hand|katalog)@(\d{4}-\d\d-\d\d)$/.exec(dubBeleg ?? '')?.[1]
}

/** Der Stand, der den Hinweis an dieser Seite für Titel `t` überholt (Text für das Baulog, Datum des Belegs), oder `undefined`. */
function standZu(t: Title, url: string, reihen: Reihen): { text: string; datum: string | undefined } | undefined {
  const nummer = reihen.nummer(t)!
  const kern = sperrKern(url)
  let bester: { text: string; datum: string | undefined } | undefined
  for (const s of reihen.reihe(t)) {
    const nummerS = reihen.nummer(s)
    if (s.id === t.id || !nummerS || nummerS >= nummer) continue
    const eigen = (s.streams ?? []).find((x) => istBeleg(x.dubBeleg) && sperrKern(x.url) === kern && endetOhneDeutsch(x))
    if (!eigen) continue
    const datum = standDatum(eigen.dubBeleg)
    /* Mehrere Stände an der Seite: der jüngste datierte gilt, denn ein Hinweis, der älter ist als irgendein Stand, ist von ihm überholt. */
    if (!bester || (datum !== undefined && (bester.datum === undefined || datum > bester.datum))) bester = { text: `Stand ${eigen.dubBeleg} an Titel ${s.id}: am Ende kein Deutsch`, datum }
  }
  return bester
}

/** Sagt der Stand am Ende „kein Deutsch“: `dub: false` oder der Bereich mit der höchsten Folge ist `dub: false`? */
export function endetOhneDeutsch(s: Pick<StreamLink, 'dub' | 'dubRanges'>): boolean {
  if (!s.dubRanges?.length) return s.dub === false
  const letzter = [...s.dubRanges].sort((a, b) => b.to - a.to)[0]!
  return letzter.dub === false
}

/** Der Aufruf im Bau: nimmt die überholten Hinweise von den Titeln und meldet jeden (kein stiller Verwurf). */
export function entferneUeberholteHinweise(titles: Title[]): number {
  const { ueberholt: funde, neuer } = pruefeHinweise(titles)
  const je = new Map<number, UeberholterHinweis[]>()
  for (const f of funde) je.set(f.titleId, [...(je.get(f.titleId) ?? []), f])
  for (const t of titles) {
    const weg = je.get(t.id)
    if (!weg) continue
    /* Nur der Hinweis selbst fällt: ein Weg mit Sprachangabe an derselben Adresse bleibt, ein jüngerer JustWatch-Hinweis auch (gleiches Datum = derselbe Hinweis). */
    t.streams = (t.streams ?? []).filter((s) => !(weg.some((f) => f.art === 'stream' && f.url === s.url && (istJwHinweis(s) ? f.dubStand === s.dubStand : istStreamHinweis(s)))))
    t.watchLinks = (t.watchLinks ?? []).filter((w) => !(istLinkHinweis(w) && weg.some((f) => f.art === 'link' && f.url === w.url)))
  }
  log(`Stand schlägt Hinweis: ${funde.length} Weg(e) ohne eigene Sprachangabe bei ${je.size} Titel(n) nicht gezeigt${funde.length ? ` (${funde.map((f) => `${f.titleId} ${f.plattform}: ${f.stand}`).join('; ')})` : ''}`)
  log(`Neuerer Hinweis als der Stand: ${neuer.length} Weg(e) bleiben, nur Prüfliste${neuer.length ? ` (${neuer.map((f) => `${f.titleId} ${f.plattform}: JustWatch ${f.dubStand} jünger als ${f.stand}`).join('; ')})` : ''}`)
  return funde.length
}
