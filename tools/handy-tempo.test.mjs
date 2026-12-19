/**
 * Test für `tools/handy-tempo.mjs` (misst am emulierten Pixel 7 mit gedrosselter CPU, wie zäh Monat/Woche, Zeitraum, Filter und Panel reagieren).
 * Echter Browser (headless): das Werkzeug liefert mit `--dist` die Dateien eines Build-Ordners unter der Live-Adresse aus; hier ist der Ordner
 * eine Kleinseite mit genau den Bedienelementen, die das Werkzeug sucht (Leiste mit Monat, Woche, Zeitraum vor/zurück, Filter, eine Kachel, ein Panel
 * mit „Schließen“). Nur „Filter auf“ rechnet 120 ms (ein langer Task), „Woche → Monat“ legt 10 Knoten an; alles andere ist sofort fertig.
 * Wegen der Messung (Zeiten schwanken) prüft der Test die Form jeder Zeile, die Namen und Reihenfolge, die Knotenzahl (fest) und die langen Tasks (fest 0 bzw. mindestens 1).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { ersterGelungener } from './zeit-wiederholung.mjs'
import { drosselVerstoesse } from './tempo-test-urteile.mjs'

const skript = join(dirname(fileURLToPath(import.meta.url)), 'handy-tempo.mjs')

const SEITE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><title>t</title></head>
<body>
<div role="toolbar">
  <button id="monat">Monat</button><button id="woche">Woche</button>
  <button aria-label="Nächster Zeitraum" id="vor">&gt;</button><button aria-label="Voriger Zeitraum">&lt;</button>
  <button aria-controls="ak-filter" id="fb">Filter</button>
</div>
<div id="ak-filter" hidden>Filter</div>
<div id="raum"></div><div id="rest"></div>
<div class="karte" style="padding:20px"><span class="ak-oeffnen">Titel</span></div>
<div id="panel" hidden><button>Schließen</button></div>
<script>
const $ = (id) => document.getElementById(id)
if (innerWidth !== 412) $('rest').innerHTML = '<b></b>'.repeat(5)
try { if (localStorage.getItem('vorlage') === 'ja') $('rest').innerHTML += '<u></u>'.repeat(7) } catch {}
let vorN = 0
$('vor').onclick = () => { setTimeout(() => $('rest').appendChild(document.createElement('s')), vorN++ * 100) }
$('monat').onclick = () => { $('raum').innerHTML = '<i></i>'.repeat(10) }
$('woche').onclick = () => { $('raum').innerHTML = '' }
$('fb').onclick = () => {
  const f = $('ak-filter')
  if (f.hidden) { const t = performance.now(); while (performance.now() - t < 120); }
  f.hidden = !f.hidden
}
document.querySelector('.karte').onclick = () => { /*CPU*/ $('panel').hidden = false }
document.querySelector('#panel button').onclick = () => { $('panel').hidden = true }
</script></body></html>`

const CPU_LAST = 'let x = 0; for (let i = 0; i < 3e6; i++) x += Math.sqrt(i); window.__x = x;'
const SEITE_CPU = SEITE.replace('/*CPU*/', CPU_LAST)
const ZEILEN = ['Woche → Monat', 'Monat → Woche', 'Woche vor', 'Woche zurück', 'Filter auf', 'Filter zu', 'Panel auf', 'Panel zu']
const ZEILE = /^(.{14}) Reaktion +(\d+) ms (?:\(\d+–\d+\) )?· stabil +(\d+) ms \((\d+)–(\d+)\) · lange Tasks (\d+) \(Σ (\d+), max (\d+) ms(?: \(\d+–\d+\))?\) · Knoten (\d+)$/
const ZEILE_SPANNE = /^(.{14}) Reaktion +(\d+) ms \((\d+)–(\d+)\) · stabil .* max (\d+) ms \((\d+)–(\d+)\)\) · Knoten \d+$/
const SPEICHER_VORLAGE = '{"_anmerkung":"Test","vorlage":"ja","zweiter":"{}"}'

if (browserDa('handy-tempo.test', chromium)) {
  const wurzel = mkdtempSync(join(tmpdir(), 'handy-tempo-'))
  try {
    const dist = join(wurzel, 'dist')
    mkdirSync(dist)
    writeFileSync(join(dist, 'index.html'), SEITE)
    const distCpu = join(wurzel, 'dist-cpu')
    mkdirSync(distCpu)
    writeFileSync(join(distCpu, 'index.html'), SEITE_CPU)
    const lauf = (...args) => spawnSync(process.execPath, [skript, ...args], { cwd: wurzel, encoding: 'utf8', timeout: 240000 })

    // Fest: Knotenzahl der Seite ohne Aktion (gezählt im Browser, nicht aus dem Werkzeug).
    const browser = await chromium.launch()
    const probeKontext = await browser.newContext({ ...devices['Pixel 7'] })
    await probeKontext.route('**/*', (r) => r.abort())
    const probe = await probeKontext.newPage()
    await probe.setContent(SEITE)
    const basis = await probe.evaluate(() => document.getElementsByTagName('*').length)
    await browser.close()

    const auswerten = (stdout) => {
      const z = stdout.trimEnd().split('\n')
      // N-38: mit --dist meldet das Werkzeug zuletzt, wie viele Anfragen der Build nicht liefern konnte (hier keine).
      // N-84: davor die Zeile über abgefangene Fremdhost-Anfragen (die Fixture lädt keinen).
      assert.equal(z.pop(), 'Fremdhosts abgefangen (nicht ins Netz): 0')
      assert.equal(z.pop(), 'Fehlend im Build (abgebrochen, nicht ins Netz): 0')
      return { kopf: z[0], zeilen: z.slice(1).map((s) => ZEILE.exec(s) ?? assert.fail(`Zeile ohne die erwartete Form: ${s}`)) }
    }

    // Lange Tasks hängen von der Last des Rechners ab (N-158, Kette 12.12.2026: ein fremder langer Task an anderer Stelle als „Filter auf“). Last macht
    // Tasks nur länger oder zusätzlich, nie weniger: bis zu drei Versuche; hat jeder Versuch einen langen Task an falscher Stelle, bleibt der Test rot.
    const NUR_FILTER = [0, 0, 0, 0, 1, 0, 0, 0]
    const messeLange = (...args) => ersterGelungener((nr) => {
      const l = lauf(...args)
      assert.equal(l.status, 0, l.stderr)
      return auswerten(l.stdout)
    }, (a) => a.zeilen.map((m) => Number(m[6])).join() === NUR_FILTER.join()).ergebnis

    // 1. Mit Parametern: eine Wiederholung, Drossel 2.
    let { kopf, zeilen } = messeLange('--dist', dist, '--n', '1', '--drossel', '2')
    assert.equal(kopf, `${dist} · Pixel 7 · 2× CPU · 1 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)`)
    assert.deepEqual(zeilen.map((m) => m[1].trim()), ZEILEN, 'acht Aktionen in fester Reihenfolge')
    const knoten = zeilen.map((m) => Number(m[9]))
    assert.deepEqual(knoten, [basis + 10, basis, ...Array(6).fill(basis + 1)], 'Knoten nach jeder Aktion: der Monat legt zehn an, „Woche vor“ hängt je Lauf einen an')
    const lange = zeilen.map((m) => Number(m[6]))
    assert.deepEqual(lange, NUR_FILTER, 'nur „Filter auf“ hat einen langen Task')
    const f = zeilen[4]
    assert.ok(Number(f[8]) >= 100, `größter Task von „Filter auf“ ≥ 100 ms (war ${f[8]})`)
    assert.equal(Number(f[7]), Number(f[8]), 'ein Task: Summe = größter')
    assert.ok(Number(f[2]) >= 100, `Reaktion von „Filter auf“ ≥ 100 ms (war ${f[2]})`)
    for (const m of zeilen) assert.ok(Number(m[4]) <= Number(m[3]) && Number(m[3]) <= Number(m[5]), `Median innerhalb der Streuung: ${m[0]}`)

    // 2. Vorgaben: vier Mal Drossel, fünf Wiederholungen.
    const zweiter = messeLange('--dist', dist)
    assert.equal(zweiter.kopf, `${dist} · Pixel 7 · 4× CPU · 5 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)`)
    assert.deepEqual(zweiter.zeilen.map((m) => Number(m[6])), NUR_FILTER, 'bei fünf Läufen derselbe Median der langen Tasks')
    assert.deepEqual(zweiter.zeilen.map((m) => Number(m[9])), [basis + 12, basis + 2, ...Array(6).fill(basis + 3)], 'Median über fünf Läufe (angehängte Knoten 0 bis 4 bzw. 1 bis 5)')
    const vor = zweiter.zeilen[2]
    assert.ok(Number(vor[5]) - Number(vor[4]) >= 300, `Streuung der Stabil-Zeit von „Woche vor“ (je Lauf 100 ms später): ${vor[4]}–${vor[5]}`)

    // 3. Die Drosselung wirkt: dieselbe Rechenarbeit (Panel öffnen) dauert bei 20× CPU deutlich länger als bei 1× (Stabil-Zeit der Zeile „Panel auf“).
    const stabil = (drossel) => {
      const lauf3 = lauf('--dist', join(wurzel, 'dist-cpu'), '--n', '1', '--drossel', String(drossel))
      assert.equal(lauf3.status, 0, lauf3.stderr)
      return Number(auswerten(lauf3.stdout).zeilen[6][3])
    }
    // N-324 (Kette 13.12.2026: 80 ms gegen 41 ms, ein Einzelversuch): beide Werte je Versuch frisch, bis zu drei Versuche mit Pause; die Referenz (1×)
    // wird im selben Versuch gemessen. Wirkt die Drosselung nicht, bleibt jeder Versuch unter Faktor 2: rot.
    const drosselPaar = ersterGelungener(() => ({ ohne: stabil(1), mit: stabil(20) }), (p) => drosselVerstoesse(p).length === 0, 3, 3000).ergebnis
    assert.deepEqual(drosselVerstoesse(drosselPaar), [])

    // 4. Spannen: Reaktion und größter Task tragen (min–max) mit Median zwischen den Grenzen.
    for (const m of zeilen) {
      const s = ZEILE_SPANNE.exec(m.input) ?? assert.fail(`Zeile ohne Spanne: ${m.input}`)
      assert.ok(Number(s[3]) <= Number(s[2]) && Number(s[2]) <= Number(s[4]), `Reaktion innerhalb der Spanne: ${s[1]}`)
      assert.ok(Number(s[6]) <= Number(s[5]) && Number(s[5]) <= Number(s[7]), `größter Task innerhalb der Spanne: ${s[1]}`)
    }

    // 5. --speicher: die Vorlage ist vor dem ersten Laden gesetzt (sieben Knoten mehr, Kopf nennt die Datei); ohne Schalter sind es keine.
    const vorlage = join(wurzel, 'vorlage.json')
    writeFileSync(vorlage, SPEICHER_VORLAGE)
    const mitVorlage = lauf('--dist', dist, '--n', '1', '--speicher', vorlage)
    assert.equal(mitVorlage.status, 0, mitVorlage.stderr)
    const sp = auswerten(mitVorlage.stdout)
    assert.equal(sp.kopf, `${dist} · Pixel 7 · 4× CPU · Speicher vorlage.json · 1 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)`)
    assert.deepEqual(sp.zeilen.map((m) => Number(m[9])), [basis + 17, basis + 7, ...Array(6).fill(basis + 8)], 'mit Vorlage sieben Knoten mehr')

    // 6. --json: reiner JSON-Text auf stdout mit Median, Spanne und Einzelwerten; mit Vorlage nennt er ihre Schlüssel.
    const jsonLauf = lauf('--dist', dist, '--n', '2', '--json', '--speicher', vorlage)
    assert.equal(jsonLauf.status, 0, jsonLauf.stderr)
    const erg = JSON.parse(jsonLauf.stdout)
    assert.deepEqual(erg.speicher, { datei: 'vorlage.json', schluessel: ['vorlage', 'zweiter'] })
    assert.deepEqual([erg.ziel, erg.drossel, erg.wiederholungen], [dist, 4, 2])
    assert.deepEqual(erg.aktionen.map((a) => a.name), ZEILEN)
    for (const a of erg.aktionen) {
      assert.equal(a.reaktion.werte.length, 2, `zwei Einzelwerte: ${a.name}`)
      assert.ok(a.reaktion.min <= a.reaktion.median && a.reaktion.median <= a.reaktion.max, `Median in der Spanne: ${a.name}`)
    }
    assert.equal(erg.fehlend, 'Fehlend im Build (abgebrochen, nicht ins Netz): 0')
    assert.equal(JSON.parse(lauf('--dist', dist, '--n', '1', '--json').stdout).speicher, null)

    // 7. Fehler: Datei fehlt, Datei kein JSON, --speicher ohne Datei: Exit 2, Meldung auf stderr, nichts auf stdout, kein Browserstart nötig.
    const kaputt = join(wurzel, 'kaputt.json')
    writeFileSync(kaputt, '[1, 2')
    for (const [args, teil] of [[['--speicher', join(wurzel, 'fehlt.json')], 'fehlt.json nicht lesbar (ENOENT)'], [['--speicher', kaputt], 'kaputt.json: kein gültiges JSON'], [['--speicher'], '--speicher braucht eine Datei']]) {
      const f2 = lauf('--dist', dist, ...args)
      assert.equal(f2.status, 2, f2.stderr)
      assert.ok(f2.stderr.includes(teil), `Meldung nennt „${teil}“: ${f2.stderr}`)
      assert.equal(f2.stdout, '')
    }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
  console.log('handy-tempo.test: ok (acht Aktionen, Knoten, lange Tasks, Parameter und Vorgaben)')
}
