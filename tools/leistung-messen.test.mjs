/**
 * Test für tools/leistung-messen.mjs (Ladeleistung der Live-Seite, Desktop und gedrosseltes Handy): Das Werkzeug läuft als Kopie in einer
 * Wegwerf-Wurzel; einzige Ersetzung ist die Adresse (Live-Seite → Fixture-Datei unter file://), es gibt keinen Netzabruf.
 * Die Fixture zeichnet eine große Überschrift (LCP), zeigt nach 300 ms einen Termin (`.ak-oeffnen`) und rechnet bei 900 ms 8e7 Schritte in einem
 * langen Task (gemessen 126-152 ms am Desktop, Handy 483-642 ms; 3e7 lagen mit 52-59 ms an der 50-ms-Schwelle der langen Tasks und fielen auf schnellen Runnern darunter): erst das Warten des Werkzeugs auf Ruhe nach dem Termin fängt ihn ein.
 * Soll: drei Zeilen: „Desktop: …“, „größte Antworten“, „Handy 4x CPU: …“ in dieser Reihenfolge, Zeit bis zum Termin ≥ 300 ms, LCP > 0, mindestens
 * ein langer Task von ≥ 25 ms, am Handy (4× CPU) mehr als doppelt so lang wie am Desktop; die Liste „größte Antworten“ nur beim Desktop. Ohne Playwright-Browser „übersprungen“ (browser-weiche).
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { browserDa } from './browser-weiche.mjs'
import { messeLeistung, versucheText } from './leistung-messen-urteil.mjs'
import { kopiere, laufe, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

if (!browserDa('leistung-messen.test', chromium)) process.exit()

const SEITE = `<!doctype html><meta charset="utf-8"><title>Kulisse</title><link rel="icon" href="data:,">
<h1 style="font-size:48px">Kalender Kulisse mit einer größeren Überschrift</h1><main id="m"></main>
<script>
setTimeout(() => { let s = 0; for (let i = 0; i < 8e7; i++) s += Math.sqrt(i) }, 900)
setTimeout(() => { document.getElementById('m').innerHTML = '<button class="ak-oeffnen">Termin</button>' }, 300)
</script>`

const wurzel = wegwerfWurzel('leistung-messen-test')
try {
  schreibe(wurzel, 'seite/index.html', SEITE)
  const adresse = `${pathToFileURL(join(wurzel, 'seite/index.html')).href}#/woche`
  kopiere(wurzel, 'tools/leistung-messen-haken.mjs')
  const skript = kopiere(wurzel, 'tools/leistung-messen.mjs', [["'https://anime-kalender.de/#/woche'", JSON.stringify(adresse)]])
  const muster = /^(Desktop|Handy 4x CPU): erster Termin nach (\d+) ms, LCP (\d+) ms, DCL (\d+) ms, lange Tasks (\d+) \(Summe (\d+) ms, max (\d+) ms\)$/
  const lesen = (r) => {
    const zeilen = r.stdout.trim().split('\n')
    return { r, zeilen, desktop: muster.exec(zeilen[0] ?? ''), antworten: zeilen[1], handy: muster.exec(zeilen[2] ?? '') }
  }
  // Ein ausgelasteter CI-Rechner kann den Desktop-Lauf strecken (Lauf 48874808383: Handy 227 ms gegen Desktop 277 ms). Nur der Zeitvergleich
  // und die Trace-Ereignisse (lange Tasks) werden bis zu dreimal wiederholt (Last verlängert nur, eine echte Drossel-Panne bleibt in jedem
  // Versuch rot); alle übrigen Prüfungen gelten für den gelungenen bzw. letzten Lauf.
  // Ein Lauf ohne lange Tasks zählt ebenfalls als Misserfolg (messeLeistung, Test: leistung-messen-urteil.test.mjs); fehlen sie in allen
  // Versuchen, ist das rot (kein Messausfall: das Werkzeug holt die Einträge selbst ab). Bei Misserfolg stehen alle Versuche im Log.
  const gemessen = messeLeistung(() => lesen(laufe(skript, [], { cwd: wurzel, frist: 90_000 })))
  const { r, zeilen, desktop, antworten, handy } = gemessen.ergebnis
  if (!gemessen.gelungen) console.log(versucheText(gemessen.alle))
  assert.equal(r.code, 0, r.aus)
  if (gemessen.nichtMessbar) console.log(`::warning::leistung-messen.test: nicht messbar, gestreckter Desktop (Summe > 230 ms) in ${gemessen.alle.length} Versuchen (Last des Runners, kein Befund über die Seite)`)
  assert.equal(zeilen.length, 3, r.stdout)
  assert.ok(desktop && handy, r.stdout)
  assert.equal(desktop[1], 'Desktop')
  assert.equal(handy[1], 'Handy 4x CPU')
  // Das Werkzeug kürzt den Pfad auf 50 Zeichen: bei langem Temp-Pfad (Mutationsläufer) fehlt das Ende „seite/index.html“.
  assert.match(antworten, /^ {2}größte Antworten: \/\S+ \d+ KB$/)
  for (const z of [desktop, handy]) {
    const [, , termin, lcp, , anzahl, summe, max] = z.map(Number)
    assert.ok(termin >= 300 && termin < 20_000, `erster Termin ${termin}`)
    assert.ok(lcp > 0, `LCP ${lcp}`)
    assert.ok(gemessen.nichtMessbar || (anzahl >= 1 && max >= 25 && summe >= max), `lange Tasks ${anzahl}, Summe ${summe}, max ${max}`)
  }
  // Das Handy rechnet mit vierfacher CPU-Drosselung länger an derselben festen Arbeit (gemessen 3,8- bis 4,8-fach; Schwelle 2-fach).
  assert.ok(gemessen.gelungen || gemessen.nichtMessbar, `Summe Handy ${handy[6]} ms gegen Desktop ${desktop[6]} ms (${gemessen.alle.length} Versuche)`)
} finally {
  raeumeAuf(wurzel)
}
console.log('leistung-messen.test: ok')
