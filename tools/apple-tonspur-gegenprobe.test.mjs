/**
 * Test für tools/apple-tonspur-gegenprobe.mjs (Gegenprobe der Film-Belege „DE ✓“ gegen die Tonspurzeile in Apples HTML). Das Werkzeug liest die
 * Wurzel aus dem eigenen Ort und ruft `fetch` auf: der Test kopiert es in eine Wegwerf-Wurzel (`tools/` und `public/data/titles.json` dort) und
 * ersetzt `fetch` per `--import` durch eine Attrappe aus einer Antworttabelle. Kein Netz; die Attrappe schreibt jede angefragte Adresse samt
 * Sprach- und Browserkopf auf stderr. Fixture: erfundene Filme. Die Wartezeit zwischen zwei Abrufen (Höflichkeit gegenüber dem Host) wird als
 * Untergrenze der Laufzeit geprüft.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const ORIGINAL = fileURLToPath(new URL('./apple-tonspur-gegenprobe.mjs', import.meta.url))

const ATTRAPPE = `
const tabelle = JSON.parse(process.env.AK_ANTWORTEN)
globalThis.fetch = async (url, opt) => {
  process.stderr.write('FETCH ' + url + ' ' + opt?.headers?.['Accept-Language'] + ' ' + String(opt?.headers?.['User-Agent']).slice(0, 11) + '\\n')
  const a = tabelle[url]
  if (!a) throw new Error('unerwartete Adresse ' + url)
  if (a.wurf) throw new Error(a.wurf)
  return { ok: a.status === 200, status: a.status, text: async () => a.body ?? '' }
}
`
const seite = (...zeilen) => zeilen.map((z) => `<p>x</p> HTML_TAG_START -->${z}<!-- HTML_TAG_END <p>y</p>`).join('\n')
const A = (name) => `https://tv.apple.com/de/movie/${name}`
const link = (name, dub = true, titel = 'Apple TV') => ({ name: titel, url: `${A(name)}?l=de`, dubRanges: [{ dub }] })
const lang = (kopf) => `${kopf} ${'x'.repeat(50)}` // länger als jede Kürzung im Werkzeug (40, 60, 70 Zeichen)

function lauf(titles, antworten, args = []) {
  const wurzel = mkdtempSync(join(tmpdir(), 'apple-tonspur-'))
  try {
    mkdirSync(join(wurzel, 'tools'))
    mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
    copyFileSync(ORIGINAL, join(wurzel, 'tools', 'apple-tonspur-gegenprobe.mjs'))
    writeFileSync(join(wurzel, 'attrappe.mjs'), ATTRAPPE)
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify({ titles }))
    const start = Date.now() // uhr-echt: gemessen wird die echte Pause zwischen den Abrufen
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(wurzel, 'attrappe.mjs')).href, join(wurzel, 'tools', 'apple-tonspur-gegenprobe.mjs'), ...args], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
      env: { ...process.env, AK_ANTWORTEN: JSON.stringify(antworten) },
    })
    return { status: r.status, aus: r.stdout, dauer: Date.now() - start, abrufe: r.stderr.split('\n').filter((z) => z.startsWith('FETCH ')) } // uhr-echt: Ende der Pausenmessung
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const LANG_TON = 'Japanisch (Japan) (AAC), Englisch (Vereinigte Staaten) (Dolby 5.1), Koreanisch (Korea) (AAC), Thai (Thailand) (AAC)'
const WURF = `Netz weg ${'y'.repeat(70)}`
const titles = [
  { id: 1, format: 'MOVIE', titleDe: 'Film Eins', watchLinks: [link('eins')] },
  { id: 2, format: 'MOVIE', titleEn: lang('Film Zwei'), watchLinks: [link('zwei')] },
  { id: 3, format: 'MOVIE', titleDe: lang('Film Drei'), titleEn: 'English Three', watchLinks: [link('drei', true, 'Apple TV+')] },
  { id: 4, format: 'MOVIE', watchLinks: [link('vier')] }, // weder titleDe noch titleEn: die Kennung steht im Text
  { id: 5, format: 'MOVIE', titleDe: lang('Film Fünf'), watchLinks: [link('fuenf')] },
  { id: 6, format: 'TV', titleDe: 'Serie', watchLinks: [link('serie')] }, // kein Film
  { id: 7, format: 'MOVIE', titleDe: 'Anderer Anbieter', watchLinks: [{ ...link('netflix'), name: 'Netflix' }] },
  { id: 8, format: 'MOVIE', titleDe: 'Ohne Synchron', watchLinks: [link('ohne', false)] },
  { id: 9, format: 'MOVIE', titleDe: 'Ohne Bereiche', watchLinks: [{ name: 'Apple TV', url: A('bereiche') }] },
  { id: 10, format: 'MOVIE', titleDe: 'Ohne Links' },
  { id: 11, format: 'MOVIE', titleDe: 'Kanal', watchLinks: [link('kanal', true, 'Amazon Apple TV Channel')] }, // Name beginnt nicht mit „Apple TV“
  { id: 12, format: 'MOVIE', titleDe: 'Klein', watchLinks: [link('klein', true, 'apple tv')] }, // Schreibweise egal
  { id: 13, format: 'MOVIE', titleDe: lang('Film Dreizehn'), watchLinks: [link('dreizehn')] }, // lange Titelzeile ohne Sprachliste
]
const antworten = {
  [A('eins')]: { status: 200, body: seite('Ein Film über Schwerter', 'Deutsch (Deutschland) (AAC), Japanisch (Japan) (AAC)') },
  [A('zwei')]: { status: 200, body: seite('Beschreibung, in der Deutsch vorkommt', LANG_TON) },
  [A('drei')]: { status: 404 },
  [A('vier')]: { status: 200, body: seite('Nur ein Klappentext ohne Tonformat, Deutsch erwähnt') },
  [A('fuenf')]: { wurf: WURF },
  [A('klein')]: { status: 200, body: seite('Deutsch (Deutschland) (Stereo)') },
  [A('dreizehn')]: { status: 200, body: seite('Nur Klappentext') },
}

// Alle sechs Belege (Standardanzahl 30 deckt sie ab); Abruf ohne ?-Teil, mit deutschem Sprach- und Browserkopf; zwischen den Abrufen wird gewartet.
const voll = lauf(titles, antworten)
assert.equal(voll.status, 0)
assert.deepEqual(voll.abrufe, ['eins', 'zwei', 'drei', 'vier', 'fuenf', 'klein', 'dreizehn'].map((n) => `FETCH ${A(n)} de-DE Mozilla/5.0`), 'nur Filme mit Apple-Beleg und Synchron, ohne ?-Teil')
assert.equal(
  voll.aus,
  [
    '7 Apple-TV-Belege, 7 werden geprüft.',
    '',
    `  ✕  2 ${lang('Film Zwei').slice(0, 40)} — Apple nennt: ${LANG_TON.slice(0, 70)}`,
    `  ?  3 ${lang('Film Drei').slice(0, 40)} — HTTP 404`,
    '  ?  4 4 — keine Sprachliste gefunden',
    `  ?  5 ${lang('Film Fünf').slice(0, 40)} — ${`Error: ${WURF}`.slice(0, 60)}`,
    `  ?  13 ${lang('Film Dreizehn').slice(0, 40)} — keine Sprachliste gefunden`,
    '',
    'bestätigt 2 · widersprochen 1 · ohne Auskunft 4',
    'Jeder Widerspruch gehört einzeln angesehen, bevor die Regel bleibt.',
    '',
  ].join('\n'),
)
assert.ok(voll.dauer >= 1100, `drei Proben mit Ergebnis, je 400 ms Pause (${voll.dauer} ms)`)

// Stichprobe gleichmäßig über den Bestand: Anzahl 2 von 7 → Schritt 3 → erster und vierter Beleg, nicht die ersten beiden.
const stich = lauf(titles, antworten, ['2'])
assert.deepEqual(stich.abrufe, [`FETCH ${A('eins')} de-DE Mozilla/5.0`, `FETCH ${A('vier')} de-DE Mozilla/5.0`])
assert.match(stich.aus, /^7 Apple-TV-Belege, 2 werden geprüft\.\n/)
assert.match(stich.aus, /bestätigt 1 · widersprochen 0 · ohne Auskunft 1\n$/, 'ohne Widerspruch fehlt der Hinweis')
// Anzahl 4 von 7 → Schritt 1 → die ersten vier (abgeschnitten, nicht alle sieben).
assert.equal(lauf(titles, antworten, ['4']).abrufe.length, 4)

// Tonformate der Sprachzeile: jedes zählt; Wörter, die nur ein Format enthalten, und Zeilen ohne Format nicht.
const einzeln = (zeile) => {
  const t = [{ id: 1, format: 'MOVIE', titleDe: 'F', watchLinks: [link('x')] }]
  return lauf(t, { [A('x')]: { status: 200, body: seite(zeile) } }).aus.split('\n').filter((z) => z.startsWith('bestätigt'))
}
for (const f of ['AAC', 'Dolby', 'DTS', 'Stereo', '5.1', 'Atmos']) assert.equal(einzeln(`Deutsch (Deutschland) (${f})`)[0], 'bestätigt 1 · widersprochen 0 · ohne Auskunft 0', `Format ${f}`)
assert.equal(einzeln('deutsch (deutschland) (AAC)')[0], 'bestätigt 1 · widersprochen 0 · ohne Auskunft 0', 'Schreibweise „deutsch“ zählt')
for (const kein of ['Deutsch (Deutschland)', 'Deutsch (DolbyX)', 'Deutsch (XDolby)', 'Deutsch (5x1)']) {
  assert.equal(einzeln(kein)[0], 'bestätigt 0 · widersprochen 0 · ohne Auskunft 1', `kein Tonformat: ${kein}`)
}
console.log('apple-tonspur-gegenprobe.test: ok')
