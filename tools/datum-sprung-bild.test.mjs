/**
 * Test von `tools/datum-sprung-bild.mjs`: Das Werkzeug liest `dist/` und schreibt Bilder nach `docs/`, jeweils relativ zu seinem Ort. Der Test legt
 * deshalb eine Kopie in eine Wegwerf-Wurzel (`<wurzel>/tools/`, `node_modules` verknüpft) neben eine winzige Fixture-Seite mit Knopf „Zu einem Datum
 * springen“, Monats- und Tagesauswahl. Geprüft: beide Themen laufen mit ihrem Farbschema, der Sprung auf den 24.11. landet in der Adresse (Exit 0),
 * ein falsches Datum und ein Seitenfehler machen Exit 1, die vier Bilder entstehen. Chromium headless, kein Netz.
 * Aufruf: node tools/datum-sprung-bild.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

const hier = dirname(fileURLToPath(import.meta.url))
if (!browserDa('datum-sprung-bild', chromium)) process.exit(process.exitCode ?? 0)

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

/** Seite je Variante: ok | falschesDatum (Sprung auf den 01.10.) | seitenfehler (Skriptfehler nach dem Laden). */
const seite = (variante) => `<!doctype html><html><head><meta charset="utf-8"><title>Fixture</title></head><body>
<header><button id="auf">Zu einem Datum springen</button></header>
<div id="dlg" role="dialog" hidden></div>
<script>
const variante = ${JSON.stringify(variante)}
const thema = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
document.body.style.background = thema === 'dark' ? '#101010' : '#f0f0f0'
if (variante === 'seitenfehler') setTimeout(() => { throw new Error('Fixture kaputt') }, 50)
const knopf = (text, tun) => { const b = document.createElement('button'); b.textContent = text; b.onclick = tun; return b }
function monate() {
  dlg.replaceChildren(...['Jan.', 'Feb.', 'Mär.', 'Apr.', 'Mai', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'].map((m, i) => knopf(m, () => tage(i + 1))))
}
function tage(monat) {
  dlg.replaceChildren(...Array.from({ length: 30 }, (_, i) => i + 1).map((d) => knopf(String(d), () => {
    const tag = variante === 'falschesDatum' ? '2026-10-01' : '2026-' + String(monat).padStart(2, '0') + '-' + String(d).padStart(2, '0')
    location.hash = '#/woche/' + tag + '/' + thema
  })))
}
auf.onclick = () => { dlg.hidden = false; monate() }
</script></body></html>`

const wurzel = mkdtempSync(join(tmpdir(), 'datum-sprung-bild-'))
mkdirSync(join(wurzel, 'tools'))
mkdirSync(join(wurzel, 'docs'))
mkdirSync(join(wurzel, 'dist'))
symlinkSync(resolve(hier, '../node_modules'), join(wurzel, 'node_modules'), 'dir')
copyFileSync(resolve(hier, 'datum-sprung-bild.mjs'), join(wurzel, 'tools/datum-sprung-bild.mjs'))
const lauf = (variante) => {
  writeFileSync(join(wurzel, 'dist/index.html'), seite(variante))
  const r = spawnSync(process.execPath, [join(wurzel, 'tools/datum-sprung-bild.mjs')], { cwd: wurzel, encoding: 'utf8', timeout: 120000 })
  return { exit: r.status, zeilen: r.stdout.split('\n'), aus: r.stdout, fehlerAus: r.stderr }
}
const bild = (name) => join(wurzel, 'docs', `datum-sprung-${name}.png`)

const gut = lauf('ok')
pruefe('richtige Seite: Exit 0', gut.exit === 0)
pruefe('Thema dunkel zuerst, Sprung auf den 24.11. mit dunklem Farbschema in der Adresse', gut.zeilen[0] === 'dunkel: Sprung auf 24.11. → http://ak.test/#/woche/2026-11-24/dark ok')
pruefe('Thema hell danach, mit hellem Farbschema', gut.zeilen[1] === 'hell: Sprung auf 24.11. → http://ak.test/#/woche/2026-11-24/light ok')
const namen = ['monate-dunkel', 'tage-dunkel', 'monate-hell', 'tage-hell']
pruefe('vier Bilder in docs/ entstanden und nicht leer', namen.every((n) => existsSync(bild(n)) && statSync(bild(n)).size > 500))

const falsch = lauf('falschesDatum')
pruefe('falsches Datum nach dem Klick: Exit 1 und Zeile „FEHLT“ für beide Themen', falsch.exit === 1 && falsch.zeilen[0].endsWith('2026-10-01/dark FEHLT') && falsch.zeilen[1].endsWith('2026-10-01/light FEHLT'))

const kaputt = lauf('seitenfehler')
pruefe('Seitenfehler: Exit 1 trotz richtigem Sprung, Fehlertext in der Ausgabe', kaputt.exit === 1 && kaputt.aus.includes('Seitenfehler:') && kaputt.aus.includes('Fixture kaputt') && kaputt.zeilen[0].endsWith('/dark ok'))

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('datum-sprung-bild: ok')
