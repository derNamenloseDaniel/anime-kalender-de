/**
 * Test für tools/apple-tonspur-gegenprobe.mjs (Gegenprobe der Film-Belege „DE ✓“ gegen die Tonspurzeile in Apples HTML). Das Werkzeug liest die
 * Wurzel aus dem eigenen Ort und ruft `fetch` auf: der Test kopiert es in eine Wegwerf-Wurzel (`tools/` und `public/data/titles.json` dort) und
 * ersetzt `fetch` per `--import` durch eine Attrappe aus einer Antworttabelle. Kein Netz; die Attrappe schreibt jede angefragte Adresse samt
 * Sprachkopf auf stderr. Fixture: erfundene Filme.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ORIGINAL = new URL('./apple-tonspur-gegenprobe.mjs', import.meta.url).pathname

const ATTRAPPE = `
const tabelle = JSON.parse(process.env.AK_ANTWORTEN)
globalThis.fetch = async (url, opt) => {
  process.stderr.write('FETCH ' + url + ' ' + opt?.headers?.['Accept-Language'] + '\\n')
  const a = tabelle[url]
  if (!a) throw new Error('unerwartete Adresse ' + url)
  if (a === 'wurf') throw new Error('Netz weg')
  return { ok: a.status === 200, status: a.status, text: async () => a.body ?? '' }
}
`
const seite = (...zeilen) => zeilen.map((z) => `<p>x</p> HTML_TAG_START -->${z}<!-- HTML_TAG_END <p>y</p>`).join('\n')
const A = (name) => `https://tv.apple.com/de/movie/${name}`
const link = (name, dub = true, titel = 'Apple TV') => ({ name: titel, url: `${A(name)}?l=de`, dubRanges: [{ dub }] })

const titles = [
  { id: 1, format: 'MOVIE', titleDe: 'Film Eins', watchLinks: [link('eins')] },
  { id: 2, format: 'MOVIE', titleEn: 'Film Zwei und ein sehr langer Titel mit mehr als vierzig Zeichen', watchLinks: [link('zwei')] },
  { id: 3, format: 'MOVIE', titleDe: 'Film Drei', watchLinks: [link('drei', true, 'Apple TV+')] },
  { id: 4, format: 'MOVIE', watchLinks: [link('vier')] }, // weder titleDe noch titleEn: die Kennung steht im Text
  { id: 5, format: 'MOVIE', titleDe: 'Film Fünf', watchLinks: [link('fuenf')] },
  { id: 6, format: 'TV', titleDe: 'Serie', watchLinks: [link('serie')] }, // kein Film
  { id: 7, format: 'MOVIE', titleDe: 'Anderer Anbieter', watchLinks: [{ ...link('netflix'), name: 'Netflix' }] },
  { id: 8, format: 'MOVIE', titleDe: 'Ohne Synchron', watchLinks: [link('ohne', false)] },
  { id: 9, format: 'MOVIE', titleDe: 'Ohne Bereiche', watchLinks: [{ name: 'Apple TV', url: A('bereiche') }] },
  { id: 10, format: 'MOVIE', titleDe: 'Ohne Links' },
]
const antworten = {
  [A('eins')]: { status: 200, body: seite('Ein Film über Schwerter', 'Deutsch (Deutschland) (AAC), Japanisch (Japan) (AAC)') },
  [A('zwei')]: { status: 200, body: seite('Beschreibung, in der Deutsch vorkommt', 'Japanisch (Japan) (AAC), Englisch (Dolby 5.1)') },
  [A('drei')]: { status: 404 },
  [A('vier')]: { status: 200, body: seite('Nur ein Klappentext ohne Tonformat, Deutsch erwähnt') },
  [A('fuenf')]: 'wurf',
}

function lauf(args) {
  const wurzel = mkdtempSync(join(tmpdir(), 'apple-tonspur-'))
  try {
    mkdirSync(join(wurzel, 'tools'))
    mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
    copyFileSync(ORIGINAL, join(wurzel, 'tools', 'apple-tonspur-gegenprobe.mjs'))
    writeFileSync(join(wurzel, 'attrappe.mjs'), ATTRAPPE)
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify({ titles }))
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(wurzel, 'attrappe.mjs')).href, join(wurzel, 'tools', 'apple-tonspur-gegenprobe.mjs'), ...args], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
      env: { ...process.env, AK_ANTWORTEN: JSON.stringify(antworten) },
    })
    return { status: r.status, aus: r.stdout, abrufe: r.stderr.split('\n').filter((z) => z.startsWith('FETCH ')) }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

// Alle fünf Apple-Filme mit Synchron-Beleg (Standardanzahl 30 deckt sie ab); Abruf ohne Abfrageteil und mit deutschem Sprachkopf.
const voll = lauf([])
assert.equal(voll.status, 0)
assert.deepEqual(voll.abrufe, ['eins', 'zwei', 'drei', 'vier', 'fuenf'].map((n) => `FETCH ${A(n)} de-DE`), 'nur Filme mit Apple-Beleg und Synchron, ohne ?-Teil')
assert.equal(
  voll.aus,
  [
    '5 Apple-TV-Belege, 5 werden geprüft.',
    '',
    '  ✕  2 Film Zwei und ein sehr langer Titel mit  — Apple nennt: Japanisch (Japan) (AAC), Englisch (Dolby 5.1)',
    '  ?  3 Film Drei — HTTP 404',
    '  ?  4 4 — keine Sprachliste gefunden',
    '  ?  5 Film Fünf — Error: Netz weg',
    '',
    'bestätigt 1 · widersprochen 1 · ohne Auskunft 3',
    'Jeder Widerspruch gehört einzeln angesehen, bevor die Regel bleibt.',
    '',
  ].join('\n'),
)

// Stichprobe gleichmäßig über den Bestand: Anzahl 2 von 5 → Schritt 2 → erster und dritter Beleg, nicht die ersten beiden.
const stich = lauf(['2'])
assert.deepEqual(stich.abrufe, [`FETCH ${A('eins')} de-DE`, `FETCH ${A('drei')} de-DE`])
assert.match(stich.aus, /^5 Apple-TV-Belege, 2 werden geprüft\.\n/)
assert.match(stich.aus, /bestätigt 1 · widersprochen 0 · ohne Auskunft 1\n$/, 'ohne Widerspruch fehlt der Hinweis')
console.log('apple-tonspur-gegenprobe.test: ok')
