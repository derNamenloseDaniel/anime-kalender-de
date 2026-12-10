/**
 * Test für tools/disney-gegenprobe.js (Konsolen-Skript für die Disney+-Serienseite): Es fragt den Mitleser per `postMessage` nach der Folgenliste
 * und ruft genau EINE Folge (die erste mit `playbackId`) ab. Das Skript läuft hier unverändert in einem `vm`-Kontext mit einem nachgebauten
 * `window` (Nachrichtenbus), einem Mitleser als Attrappe, zählbaren Zeitgebern und einer aufzeichnenden Konsole. Keine Uhr, kein Netz.
 * Fälle: Mitleser schweigt (Frist 20 s, danach Meldung), Mitleser ohne Token, Liste ohne Kennung, Fehlerantwort, Erfolg (nur die erste Folge
 * wird abgefragt, die Tonspuren erscheinen in der Ausgabe), fremde Absender und fremde Marken werden überhört.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const quelle = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'disney-gegenprobe.js'), 'utf8')

/** Eine Seite mit Mitleser: `mitleser(nachricht, antworte)` bekommt jede Steuer-Nachricht und darf mit `antworte(daten)` zurückschreiben. */
async function laufe(mitleser) {
  const hoerer = new Set()
  const zeiten = []
  const gesendet = []
  const zeilen = []
  const fenster = {
    addEventListener: (art, fn) => art === 'message' && hoerer.add(fn),
    removeEventListener: (art, fn) => art === 'message' && hoerer.delete(fn),
    postMessage: (nachricht) => {
      nachricht = JSON.parse(JSON.stringify(nachricht)) // aus dem vm-Kontext in diesen Bereich holen
      gesendet.push(nachricht)
      // Wie im Browser: Zustellung nie sofort, sondern im nächsten Takt.
      queueMicrotask(() => mitleser(nachricht, (daten, quelleDerNachricht = fenster) => [...hoerer].forEach((h) => h({ source: quelleDerNachricht, data: daten }))))
    },
    setTimeout: (fn, ms) => zeiten.push({ fn, ms, offen: true }) - 1,
    clearTimeout: (id) => {
      if (zeiten[id]) zeiten[id].offen = false
    },
    console: { log: (...a) => zeilen.push(a.filter((x) => !String(x).startsWith('color:')).join(' ')) },
  }
  const sandkasten = { window: fenster, setTimeout: fenster.setTimeout, clearTimeout: fenster.clearTimeout, console: fenster.console }
  vm.runInNewContext(quelle, sandkasten, { filename: 'disney-gegenprobe.js' })
  const takt = () => new Promise((fertig) => setImmediate(fertig))
  for (let i = 0; i < 5; i++) await takt()
  return { gesendet, zeilen, zeiten, hoerer, get text() { return zeilen.join('\n') }, takt }
}

const FOLGEN = [
  { staffel: 1, nummer: 1, titel: 'Pilot', playbackId: 'pb-1' },
  { staffel: 1, nummer: 2, titel: 'Zweite', playbackId: 'pb-2' },
]

// 1. Mitleser schweigt: die erste Frage hängt mit 20 s Frist; läuft sie ab, kommt die Meldung „Keine Antwort vom Mitleser“.
{
  const r = await laufe(() => {})
  assert.equal(r.gesendet.length, 1)
  assert.deepEqual(r.gesendet[0], { marke: 'ak-disney-steuer', frageListe: true })
  assert.equal(r.zeiten.length, 1)
  assert.equal(r.zeiten[0].ms, 20000, 'Frist der Listenfrage: 20 Sekunden')
  assert.equal(r.hoerer.size, 1, 'während der Frist hört das Skript zu')
  r.zeiten[0].fn()
  await r.takt()
  assert.equal(r.hoerer.size, 0, 'nach Fristablauf wird der Hörer entfernt')
  assert.match(r.text, /Keine Antwort vom Mitleser/)
  assert.equal(r.gesendet.length, 1, 'ohne Liste wird keine Folge abgefragt')
}

// 2. Mitleser noch ohne Token.
{
  const r = await laufe((n, antworte) => antworte({ marke: 'ak-disney', folgen: FOLGEN, bereit: false }))
  assert.match(r.text, /noch kein Token/)
  assert.equal(r.gesendet.length, 1, 'ohne Token keine Folgenabfrage')
}

// 3. Liste ohne Kennung: „0 Folge(n)“ und Abbruch.
{
  const r = await laufe((n, antworte) => antworte({ marke: 'ak-disney', folgen: [{ staffel: 1, nummer: 1, titel: 'ohne' }], bereit: true }))
  assert.match(r.text, /0 Folge\(n\) mit Kennung gefunden/)
  assert.match(r.text, /Ohne Kennung geht es nicht weiter/)
  assert.equal(r.gesendet.length, 1)
}

// 4. Erfolg: genau eine Abfrage, und zwar für die erste Folge mit Kennung (die erste Folge der Liste hat keine).
{
  const folgen = [{ staffel: 1, nummer: 1, titel: 'ohne Kennung' }, ...FOLGEN]
  const r = await laufe((n, antworte) => {
    if (n.frageListe) {
      antworte({ marke: 'ak-disney', zwischenstand: 1 }) // keine Folgenliste: zählt nicht als Antwort
      antworte({ marke: 'ak-disney', folgen, bereit: true })
    }
    else if (n.playbackId) antworte({ marke: 'ak-disney', antwortFuer: n.playbackId, sprachen: ['de', 'ja'] })
  })
  assert.equal(r.gesendet.length, 2, 'Listenfrage plus genau eine Folgenabfrage')
  assert.deepEqual(r.gesendet[1], { marke: 'ak-disney-steuer', playbackId: 'pb-1' })
  assert.match(r.text, /2 Folge\(n\) mit Kennung gefunden/)
  assert.match(r.text, /Frage genau eine Folge ab: 1×1 — Pilot/)
  assert.match(r.text, /Tonspuren: de, ja/)
  assert.match(r.text, /Startseite neu laden/)
  assert.equal(r.zeiten.length, 2)
  assert.equal(r.zeiten[1].ms, 20000, 'Frist der Folgenabfrage: 20 Sekunden')
  assert.equal(r.zeiten[0].offen, false, 'die Frist der Listenfrage ist nach der Antwort gelöscht')
  assert.equal(r.zeiten[1].offen, false, 'die Frist der Folgenabfrage ist nach der Antwort gelöscht')
  assert.equal(r.hoerer.size, 0, 'am Ende hört niemand mehr zu')
}

// 5. Folge ohne Staffel und Nummer: Platzhalter „?“; Fehlerantwort wird gemeldet.
{
  const r = await laufe((n, antworte) => {
    if (n.frageListe) antworte({ marke: 'ak-disney', folgen: [{ playbackId: 'pb-x' }], bereit: true })
    else antworte({ marke: 'ak-disney', antwortFuer: n.playbackId, fehler: 'HTTP 403' })
  })
  assert.match(r.text, /Frage genau eine Folge ab: \?×\? — $/m)
  assert.match(r.text, /Fehlgeschlagen: HTTP 403/)
  assert.doesNotMatch(r.text, /Tonspuren/)
}

// 6. Keine Antwort auf die Folgenabfrage: Meldung nach Fristablauf.
{
  const r = await laufe((n, antworte) => {
    if (n.frageListe) antworte({ marke: 'ak-disney', folgen: FOLGEN, bereit: true })
  })
  assert.equal(r.zeiten.length, 2)
  r.zeiten[1].fn()
  await r.takt()
  assert.match(r.text, /Keine Antwort auf den Playback-Abruf/)
  assert.doesNotMatch(r.text, /Tonspuren/)
}

// 7. Fremde Absender, fremde Marken und Antworten für eine andere Folge werden überhört.
{
  const r = await laufe((n, antworte) => {
    if (n.frageListe) {
      antworte({ marke: 'ak-disney', folgen: FOLGEN, bereit: true }, { anderesFenster: true })
      antworte({ marke: 'fremd', folgen: FOLGEN, bereit: true })
      antworte(null)
    }
  })
  assert.equal(r.gesendet.length, 1, 'Antworten von fremden Absendern/Marken lösen keine Folgenabfrage aus')
  assert.equal(r.hoerer.size, 1, 'der Hörer wartet weiter auf die echte Antwort')
}
{
  const r = await laufe((n, antworte) => {
    if (n.frageListe) antworte({ marke: 'ak-disney', folgen: FOLGEN, bereit: true })
    else {
      antworte({ marke: 'ak-disney', antwortFuer: 'pb-2', sprachen: ['en'] })
      antworte({ marke: 'ak-disney', antwortFuer: n.playbackId, sprachen: ['de'] })
    }
  })
  assert.match(r.text, /Tonspuren: de$/m, 'die Antwort für eine andere Folge zählt nicht')
  assert.doesNotMatch(r.text, /Tonspuren: en/)
}

console.log('disney-gegenprobe.test: Frist, Token, Kennung, genau eine Folge, Fehler, fremde Nachrichten')
