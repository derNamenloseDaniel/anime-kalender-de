/**
 * Test für tools/melder-leiste-pruefen.cjs (Logik der Durchlauf-Leiste am Quelltext der Erweiterung): Das Werkzeug läuft als Kopie
 * in einer Wegwerf-Wurzel mit Kopien der Erweiterungsdateien, die es liest; je Fall ändert der Test genau eine Stelle und erwartet
 * genau die rote Zusicherung dazu (Zeilen mit „✗“), alle anderen bleiben grün. Soll: unveränderte Kopie = Exit 0, 21 Haken.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO, kopiere, laufe, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

const DATEIEN = ['kontext', 'sichtbarer-takt', 'box', 'titel-bindung', 'netflix-titelfenster', 'netflix-uebernahme', 'netflix-erinnern', 'netflix-durchgang-steuerung', 'netflix-zurueckgestellt', 'netflix-staffelzaehlung', 'netflix-dialog', 'netflix-leiste-zeigen', 'melder', 'amazon', 'disney', 'pruefstand-zeit']

const rot = (aus) => aus.split('\n').filter((z) => z.startsWith('  ✗ ')).map((z) => z.slice(4).replace(/ — .*$/, ''))
const haken = (aus) => aus.split('\n').filter((z) => z.startsWith('  ✓ ')).length

const wurzel = wegwerfWurzel('melder-leiste-pruefen-test')
try {
  const skript = kopiere(wurzel, 'tools/melder-leiste-pruefen.cjs')
  for (const d of DATEIEN) kopiere(wurzel, `extension/${d}.js`)
  kopiere(wurzel, 'extension/manifest.json')
  kopiere(wurzel, 'extension/test-lader.cjs')

  /** Ändert genau eine Stelle (`alt` einmal vorhanden), fährt das Werkzeug, stellt die Datei danach wieder her. */
  const mit = (datei, alt, neu, alle = false) => {
    kopiere(wurzel, datei, [[alt, neu, alle]])
    try {
      return laufe(skript, [], { cwd: wurzel })
    } finally {
      kopiere(wurzel, datei)
    }
  }

  const gut = laufe(skript, [], { cwd: wurzel })
  assert.equal(gut.code, 0, gut.aus)
  assert.equal(haken(gut.aus), 21, gut.aus)
  assert.deepEqual(rot(gut.aus), [])
  assert.ok(gut.aus.includes('Leisten-Logik: alle Zusicherungen erfüllt.'))

  const FAELLE = [
    ['der Zweig der Randprobe fehlt', 'extension/netflix-leiste-zeigen.js', 'if (DURCHLAUF.randOffen && !DURCHLAUF.laeuft) {', 'if (DURCHLAUF.randOffen && DURCHLAUF.laeuft) {', ['es gibt einen Zweig für die uneinheitliche Randprobe', 'er legt das Grenzfeld an', 'er legt den Melde-Knopf an', 'beide werden sichtbar geschaltet', 'der Knopf hängt am Feld, nicht an der Leiste']],
    ['das Grenzfeld wird nicht angelegt', 'extension/netflix-leiste-zeigen.js', "DURCHLAUF.grenzFeld = document.createElement('input')", "DURCHLAUF.grenzFeld = document.getElementById('input')", ['er legt das Grenzfeld an']],
    ['der Melde-Knopf wird nicht angelegt', 'extension/netflix-leiste-zeigen.js', "DURCHLAUF.grenzeMeldenKnopf = document.createElement('button')", "DURCHLAUF.grenzeMeldenKnopf = document.getElementById('button')", ['er legt den Melde-Knopf an']],
    ['das Feld bleibt versteckt', 'extension/netflix-leiste-zeigen.js', 'DURCHLAUF.grenzFeld.hidden = false', 'DURCHLAUF.grenzFeld.hidden = true', ['beide werden sichtbar geschaltet']],
    ['der Knopf bleibt versteckt', 'extension/netflix-leiste-zeigen.js', 'DURCHLAUF.grenzeMeldenKnopf.hidden = false', 'DURCHLAUF.grenzeMeldenKnopf.hidden = true', ['beide werden sichtbar geschaltet']],
    ['der Knopf hängt nicht am Feld', 'extension/netflix-leiste-zeigen.js', 'DURCHLAUF.grenzFeld.after(DURCHLAUF.grenzeMeldenKnopf)', 'DURCHLAUF.grenzFeld.append(DURCHLAUF.grenzeMeldenKnopf)', ['der Knopf hängt am Feld, nicht an der Leiste']],
    ['das Feld wird beim Abräumen nicht genullt', 'extension/netflix-leiste-zeigen.js', 'DURCHLAUF.grenzFeld = null', 'DURCHLAUF.grenzFeld = undefined', ['beim Abräumen der Leiste werden Feld und Knopf genullt']],
    ['der Knopf wird beim Abräumen nicht genullt', 'extension/netflix-leiste-zeigen.js', 'DURCHLAUF.grenzKnopf = null', 'DURCHLAUF.grenzKnopf = undefined', ['beim Abräumen der Leiste werden Feld und Knopf genullt']],
    ['ein Feld trägt zwei Elemente', 'extension/netflix-leiste-zeigen.js', "DURCHLAUF.grenzeMeldenKnopf = document.createElement('button')", "DURCHLAUF.grenzFeld = document.createElement('button')", ['er legt den Melde-Knopf an', 'kein Feld von DURCHLAUF trägt zwei verschiedene Elemente']],
    ['der Serientitel schlägt document.title nicht', 'extension/melder.js', "titel: (stand.serientitel || stand.titel || '')", "titel: (stand.titel || stand.serientitel || '')", ['der Serientitel der Seite schlägt document.title']],
    ['melder.js meldet keine Vorfälle', 'extension/melder.js', 'async function vorfallMelden(', 'async function vorfallSenden(', ['melder.js kennt vorfallMelden()']],
    ['amazon.js kennt den Endpunkt nicht', 'extension/amazon.js', "'/vorfall'", "'/meldung'", ['amazon.js kennt den Endpunkt /vorfall']],
    ['disney.js meldet nie einen Vorfall', 'extension/disney.js', 'void vorfallMelden(', 'vorfallMelden(', ['disney.js meldet mindestens einen Vorfall']],
    ['disney.js nimmt den Prüfstand nicht als Maß', 'extension/disney.js', 'globalThis.akGemeldetSeit(', 'globalThis.akAndere(', ['disney.js nimmt den Prüfstand-Zeitpunkt als Maß für „gemeldet"']],
    ['pruefstand-zeit.js stellt den Maßstab nicht bereit', 'extension/pruefstand-zeit.js', 'globalThis.akGemeldetSeit = async', 'globalThis.akAndere = async', ['pruefstand-zeit.js stellt den Maßstab bereit']],
  ]
  for (const [name, datei, alt, neu, erwartet] of FAELLE) {
    const r = mit(datei, alt, neu, alt === 'void vorfallMelden(')
    assert.equal(r.code, 1, `${name}\n${r.aus}`)
    assert.deepEqual(rot(r.aus), erwartet, `${name}\n${r.aus}`)
    assert.ok(r.aus.includes(`${erwartet.length} Zusicherung(en) rot.`), `${name}\n${r.aus}`)
  }

  // Manifest: pruefstand-zeit.js fehlt ganz bzw. steht erst nach disney.js (Reihenfolge der Inhaltsskripte).
  const manifest = JSON.parse(readFileSync(join(REPO, 'extension/manifest.json'), 'utf8'))
  const mitManifest = (aendere) => {
    const m = structuredClone(manifest)
    aendere(m.content_scripts)
    schreibe(wurzel, 'extension/manifest.json', JSON.stringify(m))
    return laufe(skript, [], { cwd: wurzel })
  }
  const ohneZeit = mitManifest((s) => s.forEach((e) => { e.js = (e.js ?? []).filter((d) => d !== 'pruefstand-zeit.js') }))
  assert.deepEqual(rot(ohneZeit.aus), ['pruefstand-zeit.js wird vor disney.js geladen'], ohneZeit.aus)
  const spaet = mitManifest((s) => { s[0].js = ['disney.js', ...(s[0].js ?? [])] })
  assert.deepEqual(rot(spaet.aus), ['pruefstand-zeit.js wird vor disney.js geladen'], spaet.aus)
  const ohneDisney = mitManifest((s) => s.forEach((e) => { e.js = (e.js ?? []).filter((d) => d !== 'disney.js') }))
  assert.deepEqual(rot(ohneDisney.aus), ['pruefstand-zeit.js wird vor disney.js geladen'], ohneDisney.aus)
  kopiere(wurzel, 'extension/manifest.json')

  // Absturz beim Laden: die Datei wirft, das Werkzeug bricht nach der ersten Zusicherung ab.
  const absturz = mit('extension/melder.js', "const WORKER = 'https://newsletter.animekalender.workers.dev/pruefung'", "const WORKER = (() => { throw new Error('Kulisse') })()")
  assert.equal(absturz.code, 1)
  assert.ok(absturz.aus.includes('✗ melder.js lädt ohne Absturz — Kulisse') && absturz.aus.includes('1 Zusicherung(en) rot.'), absturz.aus)
  assert.ok(!absturz.aus.includes('Die Leiste nach einer uneinheitlichen Randprobe'), 'nach dem Absturz geht es nicht weiter')
} finally {
  raeumeAuf(wurzel)
}
console.log('melder-leiste-pruefen.test: ok')
