/**
 * Zusicherung: Alte Titeladressen leiten zum richtigen Titel weiter (N59, 25.12.2026). Zwei Lücken: Seiten von Cartoons, die zum
 * Anime umgezogen sind, waren 404; zusammengeführte Kennungen, deren Nachfolger keine Titelseite hat, zeigten auf eine 404.
 * Mit Titelseite führt die Weiterleitung dorthin, sonst zum Panel. Feste Daten in einem Wegwerf-Ordner, kein echter Titel.
 * Aufruf: `npx tsx pipeline/check-seiten-umleitungen.ts`
 */
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { alteAdressen, schreibeUmleitungen } from './lib/seiten-umleitungen.ts'
import { alsTitel, type CartoonEintrag } from './lib/cartoons.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) verletzt++
}

const roh = (id: number, titleDe: string, mehr: object = {}) => ({ id, titleDe, titleEn: titleDe, genres: [], anbieterDe: [], ...mehr }) as unknown as CartoonEintrag
const liste = alteAdressen({
  zusammengefuehrt: [[11, 12], [13, 14]],
  cartoonsMitTermin: [[-900005, 'mit-termin-900005'], [-900006, 'seite-fehlt-900006']],
  cartoonUmzug: [[-900001, 500001], [-900002, 500002], [-900003, 500003], [-900004, 500004], [-900010, -900007], [-900011, -900012]],
  cartoons: { '-900010': roh(-900010, 'Doppelter'), '-900011': roh(-900011, 'Doppelt Ohne Ziel'), '-900007': roh(-900007, 'Neuer Name'), '-900009': roh(-900009, 'Ohne Seite Neu'), '-900001': roh(-900001, 'Häfen Kampf', { tmdbTot: '2099-01-01' }), '-900002': roh(-900002, 'Ohne Seite'), '-900003': roh(-900003, 'Kette') },
  fruehere: [[-900001, 'h-fen-kampf-900001'], [-900004, 'nur-frueher-900004'], [-900007, 'alter-titel-900007'], [-900008, 'ohne-rohdaten-900008'], [-900009, 'ohne-seite-alt-900009']],
  akVon: (id) => id < 0 ? id : ({ 500001: 21, 500002: 22, 500003: 13, 500004: 24 })[id]!,
})

const dist = mkdtempSync(join(tmpdir(), 'umleitungen-'))
/* Diese Seiten hat der Bau geschrieben; 14, 22 und 24 haben keine. */
const seiten = new Set(['12', '21', '13b', 'mit-termin-900005', 'haefen-kampf-900001x', 'neuer-name-900007'])
for (const s of seiten) {
  mkdirSync(join(dist, 't', s), { recursive: true })
  writeFileSync(join(dist, 't', s, 'index.html'), `echte Seite ${s}`)
}
/* Arbeitsordner im Wegwerf-Ordner: Ein Fehler mit relativem Pfad schriebe sonst ins Repo. */
process.chdir(dist)
const zahl = schreibeUmleitungen(dist, liste, seiten)

const seite = (s: string) => (existsSync(join(dist, 't', s, 'index.html')) ? readFileSync(join(dist, 't', s, 'index.html'), 'utf8') : '')
const zurSeite = (s: string, ziel: string) => {
  const url = `https://anime-kalender.de/t/${ziel}/`
  const h = seite(s)
  return h.includes(`content="0; url=${url}"`) && h.includes(`<link rel="canonical" href="${url}">`) && h.includes('content="noindex"') && h.includes(`location.replace("${url}"+location.hash)`) && h.includes(`<a href="${url}">`)
}
const zumPanel = (s: string, ak: number) => {
  const url = `https://anime-kalender.de/#/datenbank?t=${ak}`
  const h = seite(s)
  return h.includes(`content="0; url=${url}"`) && !h.includes('rel="canonical"') && h.includes('content="noindex"') && h.includes(`location.replace("${url}")`) && h.includes(`<a href="${url}">`)
}

pruefe('zusammengeführt, Nachfolger mit Seite: Titelseite', zurSeite('11', '12'), seite('11'))
pruefe('zusammengeführt, Nachfolger ohne Seite: Panel', zumPanel('13', 14), seite('13'))
pruefe('umgezogener Cartoon: alte Seite mit Namen führt zum Anime', zurSeite('haefen-kampf-900001', '21'), seite('haefen-kampf-900001'))
pruefe('die früher veröffentlichte Schreibweise führt ebenso dorthin', zurSeite('h-fen-kampf-900001', '21'), seite('h-fen-kampf-900001'))
pruefe('umgezogener Cartoon, Anime ohne Seite: Panel', zumPanel('ohne-seite-900002', 22), seite('ohne-seite-900002'))
pruefe('Anime-Kennung inzwischen zusammengeführt: gleich zum Nachfolger', zumPanel('kette-900003', 14), seite('kette-900003'))
pruefe('ohne Rohdaten gilt nur die frühere Adresse', zumPanel('nur-frueher-900004', 24), seite('nur-frueher-900004'))
pruefe('Cartoon mit Termin: Kennung führt zur Seite mit Namen', zurSeite('-900005', 'mit-termin-900005'), seite('-900005'))
pruefe('Cartoon mit Termin ohne Seite: Panel mit seiner Kennung', zumPanel('-900006', -900006), seite('-900006'))
pruefe('umbenannter Cartoon: die alte Adresse führt zur neuen', zurSeite('alter-titel-900007', 'neuer-name-900007'), seite('alter-titel-900007'))
pruefe('ohne Rohdaten keine Weiterleitung für eine Umbenennung', seite('ohne-rohdaten-900008') === '')
pruefe('Name in fremder Schrift: die Adresse ist nie nur eine Zahl', alsTitel(roh(-19381, 'Πινόκιο')).slug === 'cartoon-19381' && alsTitel(roh(-7, 'Pinocchio')).slug === 'pinocchio-7', alsTitel(roh(-19381, 'Πινόκιο')).slug)
pruefe('umbenannt und ohne neue Seite: Panel mit seiner Kennung', zumPanel('ohne-seite-alt-900009', -900009), seite('ohne-seite-alt-900009'))
pruefe('doppelter Cartoon: seine alte Seite führt zur Seite des bleibenden', zurSeite('doppelter-900010', 'neuer-name-900007'), seite('doppelter-900010'))
pruefe('doppelter Cartoon, bleibender ohne Rohdaten: Panel mit dessen Kennung', zumPanel('doppelt-ohne-ziel-900011', -900012), seite('doppelt-ohne-ziel-900011'))
pruefe('Zählung: 6 zur Seite, 7 zum Panel', zahl.seite === 6 && zahl.panel === 7, zahl)

/* Umbenannt und zugleich als Doppelter weggefallen: Ohne Ziel behält die Adresse den Namen aus den Rohdaten. */
const weggefallen = alteAdressen({
  zusammengefuehrt: [],
  cartoonsMitTermin: [],
  cartoonUmzug: [],
  cartoons: {
    '-127736': roh(-127736, 'Commandant'),
    '-103938': roh(-103938, 'Cousteau'),
    '-72119': roh(-72119, 'Petit Poilu'),
    '-197065': roh(-197065, 'Little Furry'),
  },
  fruehere: [[-127736, 'alt-eins'], [-72119, 'alt-zwei']],
  akVon: (id) => id,
})
pruefe('jede Umbenennung nennt eine Seitenadresse', weggefallen.map((a) => a.adresse).join() === 'commandant-127736,petit-poilu-72119', weggefallen)

/* Titel in Quarantäne (26.12.2026, Miraculous): weder Seite noch Panel, das Panel eines anderen Titels bleibt. Mit Seite geht die Seite vor. */
const zurueck = mkdtempSync(join(tmpdir(), 'umleitungen-zurueck-'))
const zurueckZahl = schreibeUmleitungen(zurueck, [{ von: 'a', ak: 31, adresse: '31' }, { von: 'b', ak: 32, adresse: '32' }, { von: 'c', ak: 33, adresse: '33' }], new Set(['33']), new Set([31, 33]))
const zielIn = (s: string) => /content="0; url=([^"]*)"/.exec(readFileSync(join(zurueck, 't', s, 'index.html'), 'utf8'))?.[1]
pruefe('zurückgestellter Titel ohne Seite: Datenbank ohne Kennung', zielIn('a') === 'https://anime-kalender.de/#/datenbank', zielIn('a'))
pruefe('anderer Titel ohne Seite: weiter sein Panel', zielIn('b') === 'https://anime-kalender.de/#/datenbank?t=32', zielIn('b'))
pruefe('zurückgestellt, aber mit Seite: die Seite', zielIn('c') === 'https://anime-kalender.de/t/33/', zielIn('c'))
pruefe('Zählung mit Zurückgestellten: 1 zur Seite, 2 zum Panel', zurueckZahl.seite === 1 && zurueckZahl.panel === 2, zurueckZahl)
rmSync(zurueck, { recursive: true, force: true })

const frisch = mkdtempSync(join(tmpdir(), 'umleitungen-neu-'))
schreibeUmleitungen(frisch, [{ von: '1', ak: 2, adresse: '2' }], new Set())
pruefe('ohne Ordner t/: er entsteht', existsSync(join(frisch, 't/1/index.html')))
rmSync(frisch, { recursive: true, force: true })

const vorher = seite('12')
const belegt = schreibeUmleitungen(dist, [{ von: '12', ak: 21, adresse: '21' }], seiten)
pruefe('eine echte Titelseite wird nie überschrieben', seite('12') === vorher && belegt.seite === 0 && belegt.panel === 0, seite('12'))

process.chdir(tmpdir())
rmSync(dist, { recursive: true, force: true })
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Weiterleitungen: jedes Ziel passt.')
process.exit(verletzt ? 1 : 0)
