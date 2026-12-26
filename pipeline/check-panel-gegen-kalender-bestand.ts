/**
 * Bestand zu `check-panel-gegen-kalender.ts` (26.12.2026): **Panel und Kalender sagen dasselbe.** Am gebauten Bestand, mit dem Bauzeitpunkt
 * als Uhr:
 * 1. Keine Pille führt eine Folge als deutsch, die weder ein `dubRanges` noch ein erschienener Termin ohne `sprache` belegt.
 * 2. Wo alle deutschen Wege ihre Folgen nennen, nennt der Kopf nicht mehr Folgen, als belegt sind. Wege ohne Bereiche zählen bei
 *    abgeschlossenen Serien den ganzen Titel (`belegendeStreams`), dort gilt Regel 2 nicht.
 * 3. Ein gemeldeter Prime-Kanal-Termin, den der Kalender „laut …“ nennt, steht im Panel als Weg oder als Terminzeile.
 * Liest `public/data`, deshalb `check:bestand`, nicht `check:logic`.
 */
import { readFileSync } from 'node:fs'
import { expandEvents, istErschienen } from '../shared/logic.ts'
import { fuerBesucher } from '../shared/nur-deutsch.ts'
import { staffelVersatz } from '../shared/staffel-versatz.ts'
import { toIsoDate } from '../shared/time.ts'
import type { Release, Title } from '../shared/types.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { titelMitTerminBereichen } from '../web/src/components/detail/stream-bereiche.ts'
import { termineDesWegs, termineOhneWeg } from '../web/src/components/detail/weg-termine.ts'
import { sichtbareTermine, sichtbareWege } from '../web/src/components/detail/wege-sichtbar.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { melde } from './lib/quarantaene.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(new URL(`../public/data/${datei}`, import.meta.url), 'utf8')) as T
const jetzt = new Date(lies<{ generatedAt: string }>('meta.json').generatedAt)
const heute = toIsoDate(jetzt)
const titel = [...lies<Title[]>('titles.json'), ...lies<Title[]>('cartoons.json')]
const releases = lies<Release[]>('releases.json')
const jeTitel = new Map<number, Release[]>()
for (const r of releases) jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])

type Bereich = { from: number; to: number; dub: boolean }
const folgen = (bereiche: Bereich[] | undefined): number[] =>
  (bereiche ?? []).flatMap((b) => (b.dub ? Array.from({ length: b.to - b.from + 1 }, (_, i) => b.from + i) : []))

let fehler = 0
function verstoss(titleId: number, grund: string): void {
  fehler++
  melde(titleId, 'panel-gegen-kalender-bestand', grund)
  console.error(`FEHLER: ${titleId} ${grund}`)
}

let geprueft = 0
let kanalTermine = 0
for (const roh of titel) {
  const alle = jeTitel.get(roh.id) ?? []
  const gezeigt = fuerBesucher(alle)
  const panel = titelMitTerminBereichen(roh, gezeigt, jetzt)!
  const rohWege = [...(roh.streams ?? []), ...(roh.watchLinks ?? [])]
  const ausBereichen = rohWege.flatMap((w) => folgen(w.dubRanges))
  if (ausBereichen.length) {
    geprueft++
    const ausTerminen = gezeigt
      .filter((r) => !r.sprache)
      .flatMap((r) => expandEvents(r).filter((e) => e.episode && istErschienen(e, jetzt)).map((e) => e.episode! - staffelVersatz(r.schedule, roh.episodes)))
    const belegt = new Set([...ausBereichen, ...ausTerminen])
    const zuViel = [...new Set((panel.streams ?? []).flatMap((s) => folgen(s.dubRanges)))].filter((n) => !belegt.has(n))
    if (zuViel.length) verstoss(roh.id, `Pille führt Folge ${zuViel.slice(0, 5).join(', ')} als deutsch, der Kalender belegt sie nicht`)
    const antwort = berechneAntwort({ title: panel, releases: gezeigt, today: heute, jetzt })
    const genannt = antwort?.art === 'fertig' ? (antwort.gesamt ?? 0) : antwort?.art === 'teilweise' ? (antwort.raus ?? 0) : 0
    const ohneBereiche = rohWege.some((w) => 'platform' in w && w.dub === true && !w.dubRanges?.length)
    if (!ohneBereiche && genannt > belegt.size) verstoss(roh.id, `Kopf nennt ${genannt} Folgen auf Deutsch, belegt sind ${belegt.size}`)
  }
  const gemeldet = gezeigt.filter((r) => r.gemeldet && r.kanal && !r.widerlegt && r.sprache !== 'erwartet' && r.releaseType !== 'disc')
  if (!gemeldet.length) continue
  const wege = sichtbareWege(sortiereNachZugang({ title: panel }), panel, alle)
  const pillen = wege.flatMap((g) => g.plattformen)
  const sichtbar = sichtbareTermine(gezeigt, wege)
  const zeilen = new Set(termineOhneWeg(sichtbar, pillen, heute).map((r) => r.slug))
  for (const r of gemeldet) {
    kanalTermine++
    /* Fehlt der Termin in `sichtbar`, steht sein Kanal schon als Weg da. */
    const alsWeg = !sichtbar.includes(r) || pillen.some((s) => s.platform === r.platform && termineDesWegs(s, [r]).length > 0)
    if (!alsWeg && !zeilen.has(r.slug)) verstoss(roh.id, `gemeldeter Kanal ${r.kanal} (${r.slug}) fehlt im Panel, der Kalender nennt ihn`)
  }
}

/* Untergrenze, sonst ist ein Wächter ohne Fälle grün: 1.278 Titel mit Bereichen am 26.12.2026. */
if (geprueft < 500) {
  fehler++
  console.error(`FEHLER: nur ${geprueft} Titel mit Folgenbereichen geprüft — der Wächter misst nichts`)
}

console.log(`check-panel-gegen-kalender-bestand: ${fehler ? `${fehler} Fehler` : 'ok'} (${geprueft} Titel mit Bereichen, ${kanalTermine} gemeldete Kanal-Termine)`)
console.log(`VERSTÖSSE: ${fehler}`)
process.exit(fehler ? 1 : 0)
