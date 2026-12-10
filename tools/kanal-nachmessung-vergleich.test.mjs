/**
 * Test für `tools/kanal-nachmessung-vergleich.mjs` (Auswertung der Kanal-Nachmessung: alter Kanal-Beleg gegen neue Messung, Gegenprobe aus den gemeldeten Folgen).
 * Der Kern (`kanal-nachmessung.mjs`) hat eigene Tests; hier geht es um das Werkzeug selbst: Einlesen, Zählzeilen, `--liste`, `--einreihen`, `--seit`.
 * Das Werkzeug liegt in einer Wegwerf-Wurzel unter tmpdir (Kopie samt Kern; `pipeline` und `node_modules` verlinkt, `AK_ROOT` zeigt auf die Wurzel),
 * mit eigener `data/dub-confirmed.yaml`, `data/prime-zugeordnet.json` und `public/data/titles.json`. Kennungen ab 9001, kein Netz, kein Repo-Bestand.
 * Soll-Ausgaben von Hand aus den Fixture-Belegen gezählt (siehe die Tabelle unten).
 *
 *  Titel  alt Ja     Kanal-Ja gilt  neue Messung      Gegenprobe        Prime-Weg
 *  9000   10-05       ja            fehlt             keine             ja (Vorrang 2, niedrigste Kennung)
 *  9001   09-01 (vor) ja            ja  (10-20)       keine             ja
 *  9002   10-01       ja            nein (10-20)      Deutsch           ja
 *  9003   09-05 (vor) ja            fehlt (nein 10-05) keine           ja
 *  9004   10-05       ja            fehlt             nur Japanisch     ja
 *  9005   10-05       ja (Seite)    fehlt             keine             ja
 *  9006   10-03       ja            ja  (10-20)       keine             nein (nur Netflix)
 *  9004 hat eine zweite Adresse (B0AAAAAAAD, 10-06); 9011 (09-20) steht nicht in der Titelliste (kein Name, kein Prime-Weg).
 *  9007   Netflix mit Kanal-Notiz, 9008 ohne Kanal-Notiz, 9009 Kanal-Nein, 9010 mit zweiteQuelle: zählen nicht.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ordnerTools = dirname(fileURLToPath(import.meta.url))
const repo = join(ordnerTools, '..')

const amazon = (asin) => `https://www.amazon.de/dp/${asin}`
const beleg = (anilistId, asin, checkedAt, extra = {}) => ({ anilistId, platform: 'primevideo', url: amazon(asin), dub: true, note: 'Kanal-Titel (Amazon-Kanal)', checkedAt, ...extra })
const yamlZeile = (b) => `- ${JSON.stringify(b)}` // JSON ist gültiges YAML (Flussstil)

const BELEGE = [
  beleg(9000, 'B0AAAAAAA0', '2026-10-05'),
  beleg(9001, 'B0AAAAAAA1', '2026-09-01'),
  { anilistId: 9001, platform: 'primevideo', url: amazon('B0AAAAAAA1'), dub: true, note: 'Kanal-Titel (Amazon-Kanal)', checkedAt: '2026-10-20', kanalMessung: 'ja' },
  beleg(9002, 'B0AAAAAAA2', '2026-10-01'),
  { anilistId: 9002, platform: 'primevideo', url: amazon('B0AAAAAAA2'), dub: false, note: 'Kanal-Titel (Amazon-Kanal)', checkedAt: '2026-10-20', kanalMessung: 'nein' },
  beleg(9003, 'B0AAAAAAA3', '2026-09-05'),
  beleg(9004, 'B0AAAAAAA4', '2026-10-05'),
  beleg(9004, 'B0AAAAAAAD', '2026-10-06'),
  beleg(9011, 'B0AAAAAAB1', '2026-09-20'),
  { anilistId: 9005, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/x', dub: true, note: 'Kanal-Titel · Amazon-Seite B0AAAAAAA5', checkedAt: '2026-10-05' },
  beleg(9006, 'B0AAAAAAA6', '2026-10-03'),
  { anilistId: 9006, platform: 'primevideo', url: amazon('B0AAAAAAA6'), dub: true, note: 'Kanal-Titel (Amazon-Kanal)', checkedAt: '2026-10-20', kanalMessung: 'ja', dubRanges: [] },
  { anilistId: 9003, platform: 'primevideo', url: amazon('B0AAAAAAA3'), dub: false, note: 'Kanal-Titel (Amazon-Kanal)', checkedAt: '2026-10-05', kanalMessung: 'nein' },
  { ...beleg(9007, 'B0AAAAAAA7', '2026-09-10'), platform: 'netflix' },
  { ...beleg(9008, 'B0AAAAAAA8', '2026-09-10'), note: 'ohne Warnung' },
  { ...beleg(9009, 'B0AAAAAAA9', '2026-09-10'), dub: false },
  { ...beleg(9010, 'B0AAAAAA10', '2026-09-10'), zweiteQuelle: 'https://example.invalid/zweite' },
]
const ZUGEORDNET = {
  'B0AAAAAAA2:1': { titleId: 9002, asin: 'B0AAAAAAA2', folgen: [{ sprachen: ['Deutsch', 'Englisch'] }] },
  'B0AAAAAAA4:1': { titleId: 9004, asin: 'B0AAAAAAA4', folgen: [{ sprachen: ['Japanisch'] }] },
}
const stream = (platform) => ({ platform })
const TITEL = {
  titles: [
    { id: 9000, titleDe: 'Null', streams: [stream('primevideo')] },
    { id: 9001, titleDe: 'Eins DE', titleEn: 'One', streams: [stream('primevideo')] },
    { id: 9002, titleEn: 'Two', titleRomaji: 'Ni', streams: [stream('primevideo'), stream('netflix')] },
    { id: 9003, titleRomaji: 'San', streams: [stream('primevideo')] },
    { id: 9004, titleDe: 'Vier', streams: [stream('primevideo')] },
    { id: 9005, titleDe: 'Fünf', streams: [stream('primevideo')] },
    { id: 9006, titleDe: 'Sechs', streams: [stream('netflix')] },
  ],
}

const GRUND = 'Kanal-Nachmessung: altes Ja nur aus Amazons Kanal-Angabe, ohne Gegenprobe mit Deutsch (12.10.2026)'
const einreihZeile = (id, seit, vorrang) => `- { anilistId: ${id}, platform: primevideo, seit: '${seit}', grund: ${JSON.stringify(GRUND)}, kanal: true, vorrang: ${vorrang} }`

const wurzel = mkdtempSync(join(tmpdir(), 'kanal-vergleich-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'data'))
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  for (const d of ['kanal-nachmessung-vergleich.mjs', 'kanal-nachmessung.mjs']) copyFileSync(join(ordnerTools, d), join(wurzel, 'tools', d))
  symlinkSync(join(repo, 'pipeline'), join(wurzel, 'pipeline'), 'dir')
  symlinkSync(join(repo, 'node_modules'), join(wurzel, 'node_modules'), 'dir')
  writeFileSync(join(wurzel, 'data', 'dub-confirmed.yaml'), `${BELEGE.map(yamlZeile).join('\n')}\n`)
  writeFileSync(join(wurzel, 'data', 'prime-zugeordnet.json'), JSON.stringify(ZUGEORDNET))
  writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(TITEL))
  const lauf = (...args) => spawnSync(process.execPath, [join(wurzel, 'tools', 'kanal-nachmessung-vergleich.mjs'), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel } })

  // 1. Summen (Stichtag der Vorgabe 2026-10-13).
  let r = lauf()
  assert.equal(r.status, 0, r.stderr)
  const SUMMEN = [
    'Kanal-Ja-Belege: 9 Adressen, 8 Titel; davon vor Erweiterung 4.20.10 (bis 14.09.): 2',
    'Gegenprobe (gemeldete Folgen, undatiert): Deutsch 1 · nie Deutsch 1 · keine 7',
    'Neue Messung ab 2026-10-13: Ja 2 · Nein 1 · fehlt 6',
    'Abweichungen (alt Ja, neu Nein): 1 von 3 gemessenen (33 %)',
    'Ohne Gegenprobe mit Deutsch: 7 Titel, davon auf der Prüfliste 5, ohne Prime-Weg im Bestand 2',
  ]
  assert.equal(r.stdout, `${SUMMEN.join('\n')}\n`)

  // 2. `--liste`: dazu je Adresse eine Zeile, nach Kennung sortiert; die Abweichung ist gekennzeichnet; der Name folgt de → en → romaji, sonst leer.
  r = lauf('--liste')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(
    r.stdout,
    `${[
      ...SUMMEN,
      '9000\tB0AAAAAAA0\talt Ja 2026-10-05\tneu fehlt\tGegenprobe keine\tNull',
      '9001\tB0AAAAAAA1\talt Ja 2026-09-01\tneu ja 2026-10-20\tGegenprobe keine\tEins DE',
      '9002\tB0AAAAAAA2\talt Ja 2026-10-01\tneu nein 2026-10-20\tGegenprobe ja\tTwo ABWEICHUNG',
      '9003\tB0AAAAAAA3\talt Ja 2026-09-05\tneu fehlt\tGegenprobe keine\tSan',
      '9004\tB0AAAAAAA4\talt Ja 2026-10-05\tneu fehlt\tGegenprobe nein\tVier',
      '9004\tB0AAAAAAAD\talt Ja 2026-10-06\tneu fehlt\tGegenprobe keine\tVier',
      '9005\tB0AAAAAAA5\talt Ja 2026-10-05\tneu fehlt\tGegenprobe keine\tFünf',
      '9006\tB0AAAAAAA6\talt Ja 2026-10-03\tneu ja 2026-10-20\tGegenprobe keine\tSechs',
      '9011\tB0AAAAAAB1\talt Ja 2026-09-20\tneu fehlt\tGegenprobe keine\t',
    ].join('\n')}\n`,
  )

  // 3. `--einreihen`: nur die Titel mit Prime-Weg und ohne Gegenprobe mit Deutsch, Vorrang 1 vor 2, sonst nach Kennung; keine Summen.
  r = lauf('--einreihen')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, `${[einreihZeile(9001, '2026-10-13', 1), einreihZeile(9003, '2026-10-13', 1), einreihZeile(9004, '2026-10-13', 1), einreihZeile(9000, '2026-10-13', 2), einreihZeile(9005, '2026-10-13', 2)].join('\n')}\n`)

  // 4. `--seit=`: ein früherer Stichtag macht die Belege ab diesem Tag zu Messungen, sie zählen nicht mehr als alt (9004, 9005 und 9006 entfallen; die Messung von 9003 am 05.10. zählt nun).
  r = lauf('--seit=2026-10-02')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(
    r.stdout,
    [
      'Kanal-Ja-Belege: 4 Adressen, 4 Titel; davon vor Erweiterung 4.20.10 (bis 14.09.): 2',
      'Gegenprobe (gemeldete Folgen, undatiert): Deutsch 1 · nie Deutsch 0 · keine 3',
      'Neue Messung ab 2026-10-02: Ja 1 · Nein 2 · fehlt 1',
      'Abweichungen (alt Ja, neu Nein): 2 von 3 gemessenen (67 %)',
      'Ohne Gegenprobe mit Deutsch: 3 Titel, davon auf der Prüfliste 2, ohne Prime-Weg im Bestand 1',
      '',
    ].join('\n'),
  )
  r = lauf('--einreihen', '--seit=2026-10-02')
  assert.equal(r.stdout, `${[einreihZeile(9001, '2026-10-02', 1), einreihZeile(9003, '2026-10-02', 1)].join('\n')}\n`, 'der Stichtag steht in jeder Zeile')

  // 5. Stichtag nach allen Messungen: nichts gemessen, „0 von 0“ ohne Teilung durch null.
  // (Die Messungen vom 20.10. sind bei diesem Stichtag selbst alte Belege; für 9001 ersetzt das neuere Datum den Vorerweiterungs-Beleg, darum nur noch einer vor 4.20.10.)
  r = lauf('--seit=2026-10-21')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(
    r.stdout,
    [
      'Kanal-Ja-Belege: 9 Adressen, 8 Titel; davon vor Erweiterung 4.20.10 (bis 14.09.): 1',
      'Gegenprobe (gemeldete Folgen, undatiert): Deutsch 1 · nie Deutsch 1 · keine 7',
      'Neue Messung ab 2026-10-21: Ja 0 · Nein 0 · fehlt 9',
      'Abweichungen (alt Ja, neu Nein): 0 von 0 gemessenen (0 %)',
      'Ohne Gegenprobe mit Deutsch: 7 Titel, davon auf der Prüfliste 5, ohne Prime-Weg im Bestand 2',
      '',
    ].join('\n'),
  )

  // 6. Die Titelliste darf auch ein reines Array sein (statt { titles }): dieselbe Ausgabe wie in Lauf 1.
  writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(TITEL.titles))
  r = lauf()
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, `${SUMMEN.join('\n')}\n`, 'Array-Form')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('kanal-nachmessung-vergleich.test: ok (Summen, --liste, --einreihen, --seit)')
