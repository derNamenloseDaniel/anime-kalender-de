/**
 * Test für tools/anilist-links-pruefen.mjs (Messung: passt die Crunchyroll-Adresse zum Titel; überbelegte einstufige Serien): Kindprozess mit
 * Wegwerf-Wurzel als Arbeitsordner, denn das Werkzeug liest feste relative Pfade (`public/data/titles.json`, `data/cr-katalog-de.json`).
 * Fixture mit erfundenen Titeln; Soll-Zeilen von Hand gezählt (Ähnlichkeit = gemeinsame Wörter / größere Wortmenge, Grenze: unter 0,6 verdächtig).
 * Jeder Titel hat seinen Zweck im Kommentar: Namensregel (Kleinschreibung, Akzente, Satzzeichen, Füllwörter, Ein-Buchstaben-Wörter), alle vier Namensfelder,
 * Grenzfälle der Ähnlichkeit und der Überbelegung.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WERKZEUG = fileURLToPath(new URL('./anilist-links-pruefen.mjs', import.meta.url))
const cr = (serie) => ({ platform: 'crunchyroll', url: `https://www.crunchyroll.com/de/series/${serie}/slug` })

function lauf(titles, eintraege) {
  const wurzel = mkdtempSync(join(tmpdir(), 'anilist-links-'))
  try {
    mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
    mkdirSync(join(wurzel, 'data'))
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(titles))
    writeFileSync(join(wurzel, 'data', 'cr-katalog-de.json'), JSON.stringify({ eintraege }))
    const r = spawnSync(process.execPath, [WERKZEUG], { cwd: wurzel, encoding: 'utf8', timeout: 30_000, windowsHide: true })
    return { status: r.status, zeilen: r.stdout.split('\n'), fehler: r.stderr }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const katalog = [
  { id: 'GAAA1', titel: 'Tokyo Revengers', staffeln: 1, folgen: 24 },
  { id: 'GBBB2', titel: 'Totally Other', staffeln: 1, folgen: 12 },
  { id: 'GCCC3', titel: 'Overfull Show', staffeln: 1, folgen: 24 },
  { id: 'GDDD4', titel: 'Spice and Wolf', staffeln: 1, folgen: 25 },
  { id: 'GEEE5', titel: 'One Two', staffeln: 1, folgen: 12 },
  { id: 'GFFF6', titel: 'Rock', staffeln: 1, folgen: 12 },
  { id: 'GGGG7', titel: 'Beta Show', staffeln: 2, folgen: 24 },
  { id: 'GHHH8', titel: 'Beta Show', staffeln: 1, folgen: 24 },
  { id: 'GJJJ1', titel: 'Cafe Rock', staffeln: 1, folgen: 12 },
  { id: 'GKKK2', titel: 'Fate Zero', staffeln: 1, folgen: 12 },
  { id: 'GLLL3', titel: 'Mob', staffeln: 1, folgen: 12 },
  { id: 'GMMM4', titel: 'Rock', staffeln: 1, folgen: 12 },
  { id: 'GNNN5', titel: '???', staffeln: 1, folgen: 12 },
  { id: 'GOOO6', titel: 'Single Show', staffeln: 1, folgen: 12 },
  { id: 'GPPP7', titel: 'Plain Show', folgen: 10 }, // ohne Staffelzahl: gilt nicht als einstufig
  { id: 'GQQQ8', titel: 'Seg', staffeln: 1, folgen: 12 },
  { id: 'GRRR9', titel: 'Ory', staffeln: 1, folgen: 12 },
]
const titles = [
  { id: 1, titleEn: 'TOKYO REVENGERS', streams: [cr('GAAA1')], episodes: 24 }, // Großschreibung zählt nicht
  { id: 2, titleEn: 'Foo Bar Baz', titleDe: 'Quux', streams: [cr('GBBB2')] }, // verdächtig, 0,00
  { id: 3, titleEn: 'Spice and Wolf Merchant Meets', streams: [cr('GDDD4')] }, // 3 von 5 Wörtern = 0,6: genau auf der Grenze, nicht verdächtig
  { id: 4, titleEn: 'One Two Three Four', streams: [cr('GEEE5')] }, // 2 von 4 = 0,5: verdächtig (kleinere Menge als Nenner ergäbe 1,0)
  { id: 5, titleEn: 'Zzz Yyy', titleDe: 'Season Staffel Part Teil The A An Rock', streams: [cr('GFFF6')] }, // titleDe passt, alle Füllwörter entfallen
  { id: 6, titleEn: 'Nur Netflix', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/de/series/GBBB2' }] }, // andere Plattform: ignoriert, auch mit Serienkennung
  { id: 7, titleEn: 'Ohne Serienkennung', streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/watch/xyz' }] },
  { id: 8, titleEn: 'Nicht im Katalog', streams: [cr('GZZZ9')] },
  { id: 9, titleEn: 'Café Rock', streams: [cr('GJJJ1')] }, // Akzent: „Café“ = „Cafe“
  { id: 10, titleEn: 'Overfull Show', streams: [cr('GCCC3')], episodes: 24 },
  { id: 11, titleEn: 'Overfull Show', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/2' }, cr('GCCC3')], episodes: 12 }, // erster Stream ist Netflix
  { id: 12, titleEn: 'Beta Show', streams: [cr('GGGG7')], episodes: 60 }, // zwei Staffeln: nie überbelegt
  { id: 13, titleEn: 'Beta Show', streams: [cr('GGGG7')], episodes: 40 },
  { id: 14, titleEn: 'Beta Show', streams: [cr('GHHH8')], episodes: 12 }, // Summe 24 = Katalog: nicht überbelegt
  { id: 15, titleEn: 'Beta Show', streams: [cr('GHHH8')], episodes: 12 },
  { id: 16, titleEn: 'Fate/Zero', streams: [cr('GKKK2')] }, // Satzzeichen trennen Wörter
  { id: 17, titleEn: 'Mob P X Y Z', streams: [cr('GLLL3')] }, // Ein-Buchstaben-Wörter zählen nicht
  { id: 18, titleEn: 'Go Rock', streams: [cr('GMMM4')] }, // Zwei-Buchstaben-Wort zählt: 1 von 2 = 0,5, verdächtig
  { id: 19, titleEn: '!!!', streams: [cr('GNNN5')] }, // beide Namen ohne Wörter: 0,00, verdächtig (nicht „NaN“)
  { id: 20, titleEn: 'Single Show', streams: [cr('GOOO6')], episodes: 30 }, // einzelner Titel an der Serie: nie „überbelegt“
  { id: 21, titleEn: 'Beta Show', streams: [cr('GHHH8')] }, // ohne Folgenzahl: zählt 0
  { id: 22, titleRomaji: 'Zzz Qqq', streams: [cr('GBBB2')] }, // Anzeigename aus dem Romaji
  { id: 23, titleEn: 'Zzz', titleRomaji: 'Totally Other', streams: [cr('GBBB2')] }, // nur das Romaji passt
  { id: 24, titleEn: 'Zzz', titleNative: 'Totally Other', streams: [cr('GBBB2')] }, // nur der Originalname passt
  { id: 25, titleEn: 'Plain Show', streams: [cr('GPPP7')], episodes: 8 }, // Katalog ohne Staffelzahl, Summe 16 > 10: trotzdem nicht „überbelegt“
  { id: 26, titleEn: 'Plain Show', streams: [cr('GPPP7')], episodes: 8 },
  { id: 27, titleEn: 'Ohne Streams' }, // Feld streams fehlt ganz
  { id: 28, titleEn: 'Sega', streams: [cr('GQQQ8')] }, // „a“ am Wortende ist kein Füllwort (verdächtig, 0,00)
  { id: 29, titleEn: 'Theory', streams: [cr('GRRR9')] }, // „the“ am Wortanfang ist kein Füllwort
]

const r = lauf({ titles }, katalog)
assert.equal(r.status, 0, `Exit 0 (stderr: ${r.fehler.slice(0, 200)})`)
assert.deepEqual(r.zeilen, [
  'Crunchyroll-Wege mit Katalogeintrag: 25 | ohne Katalogeintrag: 1 | verdächtig: 7',
  '2 | Foo Bar Baz | → | Totally Other | GBBB2 | 0.00',
  '4 | One Two Three Four | → | One Two | GEEE5 | 0.50',
  '18 | Go Rock | → | Rock | GMMM4 | 0.50',
  '19 | !!! | → | ??? | GNNN5 | 0.00',
  '22 | Zzz Qqq | → | Totally Other | GBBB2 | 0.00',
  '28 | Sega | → | Seg | GQQQ8 | 0.00',
  '29 | Theory | → | Ory | GRRR9 | 0.00',
  'ÜBERBELEGT GCCC3 Overfull Show | Katalog 24 | Summe 36 | 10, 11',
  'Überbelegte Serien: 1',
  '',
])

// Eingabe als nackte Liste (statt { titles }); 61 Verdächtige: die Ausgabe zeigt nur 60 Zeilen, die Zahl nennt alle.
const viele = Array.from({ length: 61 }, (_, i) => ({ id: 100 + i, titleEn: 'Foo Bar Baz', streams: [cr('GBBB2')] }))
const r61 = lauf(viele, katalog)
assert.equal(r61.status, 0)
assert.equal(r61.zeilen[0], 'Crunchyroll-Wege mit Katalogeintrag: 61 | ohne Katalogeintrag: 0 | verdächtig: 61')
assert.equal(r61.zeilen.filter((z) => z.includes('| GBBB2 |')).length, 60, 'höchstens 60 Verdachtszeilen')
assert.equal(r61.zeilen.at(-2), 'Überbelegte Serien: 0')
console.log('anilist-links-pruefen.test: ok')
