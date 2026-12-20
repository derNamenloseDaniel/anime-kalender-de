/**
 * Test für tools/melder-leiste-bild.mjs (Sichtbarkeit von Grenzfeld und Melde-Knopf der Durchlauf-Leiste im Browser): Das Werkzeug läuft
 * als Kopie in einer Wegwerf-Wurzel mit Kopien von `extension/melder.css` und `extension/melder.js` (headless, Netz gesperrt).
 * Grundlauf mit den echten Dateien: Exit 0, 12 Haken, Bild vorhanden. Je Fehlerfall wird genau eine Stelle des CSS (oder des Quelltexts)
 * geändert und die erwartete rote Zusicherung geprüft.
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { appendFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { browserDa } from './browser-weiche.mjs'
import { kopiere, laufe, raeumeAuf, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

if (!browserDa('melder-leiste-bild.test', chromium)) process.exit()

const rot = (aus) => aus.split('\n').filter((z) => z.startsWith('  ✗ ')).map((z) => z.slice(4))
const haken = (aus) => aus.split('\n').filter((z) => z.startsWith('  ✓ ')).length

const wurzel = wegwerfWurzel('melder-leiste-bild-test')
try {
  const skript = kopiere(wurzel, 'tools/melder-leiste-bild.mjs')
  kopiere(wurzel, 'tools/netz-sperre.mjs')
  kopiere(wurzel, 'extension/melder.js')
  kopiere(wurzel, 'extension/netflix-leiste-zeigen.js')
  const css = kopiere(wurzel, 'extension/melder.css')
  const bild = join(wurzel, 'docs/melder-leiste.png')

  // Grundlauf: echte Dateien, Bild an der Vorgabestelle (docs/ der Wurzel), alle Zusicherungen.
  const gut = laufe(skript, [], { cwd: wurzel })
  assert.equal(gut.code, 0, gut.aus)
  assert.equal(haken(gut.aus), 16, gut.aus)
  assert.deepEqual(rot(gut.aus), [])
  assert.ok(gut.aus.includes('Leiste: alle Zusicherungen erfüllt.'), gut.aus)
  assert.ok(existsSync(bild) && statSync(bild).size > 500, 'Bild fehlt')
  // Ziel als erstes Argument.
  const eigenes = join(wurzel, 'anders.png')
  assert.equal(laufe(skript, [eigenes], { cwd: wurzel }).code, 0)
  assert.ok(existsSync(eigenes))

  const mitCss = (regel) => {
    kopiere(wurzel, 'extension/melder.css')
    appendFileSync(css, `\n${regel}\n`)
    return laufe(skript, [], { cwd: wurzel })
  }
  const FAELLE = [
    ['Knopf unsichtbar', '.ak-grenzknopf { visibility: hidden !important; }', [/^Melde-Knopf: nicht versteckt \(block\/hidden\/1\)$/]],
    ['Knopf ausgeblendet', '.ak-grenzknopf { display: none !important; }', [/^Melde-Knopf: nicht versteckt \(none\//, /^Melde-Knopf: hat Fläche \(0×0\)/]],
    ['Feld durchsichtig', '.ak-grenzfeld { opacity: 0 !important; }', [/^Grenzfeld: nicht versteckt \(block\/visible\/0\)$/]],
    ['Knopf außerhalb des Fensters', '.ak-grenzknopf { position: fixed !important; left: 5000px !important; top: 0 !important; }', [/^Melde-Knopf: liegt im Fenster \(x 5000, y 0\)$/, /^Feld und Knopf stehen in einer Zeile/]],
    ['Knopf in der zweiten Zeile', '.ak-grenzknopf { position: fixed !important; left: 0 !important; top: 300px !important; }', [/^Feld und Knopf stehen in einer Zeile \(y \d+ \/ 300\)$/, /^der Knopf steht rechts vom Feld/]],
    ['etwas liegt über dem Knopf', 'body::after { content: ""; position: fixed; inset: 0; z-index: 2147483647; }', [/^Grenzfeld: nichts liegt darüber \(BODY\)$/, /^Melde-Knopf: nichts liegt darüber \(BODY\)$/]],
    ['Feld ohne Breite', '.ak-grenzfeld { width: 0 !important; min-width: 0 !important; padding: 0 !important; border: 0 !important; }', [/^Grenzfeld: hat Fläche \(0×\d+\)$/]],
    ['Knopf ohne Höhe', '.ak-grenzknopf { height: 0 !important; min-height: 0 !important; padding: 0 !important; border: 0 !important; overflow: hidden !important; font-size: 0 !important; line-height: 0 !important; }', [/^Melde-Knopf: hat Fläche \(\d+×0\)$/]],
    ['Knopf links außerhalb', '.ak-grenzknopf { position: fixed !important; left: -500px !important; top: 100px !important; }', [/^Melde-Knopf: liegt im Fenster \(x -500, y 100\)$/]],
    ['Knopf oben außerhalb', '.ak-grenzknopf { position: fixed !important; left: 100px !important; top: -500px !important; }', [/^Melde-Knopf: liegt im Fenster \(x 100, y -500\)$/]],
    ['Knopf unten außerhalb', '.ak-grenzknopf { position: fixed !important; left: 100px !important; top: 5000px !important; }', [/^Melde-Knopf: liegt im Fenster \(x 100, y 5000\)$/]],
    // Grenzfälle: genau am Rand bzw. an der Toleranz ist es noch in Ordnung (Zeilen, die NICHT rot sein dürfen).
    ['Knopf bündig am rechten Rand', '.ak-grenzknopf { position: fixed !important; right: 0 !important; left: auto !important; top: 100px !important; }', [], [/^Melde-Knopf: liegt im Fenster/]],
    ['Knopf bündig am unteren Rand', '.ak-grenzknopf { position: fixed !important; left: 100px !important; bottom: 0 !important; top: auto !important; }', [], [/^Melde-Knopf: liegt im Fenster/]],
    ['Knopf 4 px tiefer', '.ak-grenzknopf { position: relative !important; top: 4px !important; }', [], [/^Feld und Knopf stehen in einer Zeile/]],
    ['Knopf 5 px tiefer', '.ak-grenzknopf { position: relative !important; top: 5px !important; }', [/^Feld und Knopf stehen in einer Zeile \(y \d+ \/ \d+\)$/]],
    ['Knopf 8 px nach links', '.ak-grenzknopf { position: relative !important; left: -8px !important; }', [], [/^der Knopf steht rechts vom Feld/]],
    ['Knopf 9 px nach links', '.ak-grenzknopf { position: relative !important; left: -9px !important; }', [/^der Knopf steht rechts vom Feld/]],
  ]
  for (const [name, regel, erwartet, nicht = []] of FAELLE) {
    const r = mitCss(regel)
    const z = rot(r.aus)
    assert.equal(r.code, z.length ? 1 : 0, `${name}\n${r.aus}`)
    if (erwartet.length) assert.equal(r.code, 1, `${name}\n${r.aus}`)
    for (const muster of erwartet) assert.ok(z.some((x) => muster.test(x)), `${name}: ${muster} fehlt in ${z.join(' | ')}`)
    for (const muster of nicht) assert.ok(!z.some((x) => muster.test(x)), `${name}: ${muster} darf nicht rot sein: ${z.join(' | ')}`)
    assert.ok(z.length === 0 || r.aus.includes(`${z.length} Zusicherung(en) rot.`), `${name}\n${r.aus}`)
  }
  kopiere(wurzel, 'extension/melder.css')

  // Die Klassennamen müssen im Quelltext stehen: fehlt eine (und die Ausweichstelle „ak-durchlauf ak-grenze“, die jede Prüfung der Namen miterfüllt), ist die Struktur-Zusicherung rot.
  const quelle = kopiere(wurzel, 'extension/melder.js', [["'ak-durchlauf-leiste'", "'ak-andere-leiste'"], ['ak-durchlauf ak-grenze', 'ak-durchlauf ak-andere']])
  const ohneKlasse = laufe(skript, [], { cwd: wurzel })
  assert.ok(quelle.endsWith('melder.js'))
  assert.equal(ohneKlasse.code, 1, ohneKlasse.aus)
  assert.deepEqual(rot(ohneKlasse.aus), ['melder.js nennt .ak-durchlauf-leiste'])
} finally {
  raeumeAuf(wurzel)
}
console.log('melder-leiste-bild.test: ok')
