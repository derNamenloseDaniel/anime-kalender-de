/**
 * Zusicherungen zu `check-doppelte-werke-bestand.ts` und `lib/doppelte-werke.ts` (DD-07, dasselbe Werk zweimal): erst die Regel und das Urteil mit Fixtures
 * (zwei Glieder und mehr je Rolle), dann die Wache als eigener Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`). Kennungen ab 900000, kein Bestand, keine Uhr.
 * Aufruf: npx tsx pipeline/check-doppelte-werke-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Title } from '../shared/types.ts'
import { doppelNeuGegenBekannt, doppelteWerke } from './lib/doppelte-werke.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (n: number, extra: Record<string, unknown> = {}): Title => ({ id: 900000 + n, slug: `probe-${n}`, titleDe: `Probe ${n}`, format: 'TV', jpYear: 2004, episodes: 13, streams: [], ...extra }) as unknown as Title
const schluessel = (t: Title[], o: Title[] = []): string[] => doppelteWerke(t, o).treffer.map((x) => x.schluessel)

console.log('Regel: Doppel nach Kennung und Name')
{
  pruefe('Rot A: aniSearch gleich, zwei Reihen', schluessel([titel(1, { anisearchId: 900001, franchiseId: 1 }), titel(2, { anisearchId: 900001, franchiseId: 2 })]).join() === 'aniSearch:900001|13|2004')
  pruefe('Rot B: aniSearch gleich, beide ohne Reihe (jeder Titel eine eigene)', schluessel([titel(3, { anisearchId: 900002 }), titel(4, { anisearchId: 900002 })]).join() === 'aniSearch:900002|13|2004')
  pruefe('Rot C: MAL gleich mit gleichem Format, Folgenzahl und Jahr', schluessel([titel(5, { malId: 900003, franchiseId: 5 }), titel(6, { malId: 900003, franchiseId: 6 })]).join() === 'MAL:900003|TV|13|2004')
  pruefe('Rot D: Name und Jahr gleich (Groß-/Kleinschreibung zählt nicht), Format gleich, zwei Reihen',
    schluessel([titel(7, { titleRomaji: 'Probe Sieben', franchiseId: 7 }), titel(8, { titleRomaji: 'PROBE SIEBEN', franchiseId: 8 })]).join() === 'Name+Jahr:probe sieben|2004|TV')
  const einzel = schluessel([titel(9, { episodes: 1, format: 'MOVIE', anisearchId: 900004, titleRomaji: 'Probe Neun' }), titel(10, { episodes: 1, format: 'MOVIE', anisearchId: 900004, titleRomaji: 'probe neun' })])
  pruefe('Rot E: Einzelwerke (eine Folge) zählen über den Namen: gleiche aniSearch und gleicher Name = aniSearch- und Name-Fund', einzel.join() === 'aniSearch:900004|probe neun|2004,Name+Jahr:probe neun|2004|MOVIE', einzel)
  const drei = doppelteWerke([titel(11, { anisearchId: 900005, franchiseId: 11 }), titel(12, { anisearchId: 900005, franchiseId: 12 }), titel(13, { anisearchId: 900005, franchiseId: 13 })], [])
  pruefe('Ein Fund je Gruppe (drei Reihen: einer), Text nennt alle drei mit Kennung, Marke trifft die höchste Kennung',
    drei.treffer.length === 1 && drei.treffer[0].marke === 900013 && ['[900011]', '[900012]', '[900013]'].every((k) => drei.treffer[0].text.includes(k)) && drei.treffer[0].text.startsWith('aniSearch 900005|13|2004: Probe 11 (2004, 13 Fg.)'), drei.treffer)
  const zwei = doppelteWerke([titel(14, { malId: 900006, franchiseId: 14 }), titel(15, { malId: 900006, franchiseId: 15 })], [])
  pruefe('Marke bei zwei Titeln: die höhere Kennung (900015)', zwei.treffer[0].marke === 900015, zwei.treffer)
}

console.log('\nRegel: bleibt still')
{
  pruefe('Grün A: zwei Staffeln derselben Reihe teilen aniSearch und MAL', schluessel([titel(1, { anisearchId: 900001, malId: 900011, franchiseId: 1 }), titel(2, { anisearchId: 900001, malId: 900011, franchiseId: 1 })]).length === 0)
  pruefe('Grün B: Staffelpaar zweier Reihen, je mit eigener Kennung', schluessel([titel(3, { anisearchId: 900002, franchiseId: 3 }), titel(4, { anisearchId: 900002, franchiseId: 3 }), titel(5, { anisearchId: 900003, franchiseId: 5 }), titel(6, { anisearchId: 900003, franchiseId: 5 })]).length === 0)
  pruefe('Grün C: MAL gleich, aber andere Folgenzahl (Specials)', schluessel([titel(7, { malId: 900004, franchiseId: 7 }), titel(8, { malId: 900004, franchiseId: 8, episodes: 2 })]).length === 0)
  pruefe('Grün D: MAL gleich, aber anderes Format', schluessel([titel(9, { malId: 900005, franchiseId: 9 }), titel(10, { malId: 900005, franchiseId: 10, format: 'OVA' })]).length === 0)
  pruefe('Grün E: MAL gleich, aber anderes Jahr', schluessel([titel(11, { malId: 900006, franchiseId: 11 }), titel(12, { malId: 900006, franchiseId: 12, jpYear: 2005 })]).length === 0)
  pruefe('Grün F: Name gleich, aber anderes Jahr oder anderes Format', schluessel([titel(13, { titleRomaji: 'Gleich', franchiseId: 13 }), titel(14, { titleRomaji: 'Gleich', franchiseId: 14, jpYear: 2005 }), titel(15, { titleRomaji: 'Gleich', franchiseId: 15, format: 'OVA' })]).length === 0)
  pruefe('Grün G: Name gleich, aber ohne Jahr: kein Name+Jahr-Schlüssel', schluessel([titel(16, { titleRomaji: 'Ohne Jahr', jpYear: undefined, franchiseId: 16 }), titel(17, { titleRomaji: 'Ohne Jahr', jpYear: undefined, franchiseId: 17 })]).length === 0)
  pruefe('Grün H: Einzelwerke mit gleicher aniSearch, aber anderem Namen (Filmreihe unter einer Kennung)',
    schluessel([titel(18, { episodes: 1, format: 'MOVIE', anisearchId: 900007, titleRomaji: 'Film Eins' }), titel(19, { episodes: 1, format: 'MOVIE', anisearchId: 900007, titleRomaji: 'Film Zwei' })]).length === 0)
  pruefe('Grün I: ohne Kennung und ohne Namen kein Schlüssel', schluessel([titel(20), titel(21)]).length === 0)
}

console.log('\nRegel: Bestand und Toggle')
{
  const e = doppelteWerke([titel(1)], [titel(1)])
  pruefe('Rot A: dieselbe Kennung im Bestand und hinter dem Toggle; Marke der Titel hinter dem Toggle', e.treffer.map((x) => x.schluessel).join() === 'beides:900001' && e.treffer[0].marke === 900001 && e.treffer[0].text === 'Probe 1 (2004, 13 Fg.) steht im Bestand und hinter dem Toggle', e.treffer)
  const m = doppelteWerke([titel(2, { malId: 900002 })], [titel(3, { malId: 900002 })])
  pruefe('Rot B: andere Kennung, gleiche MAL, Folgen und Jahr; Marke der Titel hinter dem Toggle (900003), Text nennt beide', m.treffer.map((x) => x.schluessel).join() === 'MAL-beides:900002' && m.treffer[0].marke === 900003 && m.treffer[0].text.includes('[900003] hinter dem Toggle') && m.treffer[0].text.includes('[900002] im Bestand'), m.treffer)
  const zwei = doppelteWerke([titel(4, { malId: 900004 }), titel(5)], [titel(5), titel(6, { malId: 900004 })])
  pruefe('Rot C: beides und MAL-beides nebeneinander (zwei Funde)', zwei.treffer.map((x) => x.schluessel).join() === 'beides:900005,MAL-beides:900004', zwei.treffer)
  pruefe('Grün A: MAL gleich, aber andere Folgenzahl hinter dem Toggle', schluessel([titel(7, { malId: 900007 })], [titel(8, { malId: 900007, episodes: 24 })]).length === 0)
  pruefe('Grün B: MAL gleich, aber anderes Jahr hinter dem Toggle', schluessel([titel(9, { malId: 900009 })], [titel(10, { malId: 900009, jpYear: 2005 })]).length === 0)
  pruefe('Grün C: hinter dem Toggle ohne MAL und mit eigener Kennung', schluessel([titel(11, { malId: 900011 })], [titel(12), titel(13, { malId: 900013 })]).length === 0)
  const z = doppelteWerke([titel(1), titel(2), titel(3)], [titel(4), titel(5)])
  pruefe('geprueft zählt Bestand plus Toggle (3 + 2 = 5)', z.geprueft === 5 && z.treffer.length === 0, z)
}

console.log('\nUrteil: bekannt beim Detektiv')
{
  const t = doppelteWerke([titel(1, { anisearchId: 900001, franchiseId: 1 }), titel(2, { anisearchId: 900001, franchiseId: 2 }), titel(3, { malId: 900003, franchiseId: 3 }), titel(4, { malId: 900003, franchiseId: 4 })], [titel(5)]).treffer
  pruefe('Fixture hat zwei Funde (aniSearch, MAL); Kennung 5 steht nur hinter dem Toggle und ist keiner', t.length === 2, t.map((x) => x.schluessel))
  const alle = doppelNeuGegenBekannt(t, new Set())
  pruefe('Rot A: ohne Bekannt-Liste ist jeder Fund neu (2)', alle.neu.length === 2 && alle.vomDetektiv === 0, alle)
  const teil = doppelNeuGegenBekannt(t, new Set(['aniSearch:900001|13|2004']))
  pruefe('Rot B: Bekannt-Liste nimmt den aniSearch-Fund aus, der MAL-Fund bleibt neu', teil.neu.map((x) => x.schluessel).join() === 'MAL:900003|TV|13|2004' && teil.vomDetektiv === 1, teil)
  const still = doppelNeuGegenBekannt(t, new Set(['aniSearch:900001|13|2004', 'MAL:900003|TV|13|2004', 'beides:1']))
  pruefe('Grün A: alles bekannt, ein fremder Schlüssel stört nicht', still.neu.length === 0 && still.vomDetektiv === 2, still)
  const leer = doppelNeuGegenBekannt([], new Set(['x']))
  pruefe('Grün B: ohne Funde nichts neu', leer.neu.length === 0 && leer.vomDetektiv === 0, leer)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'doppelte-werke-'))
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  const lauf = (titles: unknown[], ohne: unknown[], detektiv: Record<string, unknown> | null): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(titles))
    writeFileSync(join(wurzel, 'public', 'data', 'ohne-synchro.json'), JSON.stringify(ohne))
    writeFileSync(join(wurzel, 'data', 'detektiv-bekannt.json'), JSON.stringify(detektiv ? { 'DD-07': detektiv } : {}))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-doppelte-werke-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const basis = [
    titel(1, { anisearchId: 900001, franchiseId: 1 }), titel(2, { anisearchId: 900001, franchiseId: 2 }), // Doppel, neu
    titel(3, { malId: 900003, franchiseId: 3 }), titel(4, { malId: 900003, franchiseId: 4 }), // Doppel, bekannt
    titel(5, { anisearchId: 900005, franchiseId: 5 }), titel(6, { anisearchId: 900005, franchiseId: 5 }), // Staffelpaar: still
  ]
  const rot = lauf(basis, [titel(7)], { 'MAL:900003|TV|13|2004': { grund: 'x' } })
  pruefe('Rot: Exit 1, ✖-Zeile für aniSearch 900001, Zähler 1; Bekannter (MAL 900003) und Staffelpaar bleiben still',
    rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 1') && rot.ausgabe.includes('✖ doppelte-werke: aniSearch 900001|13|2004') && !rot.ausgabe.includes('MAL 900003') && !rot.ausgabe.includes('900005'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: eine Marke, auf dem jüngeren Titel (900002), keine für die Nachbarn', marken.length === 1 && marken[0].titleId === 900002 && marken[0].pruefung === 'doppelte-werke', marken)
  const beides = lauf([titel(1, { malId: 900001 })], [titel(1, { malId: 900001 }), titel(2, { malId: 900099 })], null)
  pruefe('Rot: ein Titel zugleich im Bestand und hinter dem Toggle (beides:900001) ist ohne Bekannt-Liste rot', beides.status === 1 && beides.ausgabe.includes('VERSTÖSSE: 1') && beides.ausgabe.includes('steht im Bestand und hinter dem Toggle'), beides.ausgabe)
  const gruen = lauf([titel(1, { malId: 900001, franchiseId: 1 }), titel(2, { malId: 900001, franchiseId: 2 }), titel(3, { malId: 900003 })], [titel(4)], { 'MAL:900001|TV|13|2004': { grund: 'x' } })
  pruefe('Grün: Exit 0, keine Marke, 1 Fund bei 4 Einheiten (1 beim Detektiv)', gruen.status === 0 && liesMarken(gruen.ausgabe).length === 0 && gruen.ausgabe.includes('1 Funde bei 4 Einheiten') && gruen.ausgabe.includes('1 beim Detektiv') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const ohneListe = lauf(basis, [], null)
  pruefe('Ohne Bekannt-Liste sind beide Funde rot (2)', ohneListe.status === 1 && ohneListe.ausgabe.includes('VERSTÖSSE: 2'), ohneListe.ausgabe)
  const leer = lauf([], [titel(1)], null)
  pruefe('Leere Titelliste ist rot, nicht grün', leer.status === 1 && leer.ausgabe.includes('nichts zu prüfen'), leer.ausgabe)
  const blind = lauf([titel(1), titel(2)], [], null)
  pruefe('Kein Titel mit Kennung oder Namen und Jahr: die Prüfung ist blind und rot', blind.status === 1 && blind.ausgabe.includes('blind'), blind.ausgabe)
  const nurName = lauf([titel(1, { titleRomaji: 'Nur Name' }), titel(2)], [], null)
  pruefe('Ein Titel mit Namen und Jahr genügt: nicht blind, grün', nurName.status === 0 && nurName.ausgabe.includes('VERSTÖSSE: 0'), nurName.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
