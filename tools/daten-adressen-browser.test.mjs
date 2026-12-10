/**
 * Test von `tools/daten-adressen-browser.mjs` mit einer winzigen Fixture-Seite statt des gebauten `dist/` (`--dist <ordner>`): Die Seite
 * holt je nach Variante die Datendateien mit richtiger oder falscher Kennung, wählt den Wochen-Pfad oder nicht, lädt vor oder nicht.
 * Das Werkzeug muss in jedem Fall das richtige Urteil und den richtigen Exit-Code liefern; die Regeln selbst prüft `daten-adressen-bewerten`.
 * Chromium läuft headless, alle Anfragen beantwortet die Fixture (Host `ak.test`), kein Netz.
 * Aufruf: node tools/daten-adressen-browser.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

const hier = dirname(fileURLToPath(import.meta.url))
if (!browserDa('daten-adressen-browser', chromium)) process.exit(process.exitCode ?? 0)

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'daten-adressen-browser-'))
const VERSION = 'v-fix-1'
const KENNUNG = { 'titles-core.json': 'k-titel', 'woche.json': 'k-woche' }

/** Seite je Variante: ok | falsch (Kennung der Titel falsch) | immerWoche | nieWoche | ohneVorlade. */
const seite = (variante) => `<!doctype html><html><head><meta charset="utf-8"><title>Fixture</title></head><body><header>Kopf</header>
<script>
const variante = ${JSON.stringify(variante)}
// Der Wochen-Pfad gilt nur unter der festen Uhr der Probe (Montag der Woche aus woche.json, 12:00 UTC).
const imWochenPfad = location.hash === '#/woche' && new Date().toISOString().startsWith('2026-11-30')
window.__akWoche = variante === 'immerWoche' ? true : variante === 'nieWoche' ? false : imWochenPfad
const dateien = imWochenPfad ? ['woche.json'] : ['titles-core.json']
const adresse = (d) => '/data/' + d + '?v=' + (variante === 'falsch' && d === 'titles-core.json' ? 'falsch' : ${JSON.stringify(KENNUNG)}[d])
if (variante !== 'ohneVorlade') for (const d of dateien) {
  const l = document.createElement('link'); l.rel = 'preload'; l.as = 'fetch'; l.crossOrigin = 'anonymous'; l.href = adresse(d); document.head.append(l)
}
for (const d of dateien) fetch(adresse(d))
fetch('/data/meta.json?v=${VERSION}')
</script></body></html>`

function baueDist(name, variante) {
  const dist = join(wurzel, name)
  mkdirSync(join(dist, 'data'), { recursive: true })
  writeFileSync(join(dist, 'index.html'), seite(variante))
  writeFileSync(join(dist, 'data/meta.json'), JSON.stringify({ dateien: KENNUNG }))
  writeFileSync(join(dist, 'data/titles-core.json'), '[]')
  writeFileSync(join(dist, 'data/woche.json'), JSON.stringify({ von: '2026-11-30' }))
  writeFileSync(join(dist, 'version.json'), JSON.stringify({ v: VERSION }))
  return dist
}
const lauf = (dist) => {
  const r = spawnSync(process.execPath, [resolve(hier, 'daten-adressen-browser.mjs'), '--dist', dist], { encoding: 'utf8', timeout: 120000 })
  return { exit: r.status, aus: r.stdout, fehlerAus: r.stderr }
}

const gut = lauf(baueDist('gut', 'ok'))
pruefe('richtige Seite: Exit 0 und Erfolgszeile mit je einem Abruf und einer Vorlade-Adresse im vollen und im Wochen-Pfad', gut.exit === 0 && gut.aus.includes('✓ Daten-Adressen im Browser: voll: 2 Datenabrufe, 1 vorgeladen; Woche: 2 Datenabrufe, 1 vorgeladen, alle mit der Kennung aus meta.json'))

const falsch = lauf(baueDist('falsch', 'falsch'))
pruefe('falsche Kennung im vollen Pfad: Exit 1, Fehler nennt Pfad, Datei, Ist- und Sollkennung', falsch.exit === 1 && falsch.fehlerAus.includes('voll: titles-core.json: ?v=falsch, erwartet k-titel') && !falsch.fehlerAus.includes('Woche:'))

const immerWoche = lauf(baueDist('immer-woche', 'immerWoche'))
pruefe('Wochen-Pfad auch im vollen Pfad: Exit 1 mit dieser Meldung', immerWoche.exit === 1 && immerWoche.fehlerAus.includes('voll: Wochen-Pfad statt der vollen Dateien'))

const nieWoche = lauf(baueDist('nie-woche', 'nieWoche'))
pruefe('Wochen-Pfad nie gewählt: Exit 1, die Probe hätte nichts gemessen', nieWoche.exit === 1 && nieWoche.fehlerAus.includes('Woche: Wochen-Pfad nicht gewählt, die Probe hätte nichts gemessen'))

const ohneVorlade = lauf(baueDist('ohne-vorlade', 'ohneVorlade'))
pruefe('kein Vorlade-Link: Exit 1 mit der Regel „kein Vorlade-Link im Kopf“', ohneVorlade.exit === 1 && ohneVorlade.fehlerAus.includes('voll: kein Vorlade-Link im Kopf'))

const fehlt = lauf(join(wurzel, 'gibt-es-nicht'))
pruefe('dist fehlt: Exit 1 und Hinweis auf den Bau, kein Browserstart nötig', fehlt.exit === 1 && fehlt.fehlerAus.includes('fehlt — erst `npm run build`.'))

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('daten-adressen-browser: ok')
