/**
 * Wächter zur Kennung des Vorschaubilds (15.12.2026: Link-Vorschau zeigte „Folge 8 von 13", aktuell Folge 11, weil das Bild
 * nur neu gezeichnet wurde, wenn es fehlte). Feste Daten, kein echter Titel. Läuft in `check:logic`.
 *
 * 1. Lib: anderer Tag mit anderer nächster Folge → andere Kennung; gleiche Daten → gleiche Kennung; Gestaltungsfassung und Chips zählen mit.
 * 2. Seite = Bild: `?v=` in `head()` (og:image, twitter:image, JSON-LD) ist die Kennung, die `build-og.ts` für denselben Tag ablegt.
 * 3. Lauf: echter `build-og.ts`-Lauf in einer Kulisse (`AK_ROOT`) — gleiche Kennung überspringt, abweichende zeichnet neu.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { todayIso } from '../shared/time.ts'
import { OG_FASSUNG } from './lib/og-fassung.ts'
import { KENNUNG_DATEI, bildMussNeu, liesKennungen, ogBildAdresse, ogKennung, ogKennungFuer, schreibKennungen } from './lib/og-kennung.ts'
import { kartenDaten } from './lib/og-karten-daten.ts'
import { head } from './lib/termin-seite.ts'
import type { Umfeld } from './lib/titel-umfeld.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, info)
}

function wochenRelease(slug: string, id: number, erste: string): Release {
  const beobachtet = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, `2999-01-${String(5 * n).padStart(2, '0')}`]))
  return {
    slug,
    titleId: id,
    name: slug,
    platform: 'netflix',
    platformUrl: 'https://www.netflix.com/title/1',
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: erste, time: '17:00', episodeCount: 13, observed: beobachtet },
    sources: [],
  } as unknown as Release
}

// --- 1. Lib ---------------------------------------------------------------
const r = wochenRelease('kennung-a', 900101, '2999-01-05')
const tag1 = '2999-01-06'
const tag2 = '2999-01-16'
const k1 = ogKennungFuer(r, tag1)
pruefe('Kennung: 10 Zeichen hex', /^[0-9a-f]{10}$/.test(k1), k1)
pruefe('Gleiche Daten, gleicher Tag: gleiche Kennung', ogKennungFuer(r, tag1) === k1)
pruefe('Anderer Tag mit anderer nächster Folge: andere Kennung', ogKennungFuer(r, tag2) !== k1, [kartenDaten(r, tag1), kartenDaten(r, tag2)])
pruefe('Anderer Tag, dieselbe nächste Folge: gleiche Kennung', ogKennungFuer(r, '2999-01-07') === k1)
const karte = kartenDaten(r, tag1)
pruefe('Name zählt mit', ogKennung({ ...karte, title: 'anders' }) !== k1)
pruefe('Folge zählt mit', ogKennung({ ...karte, folge: 'Folge 99 von 13' }) !== k1)
pruefe('Faktzeile zählt mit', ogKennung({ ...karte, fakt: '≈ 17:00 Uhr' }) !== k1)
pruefe('Chip zählt mit', ogKennung({ ...karte, badges: [...karte.badges, { text: 'Läuft', color: '#ff5a36', akzent: true }] }) !== k1)
pruefe('Akzent des Chips zählt mit', ogKennung({ ...karte, badges: karte.badges.map((b) => ({ ...b, akzent: true })) }) !== k1)
pruefe('Fassung geht ein: andere Fassung, andere Kennung', ogKennung(karte, `${OG_FASSUNG}-neu`) !== k1 && ogKennung(karte, OG_FASSUNG) === k1)
/* Fester Wert als Gegenprobe (Orakel nicht aus dem geprüften Modul): ändert sich er, ändert sich die Kennung aller Bilder — dann bewusst `OG_FASSUNG` zählen und den Wert nachziehen. */
const FEST = ogKennung({ title: 'T', datum: 'Fr, 01.01.', folge: 'Folge 1 von 2', fakt: '17:00 Uhr', badges: [{ text: 'Netflix', color: '#e50914' }, { text: 'Läuft', color: '#ff5a36', akzent: true }] }, 'fest-1')
pruefe('Fester Kennungswert für feste Eingaben', /^[0-9a-f]{10}$/.test(FEST) && FEST === 'a791556cba', FEST)

const liste = liesKennungen(schreibKennungen(new Map([['b', '2'], ['a', '1']])))
pruefe('Liste: Rundlauf, sortiert geschrieben', liste.get('a') === '1' && liste.get('b') === '2' && schreibKennungen(liste) === 'a 1\nb 2\n')
pruefe('Liste: Leerzeilen und Zeilen ohne Kennung fallen weg', liesKennungen('x\n\na 1\n').size === 1)
pruefe('Neuzeichnen: Bild fehlt', bildMussNeu(false, k1, k1, false))
pruefe('Neuzeichnen: keine Kennung abgelegt', bildMussNeu(true, undefined, k1, false))
pruefe('Neuzeichnen: andere Kennung', bildMussNeu(true, 'alt', k1, false))
pruefe('Neuzeichnen: erzwungen', bildMussNeu(true, k1, k1, true))
pruefe('Überspringen: Bild da, Kennung gleich', !bildMussNeu(true, k1, k1, false))

// --- 2. Seite = Bild ------------------------------------------------------
const umfeld = { aehnlichHtml: '', krumenJsonLd: '' } as unknown as Umfeld
const titel = { id: 900101, slug: 'kennung-a', titleRomaji: 'Kennung A', titleDe: 'Kennung A', genres: [], streams: [] } as unknown as Title
for (const tag of [tag1, tag2]) {
  const kopf = head(r, titel, tag, 900101, 'kennung-a-900101', umfeld)
  const v = ogKennungFuer(r, tag)
  const adresse = ogBildAdresse('https://x.test/', r, tag)
  pruefe(`Seite ${tag}: Adresse trägt die Kennung`, adresse === `https://x.test/og/kennung-a.jpg?v=${v}`, adresse)
  pruefe(`Seite ${tag}: og:image`, kopf.includes(`property="og:image" content="${adresse.replace('https://x.test/', 'https://anime-kalender.de/')}"`) || kopf.includes(`og/kennung-a.jpg?v=${v}"`))
  pruefe(`Seite ${tag}: twitter:image und JSON-LD tragen dieselbe Kennung`, kopf.split(`og/kennung-a.jpg?v=${v}`).length - 1 >= 3, kopf.match(/og\/kennung-a\.jpg\?v=\w+/g))
  pruefe(`Seite ${tag}: kein Rest der alten Fassungsadresse`, !kopf.includes(`?v=${OG_FASSUNG}`))
}

// --- 3. Lauf: gleiche Kennung überspringt, abweichende zeichnet neu --------
const wurzel = mkdtempSync(join(tmpdir(), 'ak-og-kennung-'))
const og = join(wurzel, 'public', 'og')
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
mkdirSync(og, { recursive: true })
const daten = (name: string, inhalt: unknown) => writeFileSync(join(wurzel, 'public', 'data', name), JSON.stringify(inhalt))
const rA = wochenRelease('lauf-gleich', 900201, '2999-01-05')
const rB = wochenRelease('lauf-alt', 900202, '2999-01-05')
const rC = wochenRelease('lauf-ohne-kennung', 900203, '2999-01-05')
daten('releases.json', [rA, rB, rC])
daten('titles-core.json', [])
daten('titles.json', [])
daten('meta.json', { belegtCount: 1 })
writeFileSync(join(og, 'fassung.txt'), `${OG_FASSUNG}\n`)
symlinkSync(resolve(import.meta.dirname, '..', 'node_modules'), join(wurzel, 'node_modules'), 'junction')
for (const s of ['lauf-gleich', 'lauf-alt', 'lauf-ohne-kennung']) writeFileSync(join(og, `${s}.jpg`), 'alt')
const bild = (slug: string): string => readFileSync(join(og, `${slug}.jpg`), 'latin1').slice(0, 3)
function lauf(): number {
  const skript = resolve(import.meta.dirname, 'build-og.ts')
  const l = spawnSync(process.execPath, ['--import', 'tsx', skript], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true })
  if (l.status !== 0) console.error(l.stderr)
  return l.status ?? -1
}

try {
  const heute = todayIso() // uhr-echt: build-og.ts im Kindprozess liest dieselbe echte Uhr
  // Termine in 2999: der Kopf ist von „heute" an fest (nächste Folge = erste Folge).
  writeFileSync(join(og, KENNUNG_DATEI), schreibKennungen(new Map([['lauf-gleich', ogKennungFuer(rA, heute)], ['lauf-alt', 'veraltet0000']])))
  pruefe('Lauf 1 endet mit 0', lauf() === 0)
  pruefe('gleiche Kennung: Bild bleibt', bild('lauf-gleich') === 'alt')
  pruefe('abweichende Kennung (anderer Tag, andere Folge): neu gezeichnet', bild('lauf-alt') !== 'alt')
  pruefe('Bild ohne abgelegte Kennung: neu gezeichnet', bild('lauf-ohne-kennung') !== 'alt')
  const abgelegt = liesKennungen(readFileSync(join(og, KENNUNG_DATEI), 'utf8'))
  pruefe('abgelegte Kennung = Kennung der Seite (selbe Funktion, selber Tag)', ['lauf-gleich', 'lauf-alt', 'lauf-ohne-kennung'].every((s, i) => abgelegt.get(s) === ogKennungFuer([rA, rB, rC][i]!, heute)), [...abgelegt])
  for (const s of ['lauf-alt', 'lauf-ohne-kennung']) writeFileSync(join(og, `${s}.jpg`), 'alt')
  pruefe('Lauf 2 endet mit 0', lauf() === 0)
  pruefe('zweiter Lauf mit gleichen Daten: nichts mehr neu gezeichnet', ['lauf-gleich', 'lauf-alt', 'lauf-ohne-kennung'].every((s) => bild(s) === 'alt'))
  writeFileSync(join(og, KENNUNG_DATEI), `${readFileSync(join(og, KENNUNG_DATEI), 'utf8').replace(/lauf-gleich \w+/, 'lauf-gleich andere00000')}`)
  pruefe('Lauf 3 endet mit 0', lauf() === 0)
  pruefe('Kennung gewechselt: genau dieses Bild neu gezeichnet', bild('lauf-gleich') !== 'alt' && bild('lauf-alt') === 'alt')
} finally {
  unlinkSync(join(wurzel, 'node_modules'))
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler > 0) {
  console.error(`check-og-kennung: ${fehler} Fehler`)
  process.exit(1)
}
console.log('check-og-kennung: ok (Kennung folgt dem Tag, Seite und Bild gleiche Kennung, Lauf: gleiche Kennung überspringt, abweichende zeichnet neu)')
