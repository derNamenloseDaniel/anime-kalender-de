/**
 * Test für `tools/install-zustaende-pruefen.mjs` (zählt je Lage und Breite, an wie vielen Stellen das Install-Angebot sichtbar ist; Soll: genau eine, auf dem Desktop und installiert keine).
 * Echter Browser (headless) gegen eine Kleinseite als `dist/` unter `http://ak.test/`, kein Netz. Die Kleinseite verhält sich wie die Tabelle in
 * `web/src/lib/install-stellen.ts` (Kopf-Knopf ab 390 px, Menü darunter und bei 768 px, Seitenfuß bei iOS unter 390 px, Hinweis im Menü sonst) und
 * hat im fehlerhaften Lauf einen Fehler (Seitenfuß-Angebot nach Ablehnung bei 439 px, dort doppelt). Soll-Zeilen von Hand aus der Tabelle gezählt.
 * Läufe: (A) guter Stand über die Vorgabe `dist/` einer Wegwerf-Wurzel, (B) fehlerhafter Stand über `--dist` und `--bilder`, (C) leerer Ordner.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

const ordnerTools = dirname(fileURLToPath(import.meta.url))
const repo = join(ordnerTools, '..')

const seite = (fehler) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title></head>
<body><header><button aria-label="Menü öffnen" id="g">Menü</button><span id="kopf"></span></header>
<main style="height:1500px">Inhalt</main><footer id="fuss"></footer>
<script>
let angebot = null, abgelehnt = false, offen = false, karte = null
const standalone = matchMedia('(display-mode: standalone)').matches
const ios = /iPhone/.test(navigator.userAgent)
const w = innerWidth
const bietet = !standalone && w < 1000
const imKopf = w >= 390 && w < 768
function annehmen() {
  const a = angebot
  a.prompt()
  a.userChoice.then(() => { angebot = null; abgelehnt = true; offen = false; render() })
}
function render() {
  const kopf = document.getElementById('kopf')
  kopf.innerHTML = bietet && angebot && imKopf ? '<button id="kopfknopf">⬇ App installieren</button>' : ''
  if (kopf.firstChild) kopf.firstChild.onclick = annehmen
  const fuss = bietet && ((ios && !angebot && w < 390) || (${fehler} && abgelehnt && w === 439))
  document.getElementById('fuss').innerHTML = fuss ? '<a>Tipp: App installieren</a>' : ''
  if (karte) { karte.remove(); karte = null }
  if (!offen) return
  let inhalt = '<p>Einstellungen</p>'
  if (bietet && angebot && !imKopf) inhalt += '<button id="menuknopf">App installieren</button>'
  if (bietet && !angebot && !(ios && w < 390)) inhalt += '<p>Im Browser-Menü: Zum Startbildschirm</p>'
  karte = document.createElement('div')
  karte.setAttribute('role', 'dialog')
  karte.innerHTML = inhalt
  document.body.appendChild(karte)
  const k = karte.querySelector('#menuknopf')
  if (k) k.onclick = annehmen
}
document.getElementById('g').onclick = () => { offen = !offen; render() }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && offen) { offen = false; render() } })
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); angebot = e; render() })
render()
</script></body></html>`

/** Soll-Zeile: Kopf, Menü (+Hinweis), Fuß je Lage und Breite; Summe und Soll folgen daraus. */
const zeile = (lage, breite, [kopf, menue, hinweis, fuss], soll) => {
  const summe = kopf + menue + fuss
  const urteil = summe === soll ? 'ok    ' : 'ROT   '
  return `${urteil}${lage.padEnd(13)} ${String(breite).padEnd(8)} Kopf ${kopf} · Menü ${menue}${hinweis ? ' (Hinweis)' : ''} · Fuß ${fuss} = ${summe} Stellen, soll ${soll}`
}
const BREITEN = [320, 389, 390, 439, 768, 'desktop']
const NULL = [0, 0, 0, 0]
const TABELLE = {
  angebot: [[0, 1, 0, 0], [0, 1, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0], NULL],
  'ohne-angebot': [[0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], NULL],
  abgelehnt: [[0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], NULL],
  ios: [[0, 0, 0, 1], [0, 0, 0, 1], [0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], NULL],
  installiert: [NULL, NULL, NULL, NULL, NULL, NULL],
}
const sollZeilen = (aenderung = {}) =>
  Object.entries(TABELLE).flatMap(([lage, reihe]) =>
    reihe.map((werte, i) => {
      const abw = aenderung[`${lage}|${BREITEN[i]}`]
      const soll = BREITEN[i] === 'desktop' || lage === 'installiert' ? 0 : 1
      return zeile(lage, BREITEN[i], abw ?? werte, soll)
    }),
  )

const wurzel = mkdtempSync(join(tmpdir(), 'install-zustaende-'))
try {
  if (browserDa('install-zustaende-pruefen.test', chromium)) {
    mkdirSync(join(wurzel, 'tools'))
    copyFileSync(join(ordnerTools, 'install-zustaende-pruefen.mjs'), join(wurzel, 'tools', 'install-zustaende-pruefen.mjs'))
    symlinkSync(join(repo, 'node_modules'), join(wurzel, 'node_modules'), 'dir')
    const lauf = (...args) => spawnSync(process.execPath, [join(wurzel, 'tools', 'install-zustaende-pruefen.mjs'), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 280000 })

    // A. Guter Stand über die Vorgabe `dist/` der Wurzel: 30 Lagen, jede mit der vorgesehenen Zahl, Exit 0.
    mkdirSync(join(wurzel, 'dist'))
    writeFileSync(join(wurzel, 'dist', 'index.html'), seite(false))
    let r = lauf()
    assert.equal(r.status, 0, r.stderr + r.stdout)
    assert.equal(r.stdout, `${sollZeilen().join('\n')}\n\nInstall-Stellen: 30 Lagen, jede mit der vorgesehenen Zahl.\n`)

    // B. Fehlerhafter Stand über `--dist`, mit Bildern: genau eine Lage rot, Exit 1, je Lage ein Bild.
    mkdirSync(join(wurzel, 'schlecht'))
    writeFileSync(join(wurzel, 'schlecht', 'index.html'), seite(true))
    r = lauf('--dist', join(wurzel, 'schlecht'), '--bilder', join(wurzel, 'bilder', 'neu'))
    assert.equal(r.status, 1, r.stderr)
    assert.equal(r.stdout, `${sollZeilen({ 'abgelehnt|439': [0, 1, 1, 1] }).join('\n')}\n\n1 von 30 Lagen verletzen „genau eine Stelle oder keine“.\n`)
    const bilder = readdirSync(join(wurzel, 'bilder', 'neu')).sort()
    assert.equal(bilder.length, 30, 'ein Bild je Lage und Breite')
    assert.ok(bilder.includes('glocke-abgelehnt-439.png') && bilder.includes('glocke-installiert-desktop.png'))
    assert.equal(readFileSync(join(wurzel, 'bilder', 'neu', 'glocke-ios-320.png')).subarray(1, 4).toString('latin1'), 'PNG')

    // C. Ordner ohne index.html: Meldung mit dem Ordner, Exit 1, keine Messung.
    mkdirSync(join(wurzel, 'leer'))
    r = lauf('--dist', join(wurzel, 'leer'))
    assert.equal(r.status, 1)
    assert.equal(r.stderr.trim(), `${join(wurzel, 'leer')} fehlt — erst \`npm run build\`.`)
    assert.equal(r.stdout, '')
  }
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('install-zustaende-pruefen.test: ok (30 Lagen gut, eine rote Lage, Bilder, dist ohne index.html)')
