/**
 * Test für tools/filter-tempo.mjs (misst die Reaktion auf Schnellfilter-Tipps im echten Browser, Messtor `check:filter-tempo`).
 * Der Test fährt das Werkzeug als Kindprozess mit `--dist` auf Fixture-Seiten in einer Wegwerf-Wurzel unter `os.tmpdir()`; die Seite kommt unter
 * der Live-Adresse aus der Fixture (`ausDistLiefern`), nie aus dem Netz. Fixture: Werkzeugleiste mit „Filter“-Knopf, der die Chips „TV“ und
 * „Disc“ ein- und ausblendet. Der TV-Chip rechnet je Tipp eine feste Schleife (1×, 2×, 3× einer Grundmenge, reihum; Rechenlast, die die
 * CPU-Drosselung streckt), aber nur, wenn der Tipp die erwartete Art hat (Touch auf dem Handy, Maus am Desktop); jeder Tipp hängt außerdem einen
 * Knoten an die Seite, darüber sind Zahl der Tipps und Gerätegröße (Desktop-Fassung trägt fünf Knoten mehr) im Ergebnis ablesbar.
 * Fälle: Handy-Vorgabe mit Standard-Rundenzahl (Kopfzeile, Chip-Reihenfolge, Spaltenbreite, Knotenzahlen aus dem Tipp-Modell, lange Tasks nur beim
 * TV-Chip, Maximum über Median); Desktop mit hoher Grenze (Exit 0, ✓); die übergebene CDP-Drosselrate wird über einen Vorlauf im Kindprozess abgelesen (Handy 4, Desktop 1, `--drossel 4` → 4; kein Laufzeitvergleich, die Drosselung wirkt auf dem CI-Läufer nur grob);
 * `--drossel 4` am Desktop mit zu niedriger Grenze (Exit 1, ✖); hohe Grenze mit zu niedriger Spitze (Exit 1); bereits offenes Filterfenster
 * wird nicht zugeklappt, `--spitze` ohne `--grenze` wirkt nicht; Fehler in der Messung (keine Chips) → Exit 1 mit Meldung.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { ersterGelungener } from './zeit-wiederholung.mjs'
import { filterDesktopVerstoesse, filterHandyVerstoesse } from './tempo-test-urteile.mjs'

// N-324: Pause zwischen den Versuchen, damit eine Lastspitze nicht alle drei trifft.
const PAUSE_MS = 3000

if (!browserDa('filter-tempo.test', chromium)) process.exit(process.exitCode ?? 0)

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'filter-tempo.mjs')
const wurzeln = new Set()
process.on('exit', () => wurzeln.forEach((w) => rmSync(w, { recursive: true, force: true })))
const wurzel = mkdtempSync(join(tmpdir(), 'filter-tempo-'))
wurzeln.add(wurzel)

/** Knoten der Fixture nach dem Öffnen des Filterfensters: html, head, meta, body, Leiste, Knopf, Karte, Panel, Skript + zwei Chips. */
const BASIS_KNOTEN = 11
const DESKTOP_EXTRA = 5

/** modus: 'zu' (Filterfenster anfangs zu), 'offen' (anfangs offen), 'leer' (Knopf blendet keine Chips ein). */
function baueDist(modus) {
  const dist = join(wurzel, 'dist-' + modus)
  mkdirSync(dist)
  writeFileSync(
    join(dist, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"></head><body>
<div role="toolbar"><button aria-controls="ak-filter">Filter</button></div>
<div class="ak-oeffnen">Karte</div>
<div id="panel"></div>
<script type="module" src="/app.js"></script></body></html>`,
  )
  writeFileSync(
    join(dist, 'app.js'),
    `const MODUS = ${JSON.stringify(modus)}
const rechne = (n) => { let x = 0; for (let i = 0; i < n; i++) x += Math.sqrt(i); return x }
const ZUSTAND = ['false', 'true', 'mixed']
const desktop = innerWidth === 1280
const erwartet = desktop ? 'mouse' : 'touch'
if (desktop) for (let i = 0; i < ${DESKTOP_EXTRA}; i++) document.body.appendChild(document.createElement('u'))
const panel = document.getElementById('panel')
let tvTipps = 0
if (MODUS !== 'leer') {
  for (const name of ['TV', 'Disc']) {
    const b = document.createElement('button')
    b.setAttribute('aria-pressed', 'false')
    b.setAttribute('aria-label', name + ': nichts')
    b.textContent = name
    b.addEventListener('click', (e) => {
      if (name === 'Disc') setTimeout(() => document.body.appendChild(document.createElement('i')), 300)
      else document.body.appendChild(document.createElement('i'))
      if (name === 'TV') {
        const k = (tvTipps++ % 3) + 1
        if (e.pointerType === erwartet) rechne(4e7 * k)
      }
      b.setAttribute('aria-pressed', ZUSTAND[(ZUSTAND.indexOf(b.getAttribute('aria-pressed')) + 1) % 3])
    })
    panel.appendChild(b)
  }
}
panel.hidden = MODUS === 'zu'
document.querySelector('[aria-controls=ak-filter]').addEventListener('click', () => { panel.hidden = !panel.hidden })
`,
  )
  return dist
}
/**
 * Vorlauf für den Kindprozess: meldet jede Drosselrate, die das Werkzeug an den Browser (CDP) übergibt, als Zeile `DROSSEL-RATE <n>`.
 * Die Drosselung selbst wirkt auf dem CI-Läufer nur grob; deterministisch prüfbar ist, WAS das Werkzeug übergibt.
 */
const VORLAUF = join(wurzel, 'vorlauf-drossel.mjs')
const playwrightPfad = createRequire(import.meta.url).resolve('playwright')
writeFileSync(
  VORLAUF,
  `import pw from ${JSON.stringify(pathToFileURL(playwrightPfad).href)}
const { chromium } = pw
const start = chromium.launch.bind(chromium)
chromium.launch = async (...a) => {
  const browser = await start(...a)
  const neuerKontext = browser.newContext.bind(browser)
  browser.newContext = async (...b) => {
    const ctx = await neuerKontext(...b)
    const neueSitzung = ctx.newCDPSession.bind(ctx)
    ctx.newCDPSession = async (...c) => {
      const s = await neueSitzung(...c)
      const senden = s.send.bind(s)
      s.send = (methode, p) => {
        if (methode === 'Emulation.setCPUThrottlingRate') console.log('DROSSEL-RATE ' + p.rate)
        return senden(methode, p)
      }
      return s
    }
    return ctx
  }
  return browser
}
`,
)
const DIST = { zu:baueDist('zu'), offen: baueDist('offen'), leer: baueDist('leer') }

function fahre(dist, args) {
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(VORLAUF).href, werkzeug, '--dist', dist, ...args], { encoding: 'utf8', timeout: 170_000 })
  const aus = r.stdout + r.stderr
  const zeile = (chip) => {
    const m = aus.match(new RegExp(`^${chip} Reaktion Median ( *)(\\d+) ms \\(max (\\d+)\\) · stabil (\\d+) ms · lange Tasks (\\d+) \\(größter (\\d+) ms\\) · Knoten (\\d+)$`, 'm'))
    if (!m) return null
    assert.equal(m[1].length + m[2].length, Math.max(4, m[2].length), `Reaktion auf vier Stellen aufgefüllt: "${m[1]}${m[2]}"`)
    return { reaktion: Number(m[2]), maximum: Number(m[3]), stabil: Number(m[4]), lange: Number(m[5]), langeMax: Number(m[6]), knoten: Number(m[7]) }
  }
  const raten = [...aus.matchAll(/^DROSSEL-RATE (\S+)$/gm)].map((m) => m[1])
  return { raten, status: r.status, aus, kopf: aus.split('\n').find((z) => !z.startsWith('DROSSEL-RATE')), tv: zeile('TV   '), disc: zeile('Disc '), ohneZeilen: !/^(TV|Disc) /m.test(aus) }
}

/** Erwartete Knotenzahl-Mediane aus dem Tipp-Modell: je Runde erst 3 TV-, dann 3 Disc-Tipps, jeder Tipp ein Knoten mehr. */
function knotenMediane(runden, extra) {
  const tv = []
  const disc = []
  let tipp = 0
  for (let r = 0; r < runden; r++) {
    for (const ziel of [tv, disc]) for (let s = 0; s < 3; s++) ziel.push(BASIS_KNOTEN + extra + ++tipp)
  }
  const median = (z) => [...z].sort((a, b) => a - b)[Math.floor(z.length / 2)]
  return { tv: median(tv), disc: median(disc) }
}

/* Handy-Vorgabe, Standard-Rundenzahl, keine Grenze */
// Lange Tasks und die Disc-Reaktion hängen von der Last des Rechners ab (N-158, Kette 12.12.2026). Last macht Messungen nur länger oder fügt Tasks hinzu,
// nie weniger: bis zu drei Versuche; liegt in jedem Versuch ein langer Task am Disc-Chip (echter Fehler), bleibt der Test rot. Grenzen unverändert.
// N-324: auch die Abstands-Bedingungen unten (Maximum ≥ 1,2 × Median: Kette 1064 gegen 904) gehören zum Versuch (`tempo-test-urteile.mjs`).
const handy = ersterGelungener(() => fahre(DIST.zu, []), (h) => filterHandyVerstoesse(h).length === 0, 3, PAUSE_MS).ergebnis
assert.equal(handy.status, 0, handy.aus)
assert.equal(handy.kopf, `${DIST.zu} · Pixel 7 · 4× CPU · 3 Runden × 3 Tipps je Chip`, handy.aus)
assert.deepEqual(handy.raten, ['4'], 'Handy übergibt Drosselrate 4 an den Browser')
assert.ok(handy.tv && handy.disc, handy.aus)
assert.ok(handy.aus.indexOf('TV   ') < handy.aus.indexOf('Disc '), 'TV vor Disc')
assert.ok(handy.aus.includes('(ohne Grenze)'), handy.aus)
assert.ok(handy.aus.includes(`filter-tempo: Reaktion größter Median ${handy.tv.reaktion} ms, langsamster Tipp ${handy.tv.maximum} ms (ohne Grenze)`), handy.aus)
const handyKnoten = knotenMediane(3, 0)
assert.equal(handy.tv.knoten, handyKnoten.tv, 'Knoten TV: Median über alle 9 Tipps')
assert.equal(handy.disc.knoten, handyKnoten.disc, 'Knoten Disc: Median über alle 9 Tipps')
assert.ok(handy.tv.reaktion > handy.disc.reaktion + 100, `TV träger als Disc (${handy.tv.reaktion} vs ${handy.disc.reaktion})`)
assert.ok(handy.tv.maximum >= handy.tv.reaktion * 1.2, `Maximum liegt über dem Median (${handy.tv.maximum} vs ${handy.tv.reaktion})`)
assert.equal(handy.tv.lange, 1, 'ein langer Task je TV-Tipp')
assert.ok(handy.tv.langeMax >= handy.tv.reaktion * 0.5, `größter langer Task (${handy.tv.langeMax}) gehört zur Reaktion (${handy.tv.reaktion})`)
assert.ok(handy.disc.reaktion < 100, `Disc reagiert sofort (${handy.disc.reaktion})`)
assert.ok(handy.disc.stabil >= 250, `Disc: die Seite beruhigt sich erst nach der späten Änderung (${handy.disc.stabil})`)
assert.ok(handy.tv.stabil >= handy.tv.reaktion * 0.8, `TV: stabil (${handy.tv.stabil}) folgt der Rechenzeit (${handy.tv.reaktion})`)
assert.equal(handy.disc.lange, 0, 'Disc-Tipps erzeugen keinen langen Task')
assert.equal(handy.disc.langeMax, 0)

/* Desktop, hohe Grenze */
const desktop = ersterGelungener(() => fahre(DIST.zu, ['--n', '1', '--desktop', '--grenze', '60000']), (d) => filterDesktopVerstoesse(d).length === 0, 3, PAUSE_MS).ergebnis
assert.equal(desktop.status, 0, desktop.aus)
assert.equal(desktop.kopf, `${DIST.zu} · Desktop · 1× CPU · 1 Runden × 3 Tipps je Chip`, desktop.aus)
assert.deepEqual(desktop.raten, ['1'], 'Desktop übergibt Drosselrate 1')
assert.ok(desktop.aus.includes('filter-tempo: ✓ Reaktion größter Median') && desktop.aus.includes('Grenze 60000 ms, 2 Chips'), desktop.aus)
const desktopKnoten = knotenMediane(1, DESKTOP_EXTRA)
assert.equal(desktop.tv.knoten, desktopKnoten.tv, 'Knoten TV am Desktop (1280 px: fünf Knoten mehr)')
assert.equal(desktop.disc.knoten, desktopKnoten.disc)
assert.ok(desktop.tv.reaktion > desktop.disc.reaktion + 50, `Maus-Tipp am Desktop wird als Maus erkannt (${desktop.tv.reaktion} vs ${desktop.disc.reaktion})`)

/* --drossel am Desktop, Grenze zu niedrig */
const drossel = fahre(DIST.zu, ['--n', '1', '--desktop', '--drossel', '4', '--grenze', '10'])
assert.equal(drossel.status, 1, drossel.aus)
assert.equal(drossel.kopf, `${DIST.zu} · Desktop · 4× CPU · 1 Runden × 3 Tipps je Chip`, drossel.aus)
assert.deepEqual(drossel.raten, ['4'], '--drossel 4 wird an den Browser übergeben')
assert.ok(drossel.aus.includes('filter-tempo: ✖ Reaktion größter Median') && drossel.aus.includes('Grenze 10 ms, 2 Chips'), drossel.aus)

/* hohe Grenze, zu niedrige Spitze: nur die Spitze entscheidet */
const spitze = fahre(DIST.zu, ['--n', '1', '--desktop', '--grenze', '60000', '--spitze', '10'])
assert.equal(spitze.status, 1, spitze.aus)
assert.ok(spitze.aus.includes('filter-tempo: ✖') && spitze.aus.includes('Grenze 60000 ms, langsamster Tipp') && spitze.aus.includes('Grenze 10 ms, 2 Chips'), spitze.aus)

/* Filterfenster schon offen: wird nicht angetippt (sonst klappt es zu); --spitze ohne --grenze zählt nicht */
const offen = fahre(DIST.offen, ['--n', '1', '--desktop', '--spitze', '10'])
assert.equal(offen.status, 0, offen.aus)
assert.ok(offen.tv && offen.disc, offen.aus)
assert.ok(offen.aus.includes('(ohne Grenze)'), offen.aus)

/* Fehler in der Messung: keine Chips → Meldung auf stderr, Exit 1, keine Messzeilen */
const leer = fahre(DIST.leer, ['--n', '1', '--desktop'])
assert.equal(leer.status, 1, leer.aus)
assert.ok(/Timeout/.test(leer.aus), leer.aus)
assert.ok(leer.ohneZeilen, 'ohne Chips keine Messzeilen')

console.log('filter-tempo.test: Handy (Standard-Runden), Desktop, --drossel, Grenze, Spitze, offenes Fenster, Fehler')
