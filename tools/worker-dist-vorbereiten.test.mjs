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
import { MAX_GEERBT_BYTES, MAX_GEERBT_DATEIEN, REGEL_GRENZE, headersMitDateiRegeln, merkerMischen, vorbereiten } from './worker-dist-vorbereiten.mjs'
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
assert.deepEqual(readdirSync(neu).sort(), ['_gesehen.json', 'index-ALT.js', 'index-NEU.js', 'stil-NEU.css'], 'gemerkt werden eigene und behaltene samt Merker')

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
assert.deepEqual(readdirSync(neu2), ['_gesehen.json', 'alt-1.js'], 'Merker-Ordner enthält nach dem Lauf Behaltenes und Merker, nichts Verwaistes')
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
assert.ok(ok.stdout.includes('[worker-dist] 2 eigene Assets, 1 aus der Vorversion behalten (0 älter als 7 Tage verworfen, 0 über der Obergrenze verworfen, 0 ohne immutable-Regel)\n'), `Zählzeile: ${ok.stdout}`)
assert.ok(!ok.stdout.includes('::warning::'), 'ohne Sonderzeichen keine Warnzeile')
writeFileSync(join(w3, 'dist', 'assets', 'x y.js'), 'x')
const warn = lauf(join(w3, 'dist'), join(w3, 'alt'), join(w3, 'neu'))
assert.match(warn.stdout, /::warning::\[worker-dist\] 1 Dateiname\(n\) mit Sonderzeichen/, 'Warnzeile für den Workflow')
for (const args of [[], [join(w3, 'dist')], [join(w3, 'dist'), join(w3, 'alt')], [join(w3, 'dist'), '', join(w3, 'neu')], ['', join(w3, 'alt'), join(w3, 'neu')]]) {
  const f = lauf(...args)
  assert.equal(f.status, 2, `Aufruf mit ${args.length} Argument(en) (eines leer?): Exit 2, war ${f.status}`)
  assert.match(f.stderr, /Aufruf: node tools\/worker-dist-vorbereiten\.mjs <dist> <alt> <neu>/, 'Aufrufhinweis')
}
// --- Behalteregel (16.12.2026): sieben Tage ab „zuletzt aktuell“, Obergrenzen, derselbe Ordner als Speicher ---
const TAG = 24 * 60 * 60 * 1000
const T0 = Date.UTC(2026, 11, 16, 0, 0, 0)
/** Ein Deploy mit eigenen Assets `eigene` zur Zeit `jetzt`; `speicher` ist der Actions-Cache-Ordner (Wiederherstellen und Speichern am selben Pfad). */
function deploy(basis, speicher, eigene, jetzt, inhalt = 'x') {
  const dist = mkdtempSync(join(basis, 'd-'))
  mkdirSync(join(dist, 'assets'))
  for (const n of eigene) writeFileSync(join(dist, 'assets', n), inhalt)
  writeFileSync(join(dist, '_headers'), '/data/*\n  X-A: 1\n')
  const r = vorbereiten(dist, speicher, speicher, jetzt)
  return { r, assets: readdirSync(join(dist, 'assets')).sort(), headers: readFileSync(join(dist, '_headers'), 'utf8'), dist }
}
const w4 = join(wurzel, 'vier')
mkdirSync(w4)
const sp = join(w4, 'speicher')

// Fehlender Cache = erster Lauf: nur die eigenen, Merker entsteht, kein Fehler
const d1 = deploy(w4, sp, ['index-1.js', 'Dialog-1.js'], T0)
assert.deepEqual([d1.r.eigene, d1.r.geerbt], [2, 0], 'erster Lauf: nichts geerbt')
assert.deepEqual(JSON.parse(readFileSync(join(sp, '_gesehen.json'), 'utf8')), { 'index-1.js': T0, 'Dialog-1.js': T0 }, 'Merker: Name -> Zeit')

// Drei Deploys in Folge (7 Minuten Abstand): das Bündel von Deploy 1 ist nach Deploy 3 noch da, mit Regel und im Upload
const d2 = deploy(w4, sp, ['index-2.js', 'Dialog-1.js'], T0 + 3 * 60_000)
const d3 = deploy(w4, sp, ['index-3.js'], T0 + 7 * 60_000)
assert.ok(d3.assets.includes('Dialog-1.js') && d3.assets.includes('index-1.js') && d3.assets.includes('index-2.js'), `Bündel von Deploy 1 nach Deploy 3 noch da: ${d3.assets}`)
assert.match(d3.headers, /^\/assets\/Dialog-1\.js\n {2}Cache-Control: public, max-age=31536000, immutable$/m, 'Regel für behaltene Datei')
assert.equal(d3.r.geerbt, 3, 'drei behaltene')
assert.equal(d2.r.geerbt, 1, 'Deploy 2: index-1.js geerbt, Dialog-1.js ist wieder eigen')

// Zeitpunkt: Start ist „zuletzt aktuell“. Dialog-1.js war bis Deploy 2 aktuell; Deploy am 7. Tag nach Deploy 2 (+ eine Minute) lässt index-1.js (zuletzt T0) und Dialog-1.js fallen
const knapp = deploy(w4, sp, ['index-4.js'], T0 + 3 * 60_000 + 7 * TAG)
assert.ok(knapp.assets.includes('Dialog-1.js') && knapp.assets.includes('index-2.js'), 'genau 7 Tage nach dem Ersetzen: noch da (Grenze eingeschlossen)')
assert.ok(!knapp.assets.includes('index-1.js'), 'index-1.js (zuletzt T0, älter als 7 Tage): weg')
assert.equal(knapp.r.abgelaufen, 1, 'ein abgelaufenes gezählt')
const spaet = deploy(w4, sp, ['index-5.js'], T0 + 3 * 60_000 + 7 * TAG + 60_000)
assert.ok(!spaet.assets.includes('Dialog-1.js') && !spaet.assets.includes('index-2.js'), 'eine Minute über 7 Tage: weg')
assert.ok(!(JSON.parse(readFileSync(join(sp, '_gesehen.json'), 'utf8')))['Dialog-1.js'], 'auch aus dem Merker')
assert.ok(!readdirSync(sp).includes('Dialog-1.js'), 'und aus dem Speicher (kein Wachstum)')

// Ein unverändertes Bündel bleibt über Wochen, solange jeder Deploy es mitbringt
const w5 = join(wurzel, 'fuenf')
mkdirSync(w5)
const sp5 = join(w5, 'speicher')
for (let i = 0; i < 6; i++) deploy(w5, sp5, ['stabil.js'], T0 + i * 10 * TAG)
assert.ok(readdirSync(sp5).includes('stabil.js'), 'unverändert eigenes Bündel wird nie verworfen')

// Geerbte Dateien aus dem Altbestand ohne Merker zählen ab jetzt (kein Löschen beim Umstieg)
const w6 = join(wurzel, 'sechs')
mkdirSync(join(w6, 'speicher'), { recursive: true })
writeFileSync(join(w6, 'speicher', 'alt-ohne-merker.js'), 'x')
assert.ok(deploy(w6, join(w6, 'speicher'), ['n.js'], T0).assets.includes('alt-ohne-merker.js'), 'ohne Merker-Eintrag: behalten')

// Obergrenze Dateizahl: es bleiben die jüngsten, die ältesten fallen zuerst (hier 1501 Kandidaten mit ansteigender Zeit)
const w7 = join(wurzel, 'sieben')
const sp7 = join(w7, 'speicher')
mkdirSync(sp7, { recursive: true })
const viel = {}
for (let i = 0; i < MAX_GEERBT_DATEIEN + 1; i++) {
  writeFileSync(join(sp7, `b-${i}.js`), 'x')
  viel[`b-${i}.js`] = T0 + i * 1000
}
writeFileSync(join(sp7, '_gesehen.json'), JSON.stringify(viel))
const grenze = deploy(w7, sp7, ['neu.js'], T0 + 2 * 60_000 * 60)
assert.equal(grenze.r.geerbt, MAX_GEERBT_DATEIEN, 'genau die Obergrenze an geerbten Dateien')
assert.equal(grenze.r.ueberGrenze, 1, 'eine über der Grenze verworfen')
assert.ok(!grenze.assets.includes('b-0.js') && grenze.assets.includes(`b-${MAX_GEERBT_DATEIEN}.js`), 'die älteste fällt, die jüngste bleibt')
assert.ok(grenze.r.ohneRegel > 0 && !/^\/assets\/\*$/m.test(grenze.headers), 'Regelgrenze: überzählige ohne Regel, nie die Sammelregel')
assert.equal(grenze.headers.match(/^\/assets\/\S+$/gm).length + 1, REGEL_GRENZE, 'Einzelregeln füllen die Regelgrenze genau (95 - 1 fremder Block)')
assert.match(grenze.headers, /^\/assets\/neu\.js$/m, 'die eigene Datei hat immer eine Regel')
assert.equal(grenze.r.warnung, '', 'keine Warnung, die Grenze wird eingehalten statt gerissen')

// Obergrenze Größe: 150 MiB nicht überschreiten (hier: eine große behaltene Datei über der Grenze wird nicht übernommen, kleinere dahinter schon)
assert.equal(MAX_GEERBT_BYTES, 150 * 1024 * 1024, 'Größengrenze')
const w8 = join(wurzel, 'acht')
const sp8 = join(w8, 'speicher')
mkdirSync(sp8, { recursive: true })
writeFileSync(join(sp8, 'gross.js'), Buffer.alloc(MAX_GEERBT_BYTES + 1))
writeFileSync(join(sp8, 'klein.js'), 'x')
writeFileSync(join(sp8, '_gesehen.json'), JSON.stringify({ 'gross.js': T0, 'klein.js': T0 - 1000 }))
const gross = deploy(w8, sp8, ['n.js'], T0 + 60_000)
assert.ok(!gross.assets.includes('gross.js'), 'Datei über der Größengrenze nicht behalten')
assert.equal(gross.r.ueberGrenze, 2, 'beide zählen über der Grenze (Abbruch an der ersten, die nicht passt)')

// Genau an der Größengrenze passt noch (150 MiB), ein Byte mehr nicht
const w8b = join(wurzel, 'achtb')
const sp8b = join(w8b, 'speicher')
mkdirSync(sp8b, { recursive: true })
writeFileSync(join(sp8b, 'genau.js'), Buffer.alloc(MAX_GEERBT_BYTES))
assert.ok(deploy(w8b, sp8b, ['n.js'], T0).assets.includes('genau.js'), 'Datei von genau 150 MiB wird behalten')

// Kaputter Merker (kein JSON): wie fehlend behandelt, kein Fehler
const w9 = join(wurzel, 'neun')
mkdirSync(join(w9, 'speicher'), { recursive: true })
writeFileSync(join(w9, 'speicher', '_gesehen.json'), '{kaputt')
writeFileSync(join(w9, 'speicher', 'a.js'), 'x')
assert.ok(deploy(w9, join(w9, 'speicher'), ['n.js'], T0).assets.includes('a.js'), 'kaputter Merker: Dateien zählen ab jetzt')

// Verdrahtung (16.12.2026): Wiederherstellen und Speichern nutzen im Workflow denselben Pfad, sonst trifft der Cache nie (die Cache-Version hängt am Pfad;
// bis dahin stand „Cache not found“ in jedem Deploy-Protokoll, obwohl danach „Cache saved“ kam). Beide Deploy-Jobs, je Restore, Aufruf und Save.
const deployYml = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8')
const pfade = [...deployYml.matchAll(/path: \$\{\{ runner\.temp \}\}\/(assets-[a-z]+)$/gm)].map((m) => m[1])
assert.deepEqual(pfade, Array(6).fill('assets-speicher'), 'je Deploy-Job Restore, Nachladen vor dem Speichern und Save am selben Pfad')
const aufrufe = [...deployYml.matchAll(/worker-dist-vorbereiten\.mjs dist "\$RUNNER_TEMP\/(\S+)" "\$RUNNER_TEMP\/(\S+)"/g)]
assert.deepEqual(aufrufe.map((m) => [m[1], m[2]]), [['assets-speicher', 'assets-speicher'], ['assets-speicher', 'assets-speicher']], 'der Aufruf liest und schreibt denselben Ordner')
// Reihenfolge je Deploy-Job (Prüfer-Befund 1, parallele Läufe der Daten-App): holen, Aufruf, fremde Bündel dazunehmen, speichern, ältere Caches löschen
const reihenfolge = ['Worker — Assets der Vorversion holen', 'worker-dist-vorbereiten.mjs dist', 'Worker — Bündel anderer Läufe vor dem Speichern dazunehmen', 'Worker — Merker nach dem Nachladen zusammenführen', 'Worker — Assets für den nächsten Deploy merken', 'Worker — ältere Bündel-Caches löschen']
for (const job of ['  deploy_hart:', '  deploy_schlank:']) {
  const ab = deployYml.indexOf(`\n${job}`)
  assert.ok(ab > 0, `${job} gefunden`)
  const ende = deployYml.indexOf('\n  # Abmeldung', ab)
  const text = deployYml.slice(ab, ende)
  const stellen = reihenfolge.map((s) => text.indexOf(s))
  assert.ok(stellen.every((p, i) => p > 0 && (i === 0 || p > stellen[i - 1])), `${job} Schritte in der Reihenfolge: ${stellen}`)
}
assert.equal([...deployYml.matchAll(/--key assets-vorversion- .*\.\[3:\]/g)].length, 2, 'die drei jüngsten Caches bleiben, in beiden Jobs')

// Neue Warnung (Prüfer-Befund 2): ein kaputter Merker wird gemeldet, ein fehlender nicht (erster Lauf)
const w10 = join(wurzel, 'zehn')
mkdirSync(join(w10, 'dist', 'assets'), { recursive: true })
mkdirSync(join(w10, 'alt'))
writeFileSync(join(w10, 'dist', 'assets', 'e.js'), 'x')
writeFileSync(join(w10, 'alt', 'g.js'), 'x')
const ohneMerker = lauf(join(w10, 'dist'), join(w10, 'alt'), join(w10, 'neu'))
assert.ok(!ohneMerker.stdout.includes('nicht lesbar'), 'fehlender Merker: keine Warnung')
writeFileSync(join(w10, 'alt', '_gesehen.json'), '{kaputt')
const kaputt = lauf(join(w10, 'dist'), join(w10, 'alt'), join(w10, 'neu'))
assert.match(kaputt.stdout, /^::warning::\[worker-dist\] _gesehen\.json nicht lesbar \(.+\), behaltene Dateien zählen ab jetzt$/m, 'kaputter Merker: Warnzeile für den Workflow')
assert.ok(readdirSync(join(w10, 'dist', 'assets')).includes('g.js'), 'trotz kaputtem Merker bleibt die Datei erhalten')

// Prüfer-Befund (Runde 3): `actions/cache/restore` ersetzt `_gesehen.json` durch den des Vorlaufs. Ohne Zusammenführen ginge die Zeit eines unveränderten Bündels zurück.
assert.equal((deployYml.match(/worker-dist-vorbereiten\.mjs dist "\$RUNNER_TEMP\/assets-speicher" "\$RUNNER_TEMP\/assets-speicher" "\$RUNNER_TEMP\/merker-eigen\.json"/g) ?? []).length, 2, 'der Aufruf sichert den eigenen Merker außerhalb des Cache-Ordners (beide Jobs)')
assert.equal((deployYml.match(/--merker-mischen "\$RUNNER_TEMP\/assets-speicher" "\$RUNNER_TEMP\/merker-eigen\.json"/g) ?? []).length, 2, 'der Mischschritt liest dieselbe Sicherung (beide Jobs)')
const w11 = join(wurzel, 'elf')
const sp11 = join(w11, 'speicher')
mkdirSync(w11)
// Vor-Deploy (T0): `stabil.js` und `ersetzt.js`; dieser Deploy (T0 + 2 Tage) bringt `stabil.js` mit und ersetzt `ersetzt.js`
deploy(w11, sp11, ['stabil.js', 'ersetzt.js'], T0)
const eigenerMerker = join(w11, 'merker-eigen.json')
const dist11 = join(w11, 'dist')
mkdirSync(join(dist11, 'assets'), { recursive: true })
writeFileSync(join(dist11, 'assets', 'stabil.js'), 'x')
writeFileSync(join(dist11, 'assets', 'neu.js'), 'x')
const lauf11 = lauf(dist11, sp11, sp11, eigenerMerker)
assert.equal(lauf11.status, 0, lauf11.stderr)
assert.ok(existsSync(eigenerMerker), 'Kopie des eigenen Merkers liegt außerhalb des Speichers')
// Das Nachladen eines parallelen Laufs ersetzt den Merker im Speicher durch den alten (Zeit T0)
const alterMerker = { 'stabil.js': T0, 'ersetzt.js': T0, 'fremd.js': T0 + 5 }
writeFileSync(join(sp11, '_gesehen.json'), JSON.stringify(alterMerker))
writeFileSync(join(sp11, 'fremd.js'), 'x')
const n = merkerMischen(sp11, eigenerMerker)
const gemischt = JSON.parse(readFileSync(join(sp11, '_gesehen.json'), 'utf8'))
const eigen11 = JSON.parse(readFileSync(eigenerMerker, 'utf8'))
assert.ok(eigen11['stabil.js'] > T0, 'Testannahme: der eigene Merker hat für stabil.js eine jüngere Zeit als der Vorlauf')
assert.equal(gemischt['stabil.js'], eigen11['stabil.js'], 'unverändertes Bündel behält die jüngere (eigene) Zeit')
assert.equal(gemischt['neu.js'], eigen11['neu.js'], 'neue Datei aus dem eigenen Merker bleibt')
assert.equal(gemischt['ersetzt.js'], T0, 'Datei nur im fremden Merker: Zeit bleibt (ersetzt.js, zuletzt T0)')
assert.equal(gemischt['fremd.js'], T0 + 5, 'Datei des anderen Laufs bleibt')
assert.equal(n, 4, 'vier Namen im neuen Merker')
// Ist der fremde Merker jünger, gewinnt er (die Zeit geht nie zurück)
writeFileSync(join(sp11, '_gesehen.json'), JSON.stringify({ 'stabil.js': eigen11['stabil.js'] + 1000 }))
merkerMischen(sp11, eigenerMerker)
assert.equal(JSON.parse(readFileSync(join(sp11, '_gesehen.json'), 'utf8'))['stabil.js'], eigen11['stabil.js'] + 1000, 'jüngere fremde Zeit gewinnt')
// Fehlende Sicherung (erster Lauf): der Merker im Speicher bleibt unverändert, kein Fehler
const vorher11 = readFileSync(join(sp11, '_gesehen.json'), 'utf8')
merkerMischen(sp11, join(w11, 'gibt-es-nicht.json'))
assert.deepEqual(JSON.parse(readFileSync(join(sp11, '_gesehen.json'), 'utf8')), JSON.parse(vorher11), 'ohne eigene Sicherung bleibt der Merker im Speicher unverändert')
// Als Programm
const mischen = spawnSync(process.execPath, [SKRIPT, '--merker-mischen', sp11, eigenerMerker], { encoding: 'utf8', timeout: 60000 })
assert.equal(mischen.status, 0, mischen.stderr)
assert.match(mischen.stdout, /^\[worker-dist\] Merker zusammengeführt: \d+ Namen$/m, 'Zählzeile')
assert.equal(spawnSync(process.execPath, [SKRIPT, '--merker-mischen', sp11], { encoding: 'utf8' }).status, 2, 'Aufruf ohne Sicherung: Exit 2')

rmSync(wurzel, { recursive: true, force: true })
console.log('worker-dist-vorbereiten: Alles grün')
