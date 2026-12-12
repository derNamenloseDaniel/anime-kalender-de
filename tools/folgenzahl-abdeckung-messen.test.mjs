/**
 * Test von `tools/folgenzahl-abdeckung-messen.mjs`: Das Werkzeug liest `public/data/titles.json` und `data/{crunchyroll-dub,motn,adn-vde-historie}.json`
 * relativ zu seinem Ort und druckt je Anbieter die Zahl der deutschen Verweise nach Quelle der Folgenzahl. Der Test legt eine Kopie in eine Wegwerf-Wurzel
 * (`<wurzel>/tools/` samt `shared/time.ts`) neben Fixture-Dateien mit je zwei Gliedern je Rolle und prüft die Reihenfolge der Kategorien (Film vor Bereiche
 * vor Crunchyroll vor MOTN vor ADN vor abgeschlossen vor laufend), den Slug-Weg der Crunchyroll-Zuordnung, leere Quellen, die Summen- und Prozentzeilen sowie
 * die Fallbacks bei leeren Dateien. Kein Netz, kein Bestand: alle erwarteten Zahlen stehen als Zahl im Test.
 * Aufruf: node tools/folgenzahl-abdeckung-messen.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'folgenzahl-abdeckung-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'shared'))
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  copyFileSync(join(hier, 'folgenzahl-abdeckung-messen.mjs'), join(wurzel, 'tools/folgenzahl-abdeckung-messen.mjs'))
  copyFileSync(join(hier, '../shared/time.ts'), join(wurzel, 'shared/time.ts'))
  const schreibe = (pfad, inhalt) => writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  const lauf = () => spawnSync(process.execPath, [join(wurzel, 'tools/folgenzahl-abdeckung-messen.mjs')], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  /** Zeile „Anbieter gesamt …“ als Karte Spalte → Zahl. */
  const tabelle = (aus) => {
    const zeilen = aus.split('\n').filter((z) => z && !z.startsWith('Film oder') && !z.startsWith('Abgeschlossene') && !z.startsWith('Laufend'))
    const spalten = zeilen[0].trim().split(/\s+/).slice(1)
    return Object.fromEntries(zeilen.slice(1).map((z) => { const t = z.trim().split(/\s+/); return [t[0], Object.fromEntries(spalten.map((s, i) => [s, Number(t[i + 1])]))] }))
  }
  const strom = (platform, extra = {}) => ({ platform, dub: true, url: `https://${platform}.example/x`, ...extra })
  const nullen = { film: 0, bereiche: 0, crunchyroll: 0, motn: 0, adn: 0, abgeschlossen: 0, laufend: 0 }

  schreibe('public/data/titles.json', [
    // Film: ein Film ist eine Folge — auch mit Bereichen am Verweis zählt zuerst „film“.
    { id: 1, format: 'MOVIE', streams: [strom('crunchyroll', { url: 'https://www.crunchyroll.com/series/AAA/film', dubRanges: [{ from: 1, to: 1, dub: true }] })] },
    // Bereiche: dub-Spanne gewinnt vor Crunchyroll-Bestand; der zweite Verweis hat nur eine Spanne ohne Deutsch und kennt keine Quelle: laufend.
    { id: 2, format: 'TV', streams: [strom('crunchyroll', { dubRanges: [{ from: 1, to: 3, dub: true }] }), strom('crunchyroll', { url: 'https://www.crunchyroll.com/series/ZZZ/zwei', dubRanges: [{ from: 1, to: 3, dub: false }] })] },
    // Crunchyroll über die Serienkennung.
    { id: 3, format: 'TV', streams: [strom('crunchyroll', { url: 'https://www.crunchyroll.com/series/GKENN/drei' })] },
    // Crunchyroll über den Slug (Kennung unbekannt, Adresse mit Abfrage und Schrägstrich).
    { id: 4, format: 'TV', streams: [strom('crunchyroll', { url: 'https://www.crunchyroll.com/series/UNBEK/Mein-Slug/?utm=1' })] },
    // Crunchyroll-Serie ohne deutsche Folgen zählt nicht: laufend.
    { id: 13, format: 'TV', streams: [strom('crunchyroll', { url: 'https://www.crunchyroll.com/series/LEER/leer' })] },
    // MOTN: zwei Dienste mit deutschen Folgen, ein Dienst mit leerer Liste.
    { id: 5, format: 'TV', streams: [strom('netflix')] },
    { id: 6, format: 'TV', streams: [strom('netflix')] },
    { id: 7, format: 'TV', streams: [strom('primevideo')] },
    // Abgeschlossen: japanisches Ende in der Vergangenheit, ohne Einzelbeleg.
    { id: 8, format: 'TV', jpEnd: '2020-05-01', streams: [strom('netflix')] },
    // Kein deutscher Verweis: wird nicht gezählt.
    { id: 9, format: 'TV', streams: [strom('netflix', { dub: false })] },
    // Japanisches Ende in der Zukunft: laufend.
    { id: 10, format: 'TV', jpEnd: '2999-12-31', streams: [strom('disneyplus')] },
    // ADN: Folgen mit deutscher Tonspur; eine Serie mit leerer Historie und altem Ende ist abgeschlossen.
    { id: 11, format: 'TV', streams: [strom('adn', { url: 'https://animedigitalnetwork.de/video/42' })] },
    { id: 12, format: 'TV', jpEnd: '2020-01-01', streams: [strom('adn', { url: 'https://animedigitalnetwork.de/video/43' })] },
    // Titel ganz ohne streams.
    { id: 14, format: 'TV' },
  ])
  schreibe('data/crunchyroll-dub.json', {
    serien: [
      { seriesId: 'GKENN', url: 'https://www.crunchyroll.com/series/GKENN/drei-serie', staffeln: [{ deutscheFolgen: [{ nr: 1 }, { nr: 2 }] }] },
      { seriesId: 'ANDERE', url: 'https://www.crunchyroll.com/de/series/ANDERE/mein-slug', staffeln: [{ deutsch: 5 }] },
      { seriesId: 'LEER', url: 'https://www.crunchyroll.com/series/LEER/leer', staffeln: [{ deutscheFolgen: [] }] },
    ],
  })
  schreibe('data/motn.json', {
    gesucht: { 5: { imdbId: 'tt5' }, 6: { imdbId: 'tt6' }, 7: { imdbId: 'tt7' }, 8: { imdbId: 'tt8' } },
    shows: {
      tt5: { dienste: { netflix: { deutsch: [1, 2] } } },
      tt6: { dienste: { netflix: { deutsch: [] } } },
      tt7: { dienste: { primevideo: { deutsch: [3] } } },
      // Titel 8 hat einen Beleg bei Netflix: der Einzelbeleg geht vor „abgeschlossen“ — hier nicht, weil die Liste fehlt.
      tt8: { dienste: { netflix: {} } },
    },
  })
  schreibe('data/adn-vde-historie.json', { serien: { 42: { 1: 'x' }, 43: {} } })

  const r = lauf()
  pruefe('Lauf endet mit Exit 0', r.status === 0, [r.status, r.stderr])
  const t = tabelle(r.stdout)
  pruefe('Anbieter: crunchyroll, netflix, adn, primevideo, disneyplus, SUMME', JSON.stringify(Object.keys(t).sort()) === JSON.stringify(['SUMME', 'adn', 'crunchyroll', 'disneyplus', 'netflix', 'primevideo']), Object.keys(t))
  pruefe('crunchyroll: 6 Verweise, Film 1, Bereiche 1, Bestand über Kennung und Slug 2, ohne deutsche Folgen und leere Spanne laufend 2', JSON.stringify(t.crunchyroll) === JSON.stringify({ gesamt: 6, ...nullen, film: 1, bereiche: 1, crunchyroll: 2, laufend: 2 }), t.crunchyroll)
  pruefe('netflix: MOTN 1, leere MOTN-Liste laufend 1, altes Ende ohne Liste abgeschlossen 1, dub false nicht gezählt', JSON.stringify(t.netflix) === JSON.stringify({ gesamt: 3, ...nullen, motn: 1, laufend: 1, abgeschlossen: 1 }), t.netflix)
  pruefe('primevideo: MOTN 1', JSON.stringify(t.primevideo) === JSON.stringify({ gesamt: 1, ...nullen, motn: 1 }), t.primevideo)
  pruefe('disneyplus: Ende in der Zukunft ist laufend', JSON.stringify(t.disneyplus) === JSON.stringify({ gesamt: 1, ...nullen, laufend: 1 }), t.disneyplus)
  pruefe('adn: Historie 1, leere Historie mit altem Ende abgeschlossen 1', JSON.stringify(t.adn) === JSON.stringify({ gesamt: 2, ...nullen, adn: 1, abgeschlossen: 1 }), t.adn)
  pruefe('SUMME: 13 Verweise, Spalten summiert', JSON.stringify(t.SUMME) === JSON.stringify({ gesamt: 13, ...nullen, film: 1, bereiche: 1, crunchyroll: 2, motn: 2, adn: 1, abgeschlossen: 2, laufend: 4 }), t.SUMME)
  const zeilen = r.stdout.split('\n')
  pruefe('Reihenfolge: größter Anbieter zuerst, SUMME zuletzt', /^crunchyroll\s/.test(zeilen[1]) && /^SUMME\s/.test(zeilen.filter((z) => z.startsWith('SUMME'))[0]) && zeilen.findIndex((z) => z.startsWith('SUMME')) > zeilen.findIndex((z) => z.startsWith('disneyplus')), zeilen.slice(0, 8))
  pruefe('Kopfzeile nennt die sieben Kategorien', /gesamt\s+film\s+bereiche\s+crunchyroll\s+motn\s+adn\s+abgeschlossen\s+laufend/.test(zeilen[0]), zeilen[0])
  pruefe('Einzelbeleg: 7 von 13 (54 %)', zeilen.includes('Film oder Einzelbeleg: 7 von 13 (54 %)'), zeilen.slice(-4))
  pruefe('Abgeschlossen: 2 (15 %)', zeilen.includes('Abgeschlossene Serien ohne Einzelbeleg: 2 (15 %)'), zeilen.slice(-4))
  pruefe('Laufend: 4 (31 %)', zeilen.includes('Laufend ohne Einzelbeleg (Pille ohne Zahl): 4 (31 %)'), zeilen.slice(-4))

  // Leere Quellen: kein „serien“-Feld, keine MOTN-Schlüssel — jeder Crunchyroll-/Netflix-Verweis fällt auf „laufend“ bzw. „abgeschlossen“.
  schreibe('data/crunchyroll-dub.json', {})
  schreibe('data/motn.json', {})
  schreibe('data/adn-vde-historie.json', {})
  const leer = lauf()
  pruefe('leere Quelldateien: Exit 0', leer.status === 0, [leer.status, leer.stderr])
  const tl = tabelle(leer.stdout)
  pruefe('leere Quellen: nur Film, Bereiche, abgeschlossen und laufend', JSON.stringify(tl.SUMME) === JSON.stringify({ gesamt: 13, ...nullen, film: 1, bereiche: 1, abgeschlossen: 2, laufend: 9 }), tl.SUMME)

  // Fehlende Datei: der Lauf bricht laut ab statt eine Zahl zu erfinden.
  rmSync(join(wurzel, 'data/motn.json'))
  const ohneDatei = lauf()
  pruefe('fehlende Quelldatei: Exit ≠ 0', ohneDatei.status !== 0, ohneDatei.status)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('folgenzahl-abdeckung-messen: ok')
