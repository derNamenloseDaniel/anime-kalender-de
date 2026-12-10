/**
 * Test für tools/einstellungen-bild.mjs (Einstellungsdialog am Handy erreichbar, ohne Cartoon-Schalter). Das Werkzeug liegt in `tools/` und liest
 * `dist/` der Wurzel (`../` vom Skript). Der Test kopiert es in eine Wegwerf-Wurzel (`tools/`, `docs/`, Verknüpfung `node_modules`) und legt ein
 * kleines `dist/` an: eine Seite unter der Adresse `ak.test` mit Burger-Knopf im Kopf, Menü-Dialog, Einstellungen-Dialog. Echter Browser.
 * Fälle: Grundfall grün (Exit 0, 4 Bilder — Thema dunkel/hell — kommen heraus, Ausgabe nennt jede Prüfung ok); jede Prüfung des Werkzeugs
 * einzeln rot (zweiter Burger-Knopf, Thema-Zeile fehlt, Cartoon-Zeile vorhanden); `dist/` fehlt (Exit 1, Hinweis); die Auslieferung nach Dateityp
 * (Stylesheet, Skript, JSON, Bild, Manifest, SVG, Icon werden mit dem richtigen Typ geliefert, unbekannte Pfade fallen auf `index.html` zurück,
 * fremde Hosts bekommen ein leeres Bild).
 */
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

if (!browserDa('einstellungen-bild.test', chromium)) process.exit(process.exitCode ?? 0)

const tools = dirname(fileURLToPath(import.meta.url))
const werkzeug = join(tools, 'einstellungen-bild.mjs')

/** Erwartete Typen je Endung (Wortlaut des Werkzeugs). Die Seite ruft jede Datei ab und zeigt „Helles Design“ nur, wenn alle Typen stimmen. */
const TYPEN = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
  ico: 'image/x-icon',
}

const seite = (o = {}) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>fixture</title><script src="/app.js"></script></head>
<body><header>
<button aria-label="Menü öffnen" id="burger">☰</button>
${o.zweiterBurger ? '<button aria-label="Menü zwei" id="burger2">☰</button>' : ''}
${o.breitZwei ? '<style>#burger3{display:none}@media (min-width:800px){#burger3{display:inline}}</style><button aria-label="Menü drei" id="burger3">☰</button>' : ''}
</header><main>Datenbank</main>
<script>
const TYPEN = ${JSON.stringify(TYPEN)}
window.__typenOk = null
window.__typenPruefen = async () => {
  const fehler = []
  for (const [endung, typ] of Object.entries(TYPEN)) {
    if (endung === 'html') continue
    const r = await fetch('/probe.' + endung)
    if (!(r.headers.get('content-type') || '').startsWith(typ)) fehler.push(endung + ': ' + r.headers.get('content-type'))
  }
  const roh = await fetch('/probe.bin')
  if (roh.headers.get('content-type') !== 'application/octet-stream') fehler.push('bin: ' + roh.headers.get('content-type'))
  const unbekannt = await fetch('/probe.xyz')
  if (!(await unbekannt.text()).includes('Datenbank') || !(unbekannt.headers.get('content-type') || '').startsWith('text/html')) fehler.push('unbekannter Pfad fällt nicht auf index.html (text/html) zurück')
  const bild = await fetch('https://fremd.test/bild.png')
  if ((await bild.arrayBuffer()).byteLength !== 0 || bild.headers.get('content-type') !== 'image/png') fehler.push('fremder Host bekommt kein leeres Bild')
  window.__typenOk = fehler.length === 0
  window.__typenFehler = fehler
}
const typen = window.__typenPruefen()
const schliessen = () => document.querySelectorAll('[role=dialog]').forEach((d) => d.remove())
document.getElementById('burger').addEventListener('click', () => {
  schliessen()
  const menue = document.createElement('div')
  menue.setAttribute('role', 'dialog')
  menue.setAttribute('aria-label', 'Menü')
  menue.innerHTML = '<button>Einstellungen</button>'
  menue.querySelector('button').addEventListener('click', async () => {
    await typen
    schliessen()
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('aria-label', 'Einstellungen')
    const themaDa = ${o.themaNur ? `matchMedia('(prefers-color-scheme: ${o.themaNur})').matches` : 'true'}
    dialog.textContent = ${o.ohneThema ? "'Sprache'" : "(themaDa ? (window.__typenOk ? 'Helles Design' : 'Typen falsch: ' + (window.__typenFehler || []).join(', ')) : 'Sprache')"}${o.cartoon ? " + ' Cartoons zeigen'" : ''}
    document.body.appendChild(dialog)
  })
  document.body.appendChild(menue)
})
addEventListener('keydown', (e) => e.key === 'Escape' && schliessen())
</script></body></html>`

/** Fährt das Werkzeug in einer frischen Wurzel; `o` formt die Fixture-Seite, `ohneDist` lässt den Build-Ordner weg. */
/** Alle Wegwerf-Wurzeln: auch beim vorzeitigen Ende (rote Auswertung, andere Läufe sind noch unterwegs) werden sie weggeräumt. */
const wurzeln = new Set()
process.on('exit', () => wurzeln.forEach((w) => rmSync(w, { recursive: true, force: true })))

async function fahre(o = {}, ohneDist = false) {
  const wurzel = mkdtempSync(join(tmpdir(), 'einstellungen-bild-'))
  wurzeln.add(wurzel)
  try {
    mkdirSync(join(wurzel, 'tools'))
    mkdirSync(join(wurzel, 'docs'))
    symlinkSync(join(tools, '..', 'node_modules'), join(wurzel, 'node_modules'), 'junction')
    copyFileSync(werkzeug, join(wurzel, 'tools', 'einstellungen-bild.mjs'))
    if (!ohneDist) {
      mkdirSync(join(wurzel, 'dist'))
      writeFileSync(join(wurzel, 'dist', 'index.html'), seite(o))
      writeFileSync(join(wurzel, 'dist', 'app.js'), 'window.__appGeladen = true\n')
      writeFileSync(join(wurzel, 'dist', 'probe.bin'), 'x')
      for (const endung of Object.keys(TYPEN)) if (endung !== 'html') writeFileSync(join(wurzel, 'dist', `probe.${endung}`), endung === 'js' ? '/* x */' : endung === 'json' ? '{}' : 'x')
    }
    const r = await new Promise((fertig) => execFile(process.execPath, [join(wurzel, 'tools', 'einstellungen-bild.mjs')], { cwd: wurzel, encoding: 'utf8', timeout: 170000, windowsHide: true }, (fehler, stdout, stderr) => fertig({ status: fehler ? (fehler.code ?? 1) : 0, stdout, stderr })))
    const bilder = ['dunkel', 'hell'].map((t) => existsSync(join(wurzel, 'docs', `einstellungen-${t}.png`)))
    return { code: r.status, aus: `${r.stdout}${r.stderr}`, bilder }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

// Alle Läufe starten gleichzeitig (je ein eigener Browser in eigener Wurzel), die Fälle werten sie der Reihe nach aus.
const gutP = fahre()
const zweiP = fahre({ zweiterBurger: true })
const ohneThemaP = fahre({ ohneThema: true })
const cartoonP = fahre({ cartoon: true })
const breitP = fahre({ breitZwei: true })
const nurDunkelP = fahre({ themaNur: 'dark' })
const keinDistP = fahre({}, true)

// 1. Grundfall: alle Prüfungen ok, beide Bilder, je Thema vier Prüfungen und zwei Burger-Prüfungen.
const gut = await gutP
assert.equal(gut.code, 0, gut.aus)
assert.deepEqual(gut.bilder, [true, true])
for (const thema of ['dunkel', 'hell']) {
  assert.match(gut.aus, new RegExp(`ok {2} 393 px: genau ein Burger-Knopf \\(${thema}\\)`))
  assert.match(gut.aus, new RegExp(`ok {2} 393 px: Dialog enthält die Thema-Zeile \\(${thema}\\)`))
  assert.match(gut.aus, new RegExp(`ok {2} 393 px: Dialog hat keine Cartoon-Zeile \\(${thema}\\)`))
  assert.match(gut.aus, new RegExp(`ok {2} 1280 px: genau ein Burger-Knopf \\(${thema}\\)`))
}
assert.doesNotMatch(gut.aus, /FEHL/)
assert.match(gut.aus, /Bilder: docs\/einstellungen-dunkel\.png · docs\/einstellungen-hell\.png/)

// 2. Zwei sichtbare Burger-Knöpfe sind ein Fehler (beide Breiten).
const zwei = await zweiP
assert.equal(zwei.code, 1)
assert.match(zwei.aus, /FEHL 393 px: genau ein Burger-Knopf \(dunkel\)/)
assert.match(zwei.aus, /FEHL 1280 px: genau ein Burger-Knopf \(hell\)/)

// 3. Ohne Thema-Zeile.
const ohneThema = await ohneThemaP
assert.equal(ohneThema.code, 1)
assert.match(ohneThema.aus, /FEHL 393 px: Dialog enthält die Thema-Zeile \(dunkel\) — Sprache/)
assert.doesNotMatch(ohneThema.aus, /FEHL 393 px: Dialog hat keine Cartoon-Zeile/)

// 4. Cartoon-Zeile (ohne Rücksicht auf Groß-/Kleinschreibung).
const cartoon = await cartoonP
assert.equal(cartoon.code, 1)
assert.match(cartoon.aus, /FEHL 393 px: Dialog hat keine Cartoon-Zeile \(hell\) — Helles Design Cartoons zeigen/)
assert.doesNotMatch(cartoon.aus, /FEHL 393 px: Dialog enthält die Thema-Zeile/)

// 4b. Zweiter Burger erst am Rechner (1280 px): nur die Rechner-Prüfung schlägt an, beide Themen.
const breit = await breitP
assert.equal(breit.code, 1)
assert.match(breit.aus, /FEHL 1280 px: genau ein Burger-Knopf \(dunkel\)/)
assert.match(breit.aus, /FEHL 1280 px: genau ein Burger-Knopf \(hell\)/)
assert.doesNotMatch(breit.aus, /FEHL 393 px/)

// 4c. Die Thema-Zeile gibt es nur im dunklen Schema: das Werkzeug muss „dunkel“ wirklich als dunkles, „hell“ als helles Schema einstellen.
const nurDunkel = await nurDunkelP
assert.equal(nurDunkel.code, 1)
assert.match(nurDunkel.aus, /FEHL 393 px: Dialog enthält die Thema-Zeile \(hell\)/)
assert.doesNotMatch(nurDunkel.aus, /FEHL 393 px: Dialog enthält die Thema-Zeile \(dunkel\)/)
assert.match(nurDunkel.aus, /ok {2} 393 px: Dialog enthält die Thema-Zeile \(dunkel\)/)

// 5. Ohne Build-Ordner: Hinweis, Exit 1, kein Browser.
const keinDist = await keinDistP
assert.equal(keinDist.code, 1)
assert.match(keinDist.aus, /Kein dist\/ — vorher `npm run build`\./)
assert.deepEqual(keinDist.bilder, [false, false])

console.log('einstellungen-bild.test: Grundfall, Burger-Zahl, Thema-Zeile, Cartoon-Zeile, fehlendes dist, Dateitypen der Auslieferung')
