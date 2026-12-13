/**
 * Auslieferung des Bündels (Ausfall 03.12.2026): Vorversion bleibt, `immutable` steht nur an vorhandenen Dateien (nie an `/assets/*`),
 * die Probe erkennt 404, falschen Inhaltstyp und ein cachebares 404. Ohne Netz: die Probe bekommt eine Attrappe für den Abruf.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REGEL_GRENZE, headersMitDateiRegeln, vorbereiten } from './worker-dist-vorbereiten.mjs'
import { buendelPfade, durchgang, urteilFehlpfad } from './worker-probe.mjs'

const wurzel = mkdtempSync(join(tmpdir(), 'worker-dist-'))
const dist = join(wurzel, 'dist')
const alt = join(wurzel, 'alt')
const neu = join(wurzel, 'neu')
mkdirSync(join(dist, 'assets'), { recursive: true })
mkdirSync(alt)
writeFileSync(join(dist, 'assets', 'index-NEU.js'), 'neu')
writeFileSync(join(dist, 'assets', 'stil-NEU.css'), 'neu')
writeFileSync(join(alt, 'index-ALT.js'), 'alt')
writeFileSync(join(alt, 'stil-NEU.css'), 'doppelt, darf das neue nicht überschreiben')
const kopf = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
writeFileSync(join(dist, '_headers'), `${kopf}\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`)

const r = vorbereiten(dist, alt, neu)
assert.deepEqual([r.eigene, r.geerbt], [2, 1], 'zwei eigene, eine geerbte Datei')
assert.deepEqual(readdirSync(join(dist, 'assets')).sort(), ['index-ALT.js', 'index-NEU.js', 'stil-NEU.css'], 'Vorversion liegt im dist')
assert.equal(readFileSync(join(dist, 'assets', 'stil-NEU.css'), 'utf8'), 'neu', 'das neue überschreibt nie')
assert.deepEqual(readdirSync(neu).sort(), ['index-NEU.js', 'stil-NEU.css'], 'gemerkt werden nur die eigenen (kein Wachstum über eine Version)')

const headers = readFileSync(join(dist, '_headers'), 'utf8')
assert.ok(!/^\/assets\/\*/m.test(headers), 'keine Sammelregel /assets/* mehr')
for (const n of ['index-ALT.js', 'index-NEU.js', 'stil-NEU.css']) assert.match(headers, new RegExp(`^/assets/${n.replace('.', '\\.')}\\n  Cache-Control: public, max-age=31536000, immutable$`, 'm'), `${n}: Regel`)
assert.match(headers, /^\/data\/\*\n {2}Access-Control-Allow-Origin/m, 'andere Regeln bleiben')
assert.equal(r.warnung, '', 'keine Warnung')

// Kein Vorversions-Ordner (erster Lauf, Cache verfallen): nichts geerbt, kein Fehler.
assert.equal(vorbereiten(dist, join(wurzel, 'gibt-es-nicht'), neu).geerbt, 0, 'ohne Vorversion kein Fehler')

// Über der Regelgrenze: Rückfall auf die Sammelregel, mit Warnung.
const viele = Array.from({ length: REGEL_GRENZE + 1 }, (_, i) => `a-${i}.js`)
const rueckfall = headersMitDateiRegeln(kopf, viele)
assert.match(rueckfall.text, /^\/assets\/\*$/m, 'Rückfall: Sammelregel')
assert.match(rueckfall.warnung, /Grenze/, 'Rückfall meldet sich')
// Sonderzeichen im Namen bekommen keine Regel (Platzhalter in `_headers`).
assert.ok(!headersMitDateiRegeln(kopf, ['a*b.js']).text.includes('a*b'), 'Name mit * ohne Regel')

// Probe
const html = '<link rel="modulepreload" href="/assets/x.js"><script type="module" crossorigin src="/assets/index-NEU.js"></script><script>1</script>'
assert.deepEqual(buendelPfade(html), ['/assets/index-NEU.js'], 'Bündelpfad aus dem HTML')
assert.equal(urteilFehlpfad(404, 'public, max-age=0'), '')
assert.match(urteilFehlpfad(404, 'public, max-age=31536000, immutable'), /Jahr/, 'cachebares 404 fällt auf')
assert.match(urteilFehlpfad(200, ''), /404/, 'Rückfall mit 200 fällt auf')

const live = (abweichung = {}) => async (pfad) => {
  if (pfad === '/') return { status: 200, art: 'text/html', text: html }
  if (pfad.startsWith('/assets/probe-')) return { status: 404, art: 'text/html', cache: 'public, max-age=0' }
  return { status: 200, art: 'text/javascript', ...abweichung[pfad] }
}
assert.deepEqual(await durchgang(live(), ['/assets/index-NEU.js']), [], 'gesunder Stand: keine Befunde')
const fehlt = await durchgang(live({ '/assets/index-NEU.js': { status: 404, art: 'text/html' } }), ['/assets/index-NEU.js'])
assert.match(fehlt.join(), /404 statt 200/, 'fehlendes Bündel: rot')
const falsch = await durchgang(live({ '/assets/index-NEU.js': { art: 'text/html' } }), ['/assets/index-NEU.js'])
assert.match(falsch.join(), /statt JavaScript/, 'HTML statt Skript: rot')
assert.ok(existsSync(join(dist, '_headers')))

// --- Ergänzung (Mutationsliste worker-dist-vorbereiten): Grenzen, Reihenfolge, Randfälle, Aufruf als Programm ---
const SAMMEL = 'Cache-Control: public, max-age=31536000, immutable'
const eigenerKopf = '/data/*\n  X-A: 1\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/assets/*.map\n  X-B: 2\n'
assert.equal(REGEL_GRENZE, 95, 'Regelgrenze von Workers Static Assets (mit Luft zu 100)')

// Ordnung, Schluss-Zeilenende, Sonderzeichen: Warnung mit Zahl; ähnlich benannte Regel (/assets/*.map) bleibt, nur die Sammelregel fällt weg
const klein = headersMitDateiRegeln(eigenerKopf, ['b.js', 'a.js', 'x*y.js'])
assert.ok(klein.text.indexOf('/assets/a.js\n') < klein.text.indexOf('/assets/b.js\n'), 'Regeln alphabetisch (a vor b), auch wenn die Namen umgekehrt kommen')
assert.ok(klein.text.endsWith(`${SAMMEL}\n`) && !klein.text.endsWith('\n\n'), 'genau ein Zeilenende am Schluss')
assert.match(klein.text, /^\/assets\/\*\.map\n {2}X-B: 2$/m, 'Regel /assets/*.map bleibt (nur /assets/* ganz fällt weg)')
assert.ok(!/^\/assets\/\*\n/m.test(klein.text), 'Sammelregel weg')
assert.ok(!klein.text.includes('x*y'), 'Name mit * ohne Regel')
assert.equal(klein.warnung, '1 Dateiname(n) mit Sonderzeichen ohne Regel', 'Warnung zählt die Namen ohne Regel')
assert.equal(headersMitDateiRegeln('', ['a.js']).text, `/assets/a.js\n  ${SAMMEL}\n`, 'ohne Kopf: genau die eine Regel, kein Leerblock davor')
assert.equal(headersMitDateiRegeln('', ['a.js', 'b.js']).warnung, '', 'ohne Sonderzeichen keine Warnung')

// Regelgrenze genau: der Kopf hat zwei Blöcke (/data/*, /assets/*.map), 93 Dateien = 95 Regeln gehen noch, 94 = 96 nicht
const namenZahl = (n) => Array.from({ length: n }, (_, i) => `a-${i}.js`)
const amGrenze = headersMitDateiRegeln(eigenerKopf, namenZahl(93))
assert.equal(amGrenze.warnung, '', '95 Regeln: noch Einzelregeln, keine Warnung')
assert.ok(amGrenze.text.includes('/assets/a-92.js\n'), '95 Regeln: Einzelregel der letzten Datei steht drin')
const ueber = headersMitDateiRegeln(eigenerKopf, namenZahl(94))
assert.match(ueber.warnung, /^96 Regeln \(Grenze 95\): Sammelregel/, '96 Regeln: Rückfall mit der echten Regelzahl')
assert.equal(ueber.text.match(/^\/assets\/\*\n/gm).length, 1, 'Rückfall: genau eine Sammelregel')
assert.ok(ueber.text.includes(`/assets/*\n  ${SAMMEL}\n`), 'Rückfall: Sammelregel mit immutable')
assert.ok(ueber.text.includes('/data/*\n  X-A: 1') && ueber.text.includes('/assets/*.map\n  X-B: 2'), 'Rückfall behält die übrigen Regeln des Kopfs')
assert.ok(!ueber.text.includes('/assets/a-0.js'), 'Rückfall: keine Einzelregeln')

// Dateisystem: Unterordner zählen nicht, fehlender assets-Ordner, Merker-Ordner wird neu angelegt, fehlende _headers
const w2 = join(wurzel, 'zwei')
const dist2 = join(w2, 'dist')
const alt2 = join(w2, 'alt')
const neu2 = join(w2, 'neu')
mkdirSync(alt2, { recursive: true })
mkdirSync(join(alt2, 'unterordner-alt'))
writeFileSync(join(alt2, 'alt-1.js'), 'alt')
mkdirSync(neu2)
writeFileSync(join(neu2, 'verwaist.js'), 'von einem früheren Lauf')
const r2 = vorbereiten(dist2, alt2, neu2)
assert.deepEqual([r2.eigene, r2.geerbt], [0, 1], 'kein dist/assets: nichts Eigenes, die Vorversion kommt trotzdem; Unterordner der Vorversion zählt nicht')
assert.deepEqual(readdirSync(join(dist2, 'assets')), ['alt-1.js'], 'dist/assets wird angelegt und gefüllt')
assert.deepEqual(readdirSync(neu2), [], 'Merker-Ordner enthält nach dem Lauf nur die eigenen Assets (hier keine), nichts Verwaistes')
assert.equal(readFileSync(join(dist2, '_headers'), 'utf8'), `/assets/alt-1.js\n  ${SAMMEL}\n`, 'ohne vorhandene _headers entsteht eine mit der einen Regel')
mkdirSync(join(dist2, 'assets', 'unterordner-neu'))
assert.equal(vorbereiten(dist2, alt2, neu2).eigene, 1, 'Unterordner in dist/assets zählt nicht als Asset (nur alt-1.js)')
writeFileSync(join(dist2, 'assets', 'a b.js'), 'x')
assert.match(vorbereiten(dist2, alt2, neu2).warnung, /^1 Dateiname\(n\) mit Sonderzeichen/, 'vorbereiten reicht die Warnung durch')

// Aufruf als Programm (nur lokale Dateien, kein Netz)
const SKRIPT = fileURLToPath(new URL('./worker-dist-vorbereiten.mjs', import.meta.url))
const lauf = (...args) => spawnSync(process.execPath, [SKRIPT, ...args], { encoding: 'utf8', timeout: 60000 })
const w3 = join(wurzel, 'drei')
mkdirSync(join(w3, 'dist', 'assets'), { recursive: true })
mkdirSync(join(w3, 'alt'))
for (const n of ['e1.js', 'e2.js']) writeFileSync(join(w3, 'dist', 'assets', n), 'x')
writeFileSync(join(w3, 'alt', 'g1.js'), 'x')
const ok = lauf(join(w3, 'dist'), join(w3, 'alt'), join(w3, 'neu'))
assert.equal(ok.status, 0, ok.stderr)
assert.ok(ok.stdout.includes('[worker-dist] 2 eigene Assets, 1 aus der Vorversion behalten\n'), `Zählzeile: ${ok.stdout}`)
assert.ok(!ok.stdout.includes('::warning::'), 'ohne Sonderzeichen keine Warnzeile')
writeFileSync(join(w3, 'dist', 'assets', 'x y.js'), 'x')
const warn = lauf(join(w3, 'dist'), join(w3, 'alt'), join(w3, 'neu'))
assert.match(warn.stdout, /::warning::\[worker-dist\] 1 Dateiname\(n\) mit Sonderzeichen/, 'Warnzeile für den Workflow')
for (const args of [[], [join(w3, 'dist')], [join(w3, 'dist'), join(w3, 'alt')], [join(w3, 'dist'), '', join(w3, 'neu')], ['', join(w3, 'alt'), join(w3, 'neu')]]) {
  const f = lauf(...args)
  assert.equal(f.status, 2, `Aufruf mit ${args.length} Argument(en) (eines leer?): Exit 2, war ${f.status}`)
  assert.match(f.stderr, /Aufruf: node tools\/worker-dist-vorbereiten\.mjs <dist> <alt> <neu>/, 'Aufrufhinweis')
}
rmSync(wurzel, { recursive: true, force: true })
console.log('worker-dist-vorbereiten: Alles grün')
