/**
 * Einmaliger Nachtrag für den Bühnen-Fall `fernsehtag-jojo` (Mockup `ankuendigung-katalogtitel`, 06.12.2026): Steel Ball Run 4th–6th Stage
 * (AniList 220622, ak 26491) steht nur im Katalog, und die Zeile aus `data/ankuendigungen.yaml` sowie die Meldung dazu sind im Bestand
 * (`public/data/`) erst nach dem nächsten Bau da. Der Nachtrag rechnet beides mit den echten Bausteinen (`ankuendigungenLaden`, `baueNews`)
 * und schreibt nur diesen Titel, seinen Namenseintrag und seine Meldung in den Fall; alles andere in `faelle.json` bleibt byteweise gleich.
 *
 * Aufruf: npx tsx tools/buehne-fall-nachtragen-jojo.ts [<faelle.json>]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeAkVon, uebersetzeDatei } from '../pipeline/lib/ausgabe-kennung.ts'
import { namensIndex } from '../pipeline/bau/ohne-synchro-namen.ts'
import { ankuendigungenLaden } from '../pipeline/lib/ankuendigungen.ts'
import { baueNews } from '../pipeline/lib/news.ts'
import { ladeNeinBelege, mitErwartet, vorstaffelIndex } from '../pipeline/lib/ankuendigung-erwartet.ts'
import { erwartetReleases } from '../pipeline/bau/13-8-erwartet-termine.ts'
import { expandEvents } from '../shared/logic.ts'
import { festeUhr } from './feste-uhr.ts'

festeUhr('2026-12-06T10:00:00Z') // Sonntag 06.12.2026, wie der Bühnen-Fall des Mockups

const WURZEL = resolve(import.meta.dirname, '..')
const ZIEL = process.argv[2] ?? resolve(WURZEL, 'web/buehne/faelle.json')
const ID = 220622
const REIHE = 14719
const lies = (name: string) => JSON.parse(readFileSync(resolve(WURZEL, 'public/data', name), 'utf8')) as Record<string, unknown>[]
const platzhalter = (id: number) => `https://platzhalter.invalid/cover/${Math.abs(id) % 6}.svg`
const ohneBild = (t: Record<string, unknown>) => ({ ...t, ...(t.coverImage ? { coverImage: platzhalter(t.id as number) } : {}) })

const { akVon } = ladeAkVon(resolve(WURZEL, 'data/kennungen.json'))
const ankuendigung = ankuendigungenLaden(WURZEL).get(ID)
if (!ankuendigung) throw new Error(`Keine Zeile für ${ID} in data/ankuendigungen.yaml`)

const katalog = lies('ohne-synchro.json').filter((t) => (t.franchiseId ?? t.id) === REIHE)
const eigener = katalog.find((t) => t.id === ID)
if (!eigener) throw new Error(`${ID} fehlt in public/data/ohne-synchro.json`)
const bestand = lies('titles.json').filter((t) => (t.franchiseId ?? t.id) === REIHE)
// Die Zeile samt Erwartung, wie der Bau sie an den Katalogtitel hängt (`mitAnkuendigung`, `mitErwartet`).
const vorstaffeln = vorstaffelIndex(bestand as never)
const nein = ladeNeinBelege()
const katalogMit = katalog.map((t) => (t.id === ID ? mitErwartet({ ...t, ankuendigung } as never, vorstaffeln, nein) : t)) as Record<string, unknown>[]
const mitZeile = katalogMit.find((t) => t.id === ID) as unknown as { ankuendigung: unknown }

// Die Meldung, wie der Bau sie macht: Katalogtitel mit Zeile als `omuTitel`, die Bestandstitel der Reihe daneben.
const eintraege = baueNews(bestand as never, [], [], [], { zuerst: {} }, [], [{ ...eigener, ankuendigung: mitZeile.ankuendigung, streams: [] }] as never)
const meine = eintraege.filter((e) => e.meldungen.some((m) => m.omu === 'synchro-erwartet'))
if (meine.length !== 1) throw new Error(`Erwartet einen Eintrag mit der Meldung, gefunden ${meine.length}`)

const datei = JSON.parse(readFileSync(ZIEL, 'utf8'))
const fall = datei.faelle['fernsehtag-jojo']
const ak = akVon
const neueTitel = uebersetzeDatei('ohne-synchro.json', katalogMit.map(ohneBild) as never, ak) as { id: number }[]
fall['ohne-synchro.json'] = neueTitel
fall['ohne-synchro-namen.json'] = uebersetzeDatei('ohne-synchro-namen.json', namensIndex(katalogMit.map(ohneBild) as never) as never, ak)
const news = uebersetzeDatei('news.json', meine.map((e) => ({ ...e, cover: e.cover ? platzhalter(ID) : e.cover })) as never, ak) as unknown[]
fall['news.json'] = [...fall['news.json'].filter((n: { titelId: number; am: string }) => !(n.titelId === akVon(meine[0]!.titelId) && n.am === meine[0]!.am)), ...news]
// Der Termin „erwartet“ samt Kalendereintrag, wie `13-8-erwartet-termine.ts` ihn anlegt.
const termine = erwartetReleases(katalogMit as never, [], '2026-12-06')
const ereignisse = termine.flatMap(expandEvents)
const ohneAlte = (liste: { titleId: number; releaseSlug?: string; slug?: string }[]) => liste.filter((x) => (x.releaseSlug ?? x.slug) !== `erwartet-${ID}-netflix`)
fall['releases.json'] = [...ohneAlte(fall['releases.json']), ...(uebersetzeDatei('releases.json', termine as never, ak) as unknown[])]
fall['events.json'] = [...ohneAlte(fall['events.json']), ...(uebersetzeDatei('events.json', ereignisse as never, ak) as unknown[])]
writeFileSync(ZIEL, `${JSON.stringify(datei)}\n`)
console.log(`Fall fernsehtag-jojo: ${neueTitel.length} Katalogtitel (ak ${akVon(ID)} mit Zeile), ${termine.length} Termin, ${ereignisse.length} Ereignisse, Meldung: ${JSON.stringify(meine[0]!.meldungen.map((m) => [m.art, m.omu, m.datum]))}`)
