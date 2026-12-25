/**
 * Zusicherungen zu `check-ohne-jeden-beleg-bestand.ts` und `lib/ohne-jeden-beleg.ts` (DD-24, Titel im Hauptbestand ohne jeden Beleg einer
 * deutschen Synchro): erst die Regel und die Ratsche mit Fixtures (zwei Glieder und mehr je Rolle), dann die Wache als eigener Prozess gegen
 * eine Wegwerf-Wurzel (`AK_ROOT`). Kennungen ab 900000, kein Bestand, keine Uhr.
 * Aufruf: npx tsx pipeline/check-ohne-jeden-beleg-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Title } from '../shared/types.ts'
import { belegNeuGegenBekannt, dubMarke, ohneJedenBeleg, type BelegBestand } from './lib/ohne-jeden-beleg.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Titel ohne jeden Beleg; `extra` setzt, was ihn belegt. */
const titel = (n: number, extra: Record<string, unknown> = {}): Title =>
  ({ id: 900000 + n, slug: `probe-${n}`, titleEn: `Probe ${n}`, streams: [], dubConfidence: 'low', ...extra }) as unknown as Title
const bestand = (titles: Title[], extra: Partial<BelegBestand> = {}): BelegBestand =>
  ({ titles, releases: [], anisearchDubs: {}, anisearchDubIds: {}, synchroVonHand: new Set<number>(), ...extra })
const ids = (b: BelegBestand): string[] => ohneJedenBeleg(b).treffer.map((t) => t.titel.slug)
const stream = (dub?: boolean): unknown => ({ platform: 'prime', url: 'https://example.invalid/x', ...(dub === undefined ? {} : { dub }) })

console.log('Regel: Titel ohne jeden Beleg')
{
  pruefe('Rot A: ein Titel ohne Stream, Termin, Weg, Marke und Handbeleg', ids(bestand([titel(1)])).join() === 'probe-1')
  pruefe('Rot B: auch ein zweiter, beide schlagen an', ids(bestand([titel(1), titel(2)])).join() === 'probe-1,probe-2')
  pruefe('Rot C: ein Stream ohne `dub` (nicht belegt) ist kein Beleg', ids(bestand([titel(3, { streams: [stream()] })])).join() === 'probe-3')
  pruefe('Rot D: ein Stream mit `dub: false` ist kein Beleg', ids(bestand([titel(4, { streams: [stream(false)] })])).join() === 'probe-4')
  pruefe('Rot E: aniSearch führt Deutsch nur als geplant (`p`) über die AniList-Kennung', ids(bestand([titel(5)], { anisearchDubs: { '900005': 'p' } })).join() === 'probe-5')
  pruefe('Rot F: `p` über die aniSearch-Kennung ist ebenso kein Beleg', ids(bestand([titel(6, { anisearchId: 77 })], { anisearchDubIds: { '77': 'p' } })).join() === 'probe-6')
  pruefe('Rot G: Termin eines anderen Titels belegt diesen nicht', ids(bestand([titel(7)], { releases: [{ titleId: 900099 }] })).join() === 'probe-7')
  pruefe('Rot H: Handbeleg einer anderen Kennung belegt diesen nicht', ids(bestand([titel(8)], { synchroVonHand: new Set([900099]) })).join() === 'probe-8')
  const gemischt = ids(bestand([titel(9), titel(10, { streams: [stream(true)] }), titel(11), titel(12, { deErstausgabe: { synchro: true } })]))
  pruefe('nur die ohne Beleg schlagen an, auch bei vier Titeln (9 und 11)', gemischt.join() === 'probe-9,probe-11', gemischt)
  const m = ohneJedenBeleg(bestand([titel(1), titel(2)], { anisearchDubs: { '900002': 'p' } }))
  pruefe('Treffer trägt den Titel und die Marke: probe-1 ohne, probe-2 mit `p`', m.treffer[0].marke === undefined && m.treffer[1].marke === 'p' && m.treffer[1].titel.id === 900002, m)
}

console.log('\nRegel: bleibt still')
{
  pruefe('Grün A: Stream mit `dub: true`', ids(bestand([titel(1, { streams: [stream(false), stream(true)] })])).length === 0)
  pruefe('Grün B: ein einziger Stream mit `dub: true`', ids(bestand([titel(2, { streams: [stream(true)] })])).length === 0)
  pruefe('Grün C: Termin auf der Titel-Kennung', ids(bestand([titel(3)], { releases: [{ titleId: 900003 }] })).length === 0)
  pruefe('Grün D: zwei Termine, einer davon fremd', ids(bestand([titel(4)], { releases: [{ titleId: 900099 }, { titleId: 900004 }] })).length === 0)
  pruefe('Grün E: Erstausgabe', ids(bestand([titel(5, { deErstausgabe: { synchro: true } })])).length === 0)
  pruefe('Grün F: Weg (`watchLinks`)', ids(bestand([titel(6, { watchLinks: [{ platform: 'prime', url: 'https://example.invalid/w' }] })])).length === 0)
  pruefe('Grün G: ein leeres `watchLinks` ist keiner', ids(bestand([titel(7, { watchLinks: [] })])).join() === 'probe-7')
  pruefe('Grün H: Ankündigung', ids(bestand([titel(8, { ankuendigung: { synchro: 'angekuendigt' } })])).length === 0)
  const angekuendigt = { synchroAnkuendigung: { quelle: 'https://example.invalid/liste', stand: '2026-12-15', anbieter: 'Crunchyroll' } }
  const geplant = { '900015': 'p', '900016': 'p', '900017': 'p' }
  const p = ids(bestand([titel(15, angekuendigt), titel(16), titel(17, angekuendigt)], { anisearchDubs: geplant }))
  pruefe('Grün N: Synchro angekündigt ohne Tag, aniSearch „geplant“; der nur geplante Nachbar schlägt an', p.join() === 'probe-16', p)
  pruefe('Grün I: westliche Herkunft', ids(bestand([titel(9, { westlich: true })])).length === 0)
  pruefe('Grün J: Handbeleg (synchro-von-hand)', ids(bestand([titel(10)], { synchroVonHand: new Set([900010]) })).length === 0)
  pruefe('Grün K: aniSearch `d` (vertont) über die AniList-Kennung', ids(bestand([titel(11)], { anisearchDubs: { '900011': 'd' } })).length === 0)
  pruefe('Grün L: aniSearch `c` (abgebrochen) über die aniSearch-Kennung', ids(bestand([titel(12, { anisearchId: 78 })], { anisearchDubIds: { '78': 'c' } })).length === 0)
  pruefe('Grün M: `d` über die aniSearch-Kennung', ids(bestand([titel(13, { anisearchId: 79 })], { anisearchDubIds: { '79': 'd' } })).length === 0)
  const gez = ohneJedenBeleg(bestand([titel(1), titel(2, { westlich: true }), titel(3, { streams: [stream(true)] })]))
  pruefe('geprueft zählt alle Titel (3), Treffer 1', gez.geprueft === 3 && gez.treffer.length === 1, gez)
}

console.log('\nMarke: AniList-Kennung vor aniSearch-Kennung')
{
  const t = titel(1, { anisearchId: 77 })
  pruefe('AniList-Kennung zuerst', dubMarke({ anisearchDubs: { '900001': 'd' }, anisearchDubIds: { '77': 'p' } }, t) === 'd')
  pruefe('sonst die aniSearch-Kennung', dubMarke({ anisearchDubs: {}, anisearchDubIds: { '77': 'c' } }, t) === 'c')
  pruefe('ohne beides keine Marke (auch ohne aniSearch-Kennung am Titel)', dubMarke({ anisearchDubs: { '900001': 'd' }, anisearchDubIds: { '77': 'd' } }, titel(2)) === undefined)
}

console.log('\nRatsche: bekannt und offen')
{
  const t = ohneJedenBeleg(bestand([titel(1), titel(2), titel(3)])).treffer
  const alleNeu = belegNeuGegenBekannt(t, new Set(), {})
  pruefe('Rot A: ohne Bekannt-Liste und ohne offene Liste ist jeder Fund neu (3)', alleNeu.neu.length === 3 && alleNeu.vomDetektiv === 0 && alleNeu.offen === 0, alleNeu)
  const detektiv = belegNeuGegenBekannt(t, new Set(['900001', '900003']), {})
  pruefe('Rot B: Bekannt-Liste des Detektivs nimmt ihre Schlüssel aus, der zweite bleibt neu', detektiv.neu.map((x) => x.titel.slug).join() === 'probe-2' && detektiv.vomDetektiv === 2, detektiv)
  const offen = belegNeuGegenBekannt(t, new Set(['900001']), { '900002': 'Grund' })
  pruefe('Rot C: offene Liste nimmt 900002 aus, 900003 bleibt neu', offen.neu.map((x) => x.titel.slug).join() === 'probe-3' && offen.offen === 1 && offen.vomDetektiv === 1, offen)
  const still = belegNeuGegenBekannt(t, new Set(['900001']), { '900002': 'a', '900003': 'b' })
  pruefe('Grün A: alles bekannt oder offen, keine neuen (1 beim Detektiv, 2 offen)', still.neu.length === 0 && still.vomDetektiv === 1 && still.offen === 2, still)
  const veraltet = belegNeuGegenBekannt(t, new Set(), { '900001': 'a', '900002': 'b', '900003': 'c', '900009': 'erledigt', '900008': 'erledigt' })
  pruefe('Grün B: Einträge ohne Fund (900008, 900009) stehen als veraltet, nicht als neu', veraltet.neu.length === 0 && veraltet.veraltet.join() === '900008,900009', veraltet)
  const beide = belegNeuGegenBekannt(t, new Set(['900001']), { '900001': 'doppelt' })
  pruefe('Grün C: eine Kennung in beiden Listen zählt beim Detektiv, nicht doppelt als offen', beide.vomDetektiv === 1 && beide.offen === 0 && beide.neu.length === 2, beide)
  const leer = belegNeuGegenBekannt([], new Set(['x']), { y: 'z' })
  pruefe('Grün D: ohne Funde ist die offene Liste veraltet (nur sie meldet)', leer.neu.length === 0 && leer.veraltet.join() === 'y' && leer.vomDetektiv === 0, leer)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'ohne-jeden-beleg-'))
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'tools'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  interface Eingabe { titles: Title[]; releases?: unknown[]; dubs?: Record<string, string>; dubIds?: Record<string, string>; hand?: string; detektiv: Record<string, unknown> | null; offen: Record<string, string> | null }
  const lauf = (e: Eingabe): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(e.titles))
    writeFileSync(join(wurzel, 'public', 'data', 'releases.json'), JSON.stringify(e.releases ?? []))
    writeFileSync(join(wurzel, 'data', 'anisearch-dubs.json'), JSON.stringify(e.dubs ?? { '1': 'd' }))
    writeFileSync(join(wurzel, 'data', 'anisearch-dub-ids.json'), JSON.stringify(e.dubIds ?? {}))
    writeFileSync(join(wurzel, 'data', 'synchro-von-hand.yaml'), e.hand ?? '[]\n')
    writeFileSync(join(wurzel, 'data', 'detektiv-bekannt.json'), JSON.stringify(e.detektiv ? { 'DD-24': e.detektiv } : {}))
    const offenPfad = join(wurzel, 'tools', 'ohne-jeden-beleg-offen.json')
    if (e.offen) writeFileSync(offenPfad, JSON.stringify(e.offen))
    else rmSync(offenPfad, { force: true })
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-ohne-jeden-beleg-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const rot = lauf({ titles: [titel(1), titel(2), titel(3, { streams: [stream(true)] }), titel(4)], detektiv: { '900004': { grund: 'x' } }, offen: {} })
  pruefe('Rot: Exit 1, ✖-Zeilen für 900001 und 900002, Zähler 2, Beleg und Bekannter bleiben still', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ ohne-jeden-beleg: Probe 1 (900001)') && rot.ausgabe.includes('✖ ohne-jeden-beleg: Probe 2 (900002)') && !rot.ausgabe.includes('900003') && !rot.ausgabe.includes('900004'), rot.ausgabe)
  pruefe('Rot: keine Titelmarke (der Titel bleibt im Bestand)', !rot.ausgabe.includes('quarantaene') && !rot.ausgabe.includes('QUARANTAENE'), rot.ausgabe)
  const nurGeplant = lauf({ titles: [titel(5), titel(6)], dubs: { '900005': 'p', '1': 'd' }, detektiv: null, offen: {} })
  pruefe('Rot: die Zeile nennt „nur als geplant“ für 900005, nicht für 900006', nurGeplant.status === 1 && nurGeplant.ausgabe.includes('Probe 5 (900005): im Hauptbestand ohne jeden Beleg einer deutschen Synchro (aniSearch führt Deutsch nur als geplant)') && !nurGeplant.ausgabe.includes('Probe 6 (900006): im Hauptbestand ohne jeden Beleg einer deutschen Synchro (aniSearch'), nurGeplant.ausgabe)
  const gruen = lauf({ titles: [titel(1), titel(2), titel(3, { streams: [stream(true)] }), titel(5)], detektiv: { '900001': { grund: 'x' } }, offen: { '900002': 'offen' }, releases: [{ titleId: 900005 }] })
  pruefe('Grün: Exit 0, Zähler 2 von 4 (1 beim Detektiv, 1 offen)', gruen.status === 0 && gruen.ausgabe.includes('2 von 4 Titeln') && gruen.ausgabe.includes('1 beim Detektiv, 1 offen') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const handbeleg = lauf({ titles: [titel(7), titel(8)], hand: '- anilistId: 900007\n  sources: [a, b]\n- anilistId: 900008\n  sources: [a]\n', detektiv: null, offen: {} })
  pruefe('Handbeleg mit zwei Quellen belegt (900007), mit einer nicht (900008 rot)', handbeleg.status === 1 && handbeleg.ausgabe.includes('VERSTÖSSE: 1') && handbeleg.ausgabe.includes('(900008)') && !handbeleg.ausgabe.includes('(900007)'), handbeleg.ausgabe)
  const aniId = lauf({ titles: [titel(9, { anisearchId: 55 }), titel(10, { anisearchId: 56 })], dubs: { '1': 'd' }, dubIds: { '55': 'c' }, detektiv: null, offen: {} })
  pruefe('Marke über die aniSearch-Kennung belegt (900009), ohne Marke rot (900010)', aniId.status === 1 && aniId.ausgabe.includes('(900010)') && !aniId.ausgabe.includes('(900009)'), aniId.ausgabe)
  const veraltet = lauf({ titles: [titel(3, { streams: [stream(true)] })], detektiv: null, offen: { '900003': 'erledigt', '900007': 'weg' } })
  pruefe('Veralteter Eintrag: Warnzeile mit beiden Kennungen, aber Exit 0', veraltet.status === 0 && veraltet.ausgabe.includes('⚠ WARNUNG Ohne jeden Beleg: 2 Einträge') && veraltet.ausgabe.includes('900003, 900007'), veraltet.ausgabe)
  const ohneListen = lauf({ titles: [titel(1)], detektiv: null, offen: null })
  pruefe('Ohne Bekannt-Liste und ohne Datei der offenen Liste ist der Fund rot, ohne Warnung', ohneListen.status === 1 && ohneListen.ausgabe.includes('VERSTÖSSE: 1') && !ohneListen.ausgabe.includes('WARNUNG'), ohneListen.ausgabe)
  const leer = lauf({ titles: [], detektiv: null, offen: null })
  pruefe('Leere Titelliste ist rot, nicht grün', leer.status === 1 && leer.ausgabe.includes('nichts zu prüfen'), leer.ausgabe)
  const blind = lauf({ titles: [titel(1), titel(2)], dubs: {}, dubIds: {}, detektiv: null, offen: null })
  pruefe('Ohne eine einzige aniSearch-Marke ist die Prüfung blind und rot (nicht „2 neue“)', blind.status === 1 && blind.ausgabe.includes('blind') && blind.ausgabe.includes('VERSTÖSSE: 1'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
