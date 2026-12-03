/**
 * Auslieferung des Bündels (Ausfall 03.12.2026): Vorversion bleibt, `immutable` steht nur an vorhandenen Dateien (nie an `/assets/*`),
 * die Probe erkennt 404, falschen Inhaltstyp und ein cachebares 404. Ohne Netz: die Probe bekommt eine Attrappe für den Abruf.
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
console.log('worker-dist-vorbereiten: Alles grün')
