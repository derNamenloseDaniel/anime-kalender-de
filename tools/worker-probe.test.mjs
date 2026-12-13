/**
 * Probe nach dem Worker-Deploy (`tools/worker-probe.mjs`): jede Entscheidung einzeln, ohne Netz.
 * Der Abruf ist eine Attrappe (`holen`); der Aufruf ohne Ordner läuft als Kindprozess und kommt nie ans Netz.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buendelPfade, durchgang, mitWiederholung, urteilBuendel, urteilFehlpfad } from './worker-probe.mjs'

// --- buendelPfade: nur Modul-Skripte mit src unter /assets/
const html = [
  '<script type="module" crossorigin src="/assets/a.js"></script>',
  '<script src="/assets/b.js"></script>',
  '<script type="module" src="/lokal/c.js"></script>',
  '<script src="/assets/d.js" type="module"></script>',
  '<script type="module">import("/assets/e.js")</script>',
  '<scripts type="module" src="/assets/f.js"></scripts>',
  '<link rel="modulepreload" href="/assets/g.js">',
].join('\n')
assert.deepEqual(buendelPfade(html), ['/assets/a.js', '/assets/d.js'], 'nur Modul-Skripte mit src unter /assets/, in Reihenfolge, auch bei vertauschten Attributen')
assert.deepEqual(buendelPfade(''), [], 'leeres HTML: nichts')
assert.deepEqual(buendelPfade('<script type="module" src="/assets/x.js"></script><script type="module" src="/assets/y.js"></script>'), ['/assets/x.js', '/assets/y.js'], 'zwei Bündel in einer Zeile')

// --- urteilBuendel
assert.equal(urteilBuendel('/assets/a.js', 200, 'text/javascript'), '', 'gesund')
assert.equal(urteilBuendel('/assets/a.js', 200, 'application/javascript; charset=utf-8'), '', 'application/javascript zählt')
assert.match(urteilBuendel('/assets/a.js', 404, 'text/javascript'), /^\/assets\/a\.js: Status 404 statt 200$/, 'Status 404 trotz JavaScript-Typ')
assert.match(urteilBuendel('/assets/a.js', 201, 'text/javascript'), /Status 201 statt 200/, 'nur genau 200 zählt')
assert.match(urteilBuendel('/assets/a.js', 200, 'text/html'), /Inhaltstyp „text\/html“ statt JavaScript/, 'HTML-Rückfall statt Skript')
assert.match(urteilBuendel('/assets/a.js', 200, undefined), /statt JavaScript/, 'fehlender Inhaltstyp fällt auf')
assert.match(urteilBuendel('/assets/a.js', 200, null), /statt JavaScript/, 'Inhaltstyp null fällt auf')
assert.match(urteilBuendel('/assets/a.js', 500, 'text/html'), /Status 500/, 'der Status gilt vor dem Typ')

// --- urteilFehlpfad
assert.equal(urteilFehlpfad(404, 'public, max-age=0'), '', 'gesund')
assert.equal(urteilFehlpfad(404, null), '', 'ohne Cache-Control gesund')
assert.equal(urteilFehlpfad(404, undefined), '', 'Cache-Control undefined gesund')
assert.match(urteilFehlpfad(404, 'public, max-age=31536000, IMMUTABLE'), /bleibt ein Jahr im Cache/, 'immutable, auch groß geschrieben')
assert.match(urteilFehlpfad(200, 'public, max-age=0'), /Status 200 statt 404 \(Rückfall-Seite\?\)/, '200 für Fehlpfad: Rückfall-Seite')
assert.match(urteilFehlpfad(410, ''), /Status 410 statt 404/, 'nur genau 404 zählt')
assert.match(urteilFehlpfad(200, 'immutable'), /Status 200/, 'der Status gilt vor immutable')

// --- durchgang
const htmlLive = '<script type="module" src="/assets/neu.js"></script><script type="module" src="/assets/zwei.js"></script>'
const attrappe = ({ wurzel = { status: 200, art: 'text/html', text: htmlLive }, fehlpfad = { status: 404, art: 'text/html', cache: 'public, max-age=0' }, sonst = {} } = {}) => {
  const aufrufe = []
  const holen = async (pfad) => {
    aufrufe.push(pfad)
    if (pfad === '/') return wurzel
    if (pfad.startsWith('/assets/probe-nicht-vorhanden-')) return fehlpfad
    return { status: 200, art: 'text/javascript', ...sonst[pfad] }
  }
  return { holen, aufrufe }
}
const beide = ['/assets/neu.js', '/assets/zwei.js']

{
  const a = attrappe()
  assert.deepEqual(await durchgang(a.holen, beide), [], 'gesunder Stand: keine Befunde')
  assert.equal(a.aufrufe.filter((p) => p === '/assets/neu.js').length, 1, 'gleiches Bündel aus dist und Live nur einmal abgerufen')
  assert.equal(a.aufrufe.filter((p) => p.startsWith('/assets/probe-nicht-vorhanden-')).length, 1, 'Fehlpfad genau einmal')
  assert.ok(a.aufrufe.at(-1).endsWith('.js') && a.aufrufe.at(-1).startsWith('/assets/probe-nicht-vorhanden-'), 'Fehlpfad als letzter Abruf, JavaScript-Endung')
}
{
  // dist nennt ein Bündel, das live fehlt: wird trotzdem geprüft
  const a = attrappe({ sonst: { '/assets/alt.js': { status: 404, art: 'text/html' } } })
  const b = await durchgang(a.holen, ['/assets/alt.js', '/assets/neu.js'])
  assert.deepEqual(b, ['/assets/alt.js: Status 404 statt 200'], 'Bündel nur aus dist: geprüft, genau ein Befund')
}
{
  // Live nennt ein Bündel, das dist nicht kennt: wird ebenfalls geprüft
  const a = attrappe({ sonst: { '/assets/zwei.js': { art: 'text/html' } } })
  const b = await durchgang(a.holen, ['/assets/neu.js'])
  assert.equal(b.length, 1, 'Bündel nur live: geprüft, genau ein Befund')
  assert.match(b[0], /^\/assets\/zwei\.js: Inhaltstyp/, 'Befund nennt das Live-Bündel')
}
{
  const a = attrappe({ sonst: { '/assets/neu.js': { status: 404 }, '/assets/zwei.js': { art: 'text/html' } } })
  assert.equal((await durchgang(a.holen, beide)).length, 2, 'zwei kaputte Bündel: zwei Befunde')
}
{
  const a = attrappe({ wurzel: { status: 200, art: 'text/html', text: '<html></html>' } })
  const b = await durchgang(a.holen, beide)
  assert.deepEqual(b, ['Haupt-HTML der Domain nennt kein Modul-Skript unter /assets/'], 'Live-HTML ohne Bündel: genau dieser Befund')
}
{
  const a = attrappe({ wurzel: { status: 200, art: 'text/html' } })
  assert.match((await durchgang(a.holen, beide)).join(), /Haupt-HTML der Domain nennt kein Modul-Skript/, 'Antwort ohne text: kein Absturz, Befund')
}
{
  const a = attrappe()
  const b = await durchgang(a.holen, [])
  assert.deepEqual(b, ['dist/index.html nennt kein Modul-Skript unter /assets/'], 'dist ohne Bündel: genau dieser Befund')
}
{
  const a = attrappe({ fehlpfad: { status: 200, art: 'text/html', cache: 'public, max-age=0' } })
  const b = await durchgang(a.holen, beide)
  assert.equal(b.length, 1, 'Rückfall-Seite statt 404: ein Befund')
  assert.match(b[0], /^Fehlpfad: Status 200 statt 404/)
}
{
  const a = attrappe({ fehlpfad: { status: 404, art: 'text/html', cache: 'public, max-age=31536000, immutable' } })
  assert.match((await durchgang(a.holen, beide)).join(), /bleibt ein Jahr im Cache/, 'cachebares 404: ein Befund')
}
{
  const a = attrappe({ wurzel: { status: 200, art: 'text/html', text: '<html></html>' }, fehlpfad: { status: 200 }, sonst: { '/assets/neu.js': { status: 500 } } })
  assert.equal((await durchgang(a.holen, beide)).length, 3, 'Live-HTML ohne Bündel + Bündel 500 + Rückfall: drei Befunde, nichts geht verloren')
}

// --- mitWiederholung
const logAlt = console.log
const log = []
console.log = (...x) => log.push(x.join(' '))
try {
  {
    const a = attrappe()
    log.length = 0
    assert.deepEqual(await mitWiederholung(a.holen, beide, 3, 0), [], 'gesund beim ersten Versuch')
    assert.equal(a.aufrufe.filter((p) => p === '/').length, 1, 'ohne Befund nur ein Durchgang')
    assert.equal(log.length, 0, 'ohne Befund keine Meldung')
  }
  {
    let n = 0
    const a = attrappe()
    const holen = async (p) => (p === '/' && ++n < 3 ? { status: 500, text: '' } : a.holen(p))
    log.length = 0
    assert.deepEqual(await mitWiederholung(holen, beide, 6, 0), [], 'zwei Fehlversuche, dritter gesund: grün')
    assert.equal(log.length, 2, 'je Fehlversuch eine Meldung')
    assert.match(log[0], /^\[worker-probe\] Versuch 1\/6: /, 'Meldung nennt Versuch und Gesamtzahl')
    assert.match(log[1], /Versuch 2\/6/)
  }
  {
    const a = attrappe({ sonst: { '/assets/neu.js': { status: 404 } } })
    log.length = 0
    const b = await mitWiederholung(a.holen, beide, 3, 0)
    assert.deepEqual(b, ['/assets/neu.js: Status 404 statt 200'], 'dauerhaft rot: letzter Befund kommt zurück')
    assert.equal(a.aufrufe.filter((p) => p === '/').length, 3, 'genau so viele Durchgänge wie Versuche')
    assert.equal(log.length, 3, 'jeder Fehlversuch meldet sich, auch der letzte')
  }
  {
    const b = await mitWiederholung(async () => { throw new Error('Netz weg') }, beide, 2, 0)
    assert.deepEqual(b, ['Abruf gescheitert: Netz weg'], 'Ausnahme beim Abruf wird Befund, kein Absturz')
  }
  {
    // Nach dem letzten Versuch wird nicht mehr gewartet (sonst hängt die rote Probe sinnlos).
    const rot = attrappe({ sonst: { '/assets/neu.js': { status: 404 } } })
    const t0 = Date.now() // uhr-echt: misst die Pause der Wiederholung
    await mitWiederholung(rot.holen, beide, 1, 400)
    assert.ok(Date.now() - t0 < 300, 'ein Versuch: keine Pause danach') // uhr-echt: misst die Pause der Wiederholung
    const t1 = Date.now() // uhr-echt: misst die Pause der Wiederholung
    await mitWiederholung(rot.holen, beide, 2, 400)
    assert.ok(Date.now() - t1 >= 380, 'zwischen zwei Versuchen wird gewartet') // uhr-echt: misst die Pause der Wiederholung
  }
} finally {
  console.log = logAlt
}

// --- Aufruf ohne Ordner: Hinweis und Exit 2, kein Netz
const k = spawnSync(process.execPath, [fileURLToPath(new URL('./worker-probe.mjs', import.meta.url))], { encoding: 'utf8', timeout: 20_000 })
assert.equal(k.status, 2, 'ohne <dist>: Exit 2')
assert.match(k.stderr, /Aufruf: node tools\/worker-probe\.mjs <dist>/, 'Aufrufhinweis auf stderr')

console.log('worker-probe: Alles grün')
