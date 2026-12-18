/**
 * Zusicherungen zu `check-disc-ohne-produktseite-bestand.ts` und `lib/disc-ohne-produktseite.ts` (DD-16, Disc ohne Produktseite als
 * Kaufweg): erst die Regel und die Ratsche mit Fixtures (zwei Glieder und mehr je Rolle), dann die Wache als eigener Prozess gegen eine
 * Wegwerf-Wurzel (`AK_ROOT`). Kennungen ab 900000, kein Bestand, keine Uhr.
 * Aufruf: npx tsx pipeline/check-disc-ohne-produktseite-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Release } from '../shared/types.ts'
import { discNeuGegenBekannt, discOhneProduktseite } from './lib/disc-ohne-produktseite.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const SUCHE = (n: number): string => `https://www.amazon.de/s?k=Probe%20${n}%20Anime%20Blu-ray`
const EAN = 'https://www.amazon.de/s?k=4052912345678'
const PRODUKT = 'https://www.amazon.de/dp/B0PROBE001'
const disc = (n: number, buyUrl?: string, extra: Record<string, unknown> = {}): Release =>
  ({ slug: `probe-${n}`, titleId: 900000 + n, name: `Probe ${n}`, platform: 'amazon', releaseType: 'disc', schedule: { firstEpisodeDate: '2027-02-01' }, sources: ['a'], ...(buyUrl ? { buyUrl } : {}), ...extra }) as unknown as Release
const slugs = (r: Release[]): string[] => discOhneProduktseite(r).treffer.map((x) => x.slug)

console.log('Regel: Disc ohne Produktseite')
{
  pruefe('Rot A: Disc ohne Kaufweg', slugs([disc(1)]).join() === 'probe-1')
  pruefe('Rot B: Disc mit Amazon-Namenssuche', slugs([disc(2, SUCHE(2))]).join() === 'probe-2')
  pruefe('Rot C: Suche auf einer anderen Amazon-Adresse (amazon.com) zählt auch', slugs([disc(3, 'https://www.amazon.com/s?k=Probe')]).join() === 'probe-3')
  pruefe('Rot D: Suche mit zu kurzer Zahl (7 Ziffern) ist keine EAN', slugs([disc(4, 'https://www.amazon.de/s?k=1234567')]).join() === 'probe-4')
  const gemischt = slugs([disc(5), disc(6, PRODUKT), disc(7, SUCHE(7)), disc(8, EAN)])
  pruefe('nur die ohne Produktseite schlagen an, auch bei vier Discs (5 und 7)', gemischt.join() === 'probe-5,probe-7', gemischt)
  const m = discOhneProduktseite([disc(1), disc(2, SUCHE(2))]).treffer
  pruefe('Treffer nennt Slug, Name und Art; die Suche trägt ihre Adresse, der fehlende Kaufweg keine', m[0].art === 'ohne-kaufweg' && m[0].name === 'Probe 1' && m[0].buyUrl === undefined && m[1].art === 'suche' && m[1].buyUrl === SUCHE(2), m)
}

console.log('\nRegel: bleibt still')
{
  pruefe('Grün A: Amazon-Produktseite (dp)', slugs([disc(1, PRODUKT)]).length === 0)
  pruefe('Grün B: Produktseite im Pfad gp/product', slugs([disc(2, 'https://www.amazon.de/gp/product/B0PROBE002')]).length === 0)
  pruefe('Grün C: EAN-Suche zeigt genau ein Produkt', slugs([disc(3, EAN)]).length === 0)
  pruefe('Grün D: Händler außerhalb von Amazon (Adresse mit Suchbegriff) ist nicht die Regel', slugs([disc(4, 'https://www.polyband.de/s?k=Probe')]).length === 0)
  pruefe('Grün E: eine Wochenreihe ohne Kaufweg ist keine Disc', slugs([disc(5, undefined, { releaseType: 'weekly' }), disc(6, SUCHE(6), { releaseType: 'weekly' })]).length === 0)
  const gez = discOhneProduktseite([disc(1), disc(2, PRODUKT), disc(3, undefined, { releaseType: 'weekly' }), disc(4, EAN)])
  pruefe('geprueft zählt nur Discs (3 von 4), Treffer 1', gez.geprueft === 3 && gez.treffer.length === 1, gez)
}

console.log('\nRatsche: bekannt und offen')
{
  const t = discOhneProduktseite([disc(1), disc(2, SUCHE(2)), disc(3, SUCHE(3))]).treffer
  const alleNeu = discNeuGegenBekannt(t, new Set(), {})
  pruefe('Rot A: ohne Bekannt-Liste und ohne offene Liste ist jeder Fund neu (3)', alleNeu.neu.length === 3 && alleNeu.vomDetektiv === 0 && alleNeu.offen === 0, alleNeu)
  const detektiv = discNeuGegenBekannt(t, new Set(['probe-1', 'probe-3']), {})
  pruefe('Rot B: Bekannt-Liste des Detektivs nimmt ihre Schlüssel aus, der dritte bleibt neu (probe-2)', detektiv.neu.map((x) => x.slug).join() === 'probe-2' && detektiv.vomDetektiv === 2, detektiv)
  const offen = discNeuGegenBekannt(t, new Set(['probe-1']), { 'probe-2': 'Grund' })
  pruefe('Rot C: offene Liste nimmt probe-2 aus, probe-3 bleibt neu', offen.neu.map((x) => x.slug).join() === 'probe-3' && offen.offen === 1 && offen.vomDetektiv === 1, offen)
  const still = discNeuGegenBekannt(t, new Set(['probe-1']), { 'probe-2': 'a', 'probe-3': 'b' })
  pruefe('Grün A: alles bekannt oder offen, keine neuen (1 beim Detektiv, 2 offen)', still.neu.length === 0 && still.vomDetektiv === 1 && still.offen === 2, still)
  const veraltet = discNeuGegenBekannt(t, new Set(), { 'probe-1': 'a', 'probe-2': 'b', 'probe-3': 'c', 'probe-9': 'erledigt', 'probe-8': 'erledigt' })
  pruefe('Grün B: Einträge ohne Fund (probe-8, probe-9) stehen als veraltet, nicht als neu', veraltet.neu.length === 0 && veraltet.veraltet.join() === 'probe-9,probe-8', veraltet)
  const beide = discNeuGegenBekannt(t, new Set(['probe-1']), { 'probe-1': 'doppelt' })
  pruefe('Grün C: ein Slug in beiden Listen zählt beim Detektiv, nicht doppelt als offen', beide.vomDetektiv === 1 && beide.offen === 0 && beide.neu.length === 2, beide)
  const leer = discNeuGegenBekannt([], new Set(['x']), { y: 'z' })
  pruefe('Grün D: ohne Funde sind beide Listen veraltet (nur die offene meldet)', leer.neu.length === 0 && leer.veraltet.join() === 'y' && leer.vomDetektiv === 0, leer)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'disc-ohne-produktseite-'))
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'tools'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  const lauf = (releases: unknown[], detektiv: Record<string, unknown> | null, offen: Record<string, string> | null): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public', 'data', 'releases.json'), JSON.stringify(releases))
    writeFileSync(join(wurzel, 'data', 'detektiv-bekannt.json'), JSON.stringify(detektiv ? { 'DD-16': detektiv } : {}))
    const offenPfad = join(wurzel, 'tools', 'disc-ohne-produktseite-offen.json')
    if (offen) writeFileSync(offenPfad, JSON.stringify(offen))
    else rmSync(offenPfad, { force: true })
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-disc-ohne-produktseite-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const rot = lauf([disc(1), disc(2, SUCHE(2)), disc(3, PRODUKT), disc(4, SUCHE(4))], { 'probe-4': { grund: 'x' } }, {})
  pruefe('Rot: Exit 1, ✖-Zeilen für probe-1 und probe-2 mit Art, Zähler 2, Produktseite und Bekannter bleiben still', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ disc-ohne-produktseite: Probe 1 (probe-1): kein Kaufweg') && rot.ausgabe.includes('✖ disc-ohne-produktseite: Probe 2 (probe-2): Kaufweg ist eine Amazon-Namenssuche') && !rot.ausgabe.includes('probe-3') && !rot.ausgabe.includes('probe-4'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: Marke je neuem Fund (900001, 900002), keine für die Nachbarn', marken.map((x) => x.titleId).sort().join() === '900001,900002' && marken.every((x) => x.pruefung === 'disc-ohne-produktseite'), marken)
  const gruen = lauf([disc(1), disc(2, SUCHE(2)), disc(3, PRODUKT), disc(5, EAN)], { 'probe-1': { grund: 'x' } }, { 'probe-2': 'offen' })
  pruefe('Grün: Exit 0, keine Marke, Zähler 2 von 4 (1 beim Detektiv, 1 offen)', gruen.status === 0 && liesMarken(gruen.ausgabe).length === 0 && gruen.ausgabe.includes('2 von 4 Discs') && gruen.ausgabe.includes('1 beim Detektiv, 1 offen') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const veraltet = lauf([disc(1, PRODUKT)], null, { 'probe-1': 'erledigt', 'probe-7': 'weg' })
  pruefe('Veralteter Eintrag: Warnzeile mit beiden Slugs, aber Exit 0', veraltet.status === 0 && veraltet.ausgabe.includes('⚠ WARNUNG Disc ohne Produktseite: 2 Einträge') && veraltet.ausgabe.includes('probe-1, probe-7'), veraltet.ausgabe)
  const ohneListen = lauf([disc(1)], null, null)
  pruefe('Ohne Bekannt-Liste und ohne Datei der offenen Liste ist der Fund rot, ohne Warnung', ohneListen.status === 1 && ohneListen.ausgabe.includes('VERSTÖSSE: 1') && !ohneListen.ausgabe.includes('WARNUNG'), ohneListen.ausgabe)
  const leer = lauf([], null, null)
  pruefe('Leere Terminliste ist rot, nicht grün', leer.status === 1 && leer.ausgabe.includes('nichts zu prüfen'), leer.ausgabe)
  const blind = lauf([disc(1, undefined, { releaseType: 'weekly' }), disc(2, SUCHE(2), { releaseType: 'weekly' })], null, null)
  pruefe('Ohne eine einzige Disc ist die Prüfung blind und rot', blind.status === 1 && blind.ausgabe.includes('blind'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
