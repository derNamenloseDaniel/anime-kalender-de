/**
 * Im Prüffenster des Durchgangs gilt nichts als Player, auf der offenen Seite schon (Das Dschungelbuch, 30.12.2026).
 * Aufruf: node --require ./test-kontext.cjs amazon-player-frame.test.cjs
 */
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

let fehler = 0
let zusicherungen = 0
const pruefe = (name, ok) => {
  zusicherungen++
  if (!ok) fehler++
  console.log(`  ${ok ? '✓' : '✗'} ${name}`)
}
const code = fs.readFileSync(path.join(__dirname, 'amazon-player.js'), 'utf8')

/** `imPlayer()` auf einer Seite mit diesem Container und diesen Videos. */
function imPlayer({ name = '', oben = false, container = 0, videos = [] }) {
  const window = { name, innerHeight: 900 }
  window.top = oben ? window : {}
  const document = {
    querySelector: (wahl) => (container && wahl === '.webPlayerSDKContainer' ? { offsetHeight: container } : null),
    getElementsByTagName: () => videos,
  }
  const k = vm.createContext({ window, document })
  vm.runInContext(code, k)
  return k.akAmazonImPlayer()
}
const LAUT = [{ muted: false, readyState: 4, offsetHeight: 720 }]
const PRUEFFENSTER = { name: 'ak-durchgang' }

pruefe('Prüffenster: Player-Container mit Vorschauvideo zählt nicht', imPlayer({ ...PRUEFFENSTER, container: 720 }) === false)
pruefe('Prüffenster: lautes Video zählt nicht', imPlayer({ ...PRUEFFENSTER, videos: LAUT }) === false)
pruefe('Gegenprobe: offene Seite mit Player-Container', imPlayer({ oben: true, container: 720 }) === true)
pruefe('Gegenprobe: offene Seite mit lautem Video', imPlayer({ oben: true, videos: LAUT }) === true)
pruefe('Gegenprobe: offene Seite, deren Fenster zufällig so heißt', imPlayer({ ...PRUEFFENSTER, oben: true, container: 720 }) === true)
pruefe('Gegenprobe: fremdes Fenster in der Seite', imPlayer({ name: 'werbung', container: 720 }) === true)
pruefe('Übersicht ohne Player', imPlayer({ oben: true }) === false)

console.log(fehler ? `${fehler} Fehler` : `${zusicherungen} Zusicherungen`)
process.exit(fehler ? 1 : 0)
