/**
 * Test für tools/amazon-startseite-pruefen.cjs (Sandkasten-Probe der Amazon-Erweiterung): das Werkzeug läuft als Kindprozess in einer Wegwerf-Wurzel
 * mit einer Kopie von `extension/`. Heil: Exit 0 und je Probe die erwartete Zeile. Kaputt gebaute Kopien (eine Zeile der Erweiterung verändert):
 * das Werkzeug muss Exit 1 und die zugehörige Warnzeile liefern, sonst „misst“ es nichts. Der Zählstand des Knopfs „1 Prime-Titel · 1 Suchen offen“
 * kommt aus der Fixture des Werkzeugs, nicht aus `offene-amazon.js` (die schwankt täglich und wird hier nicht festgeschrieben).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WERKZEUG = fileURLToPath(new URL('./amazon-startseite-pruefen.cjs', import.meta.url))
const ERWEITERUNG = fileURLToPath(new URL('../extension', import.meta.url))

/** Fährt das Werkzeug in einer Wurzel mit Kopie der Erweiterung; `aenderung` = [Datei, suche, ersetze] (Treffer werden gezählt). */
function lauf(aenderung) {
  const wurzel = mkdtempSync(join(tmpdir(), 'amazon-startseite-'))
  try {
    cpSync(ERWEITERUNG, join(wurzel, 'extension'), { recursive: true })
    for (const [datei, suche, ersetze] of aenderung ?? []) {
      const pfad = join(wurzel, 'extension', datei)
      const text = readFileSync(pfad, 'utf8')
      const neu = suche instanceof RegExp ? text.replace(suche, ersetze) : text.split(suche).join(ersetze)
      assert.notEqual(neu, text, `Anker in ${datei} trifft nicht: ${String(suche).slice(0, 50)}`)
      writeFileSync(pfad, neu)
    }
    const r = spawnSync(process.execPath, [WERKZEUG], { cwd: wurzel, encoding: 'utf8', timeout: 60_000, windowsHide: true })
    return { status: r.status, aus: r.stdout, fehler: r.stderr }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const heil = lauf()
assert.equal(heil.status, 0, `heile Erweiterung: Exit 0 (stderr: ${heil.fehler.slice(0, 200)})`)
assert.equal(heil.fehler, '', 'heil: nichts auf stderr')
assert.equal((heil.aus.match(/^=== Adresse /gm) ?? []).length, 9, 'neun Adress-Läufe (die Stand-Probe trägt eine eigene Kopfzeile)')
assert.equal((heil.aus.match(/^=== Stand-Probe /gm) ?? []).length, 1, 'eine Stand-Probe')
assert.match(heil.aus, /Knopf nach dem Abruf: "1 Prime-Titel · 1 Suchen offen" — ok, zählt den Worker-Stand/, 'Stand-Probe zählt den Worker-Stand')
assert.match(heil.aus, /Frist: ok, letzterFortschritt nach dem Warten neu gesetzt/, 'Frist-Probe ok')
assert.match(heil.aus, /Durchgang \(nachricht\): ok, Ergebnis verbucht/, 'Durchgang mit Frame-Antwort verbucht')
assert.match(heil.aus, /Durchgang \(haengt\): ok, Ergebnis verbucht/, 'Durchgang mit hängendem Frame verbucht')
assert.match(heil.aus, /Kasten: 3 Zeile\(n\)\n {8}· Kein Treffer bei Prime\n {8}· 0 Karten gelesen, alle Empfehlungen\n {8}· Nicht bei Prime — melden/, 'leere Suche: drei Zeilen im Kasten')
assert.match(heil.aus, /Kasten: 2 Zeile\(n\)\n {8}· Nicht bei Prime — melden/, 'Suche mit Karten: Kasten mit Melde-Zeile')
assert.ok(!/⚠/.test(heil.aus), 'heil: keine Warnzeile')

/** Kaputte Kopien: Name, Änderung, erwartete Zeile; jede muss Exit 1 geben. */
const KAPUTT = [
  ['Frame-Antworten werden ignoriert', [['amazon.js', "marke !== 'ak-prime-frame' && marke !== 'ak-prime-frame-leben'", 'true']], /Durchgang \(nachricht\): Ergebnis NICHT verbucht/],
  ['Kasten wird nie gebaut', [['amazon.js', 'ak-amazon-suchhinweis', 'ak-amazon-xx'], ['amazon-kasten.js', 'ak-amazon-suchhinweis', 'ak-amazon-xx']], /⚠ Auf der Suchseite bleibt der Kasten leer/],
  [
    'Prime-Video-Seite ohne Titel baut keine Hülle',
    [['amazon.js', "else if (!document.querySelector('.ak-amazon-suchhinweis') && seiteGehtUnsAn()) {", 'else if (false) {']],
    /⚠ Auf der Prime-Video-Seite fehlt der Kasten — die Prüfliste ist nicht erreichbar\./,
  ],
  ['Suchseite baut keinen Suchhinweis', [['amazon.js', 'function zeigeSuchhinweis() {', 'function zeigeSuchhinweis() { return false']], /⚠ Auf der Suchseite bleibt der Kasten leer/],
  ['Kasten ohne Inhaltsbereich', [['amazon.js', 'ak-z-inhalt', 'ak-z-innen'], ['amazon-kasten.js', 'ak-z-inhalt', 'ak-z-innen']], /⚠ Auf der Suchseite bleibt der Kasten leer/],
  ['Melde-Zeile fehlt', [['amazon.js', "kastenKnopf('Nicht bei Prime — melden'", "kastenKnopf('Melden'"]], /⚠ Auf der leeren Suche fehlt „Nicht bei Prime — melden“\./],
  [
    'Geduldsfrist beginnt beim Skriptstart',
    [['amazon.js', /^\s+letzterFortschritt = Date\.now\(\)$/gm, ''], ['amazon-knopf-zeichnen.js', /^\s+letzterFortschritt = Date\.now\(\)$/gm, '']],
    /Frist: FALSCH, letzterFortschritt 0 ms nach Skriptstart statt 60000/,
  ],
  ['Worker-Stand wird nicht gelesen', [['prime-stand-ziele.js', "a.plattform === 'primevideo'", "a.plattform === 'nirgends'"]], /Knopf nach dem Abruf: .* FALSCH, erwartet „1 Prime-Titel · 1 Suchen offen“/],
]
for (const [name, aenderung, zeile] of KAPUTT) {
  const r = lauf(aenderung)
  assert.equal(r.status, 1, `${name}: Exit 1 (war ${r.status})`)
  assert.match(r.aus, zeile, `${name}: Warnzeile`)
  assert.match(r.fehler, /Der Suchkasten wird nicht erreicht, die Stand-Probe zählt falsch oder der Durchgang-Fall wirft\/verbucht nicht/, `${name}: Schlusszeile auf stderr`)
}
console.log('amazon-startseite-pruefen.test: ok')
