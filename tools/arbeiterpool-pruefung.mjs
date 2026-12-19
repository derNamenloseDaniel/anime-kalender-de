/**
 * Prüfung von `tools/arbeiterpool.mjs` und `tools/git-stand-wache.mjs` (läuft in `check:workflows` vor `tests-alle`).
 * Bewusst keine `*.test.mjs`: `tests-alle` startete sie sonst selbst über den Pool, den sie prüfen soll.
 * Aufruf: `node tools/arbeiterpool-pruefung.mjs`
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beendeBaum, dauerZeilen, FRIST_S, laufePool, letzteZeilen, taskkillArgs } from './arbeiterpool.mjs'
import { gitStand, veraenderte } from './git-stand-wache.mjs'

const knoten = (code) => ({ befehl: process.execPath, args: ['-e', code], env: process.env })
const schreibe = (text, kanal = 'stdout') => `process.${kanal}.write(${JSON.stringify(text)})`
const warte = (ms) => `setTimeout(() => {}, ${ms})`

/** Zustandsbuchstabe aus dem Inhalt von /proc/<pid>/stat („pid (name) Z …“; der Name darf Klammern enthalten, daher ab der letzten). */
const zustandAusStat = (stat) => stat.slice(stat.lastIndexOf(')') + 2).split(' ')[0]

/** Lebt der Prozess? Ein Zombie (beendet, nur nicht abgeräumt, etwa ohne Init-Prozess im Container) zählt als beendet; ohne /proc gilt kill(pid, 0). */
function lebt(pid) {
  try {
    process.kill(pid, 0)
  } catch {
    return false
  }
  try {
    return !['Z', 'X'].includes(zustandAusStat(readFileSync(`/proc/${pid}/stat`, 'utf8')))
  } catch {
    return true
  }
}

/** Wartet bis zu `grenzeMs`, bis der Prozess beendet ist; fragt in kurzen Abständen, statt eine feste Wartezeit zu raten. */
async function wirdBeendet(pid, grenzeMs = 10_000) {
  for (let t = 0; t < grenzeMs; t += 50) {
    if (!lebt(pid)) return true
    await new Promise((r) => setTimeout(r, 50))
  }
  return !lebt(pid)
}

/** Läuft den Pool und fängt dessen Ausgabe ab: [Ergebnis, Zeilen in Ausgabereihenfolge]. */
async function fange(auftraege, optionen) {
  const zeilen = []
  const stdout = process.stdout.write
  const stderr = process.stderr.write
  process.stdout.write = (d) => zeilen.push(String(d)) > 0
  process.stderr.write = (d) => zeilen.push(String(d)) > 0
  try {
    const ergebnis = await laufePool(auftraege, { meldung: (i) => zeilen.push(`#${i}|`), ...optionen })
    return [ergebnis, zeilen.join('')]
  } finally {
    process.stdout.write = stdout
    process.stderr.write = stderr
  }
}

/** Acht Aufträge, spätere fertig früher; Auftrag 5 rot mit Exit 3. */
const acht = (rotNr = 5) =>
  Array.from({ length: 8 }, (_, i) =>
    knoten(`setTimeout(() => { ${schreibe(`aus${i};`)}; process.exitCode = ${i === rotNr ? 3 : 0} }, ${(8 - i) * 40})`),
  )

{
  const [e, text] = await fange(acht(), { alle: true, n: 3 })
  assert.equal(e.gelaufen, 8, 'alle acht Aufträge sind gelaufen')
  assert.deepEqual(e.rote, [{ index: 5, status: 3, netz: false, ende: ['aus5;'] }], 'Auftrag 5 ist rot, mit seinem Exit-Code')
  const erwartet = Array.from({ length: 8 }, (_, i) => `#${i}|aus${i};`).join('')
  assert.equal(text, erwartet, 'Ausgabe je Auftrag steht in Auftragsreihenfolge, auch die des roten')
  console.log('  ✓ alle laufen, Ausgabe in Reihenfolge, roter Auftrag mit Exit-Code')
}
{
  // Nur Untergrenzen aus dem Fallaufbau: Ein Auftrag läuft mindestens so lange wie sein Timer (Last verlängert nur, nie darunter; 10 % Spiel für
  // frühe Timer). Verglichen wird nie ein Auftrag mit einem anderen (Start und Ende jedes Prozesses schwanken mit der Last um mehr als 30 ms).
  const wartezeiten = [300, 900, 0]
  const [e] = await fange(wartezeiten.map((ms) => knoten(warte(ms))), { alle: true, n: 3 })
  assert.ok(e.sekunden.every((s) => typeof s === 'number' && s > 0), 'jeder gelaufene Auftrag hat eine Laufzeit')
  wartezeiten.forEach((ms, i) => assert.ok(e.sekunden[i] >= ms * 0.0009, `Laufzeit gehört zum Auftrag (Index ${i}), nicht zur Fertigstellung: mindestens ${ms} ms, gemessen ${e.sekunden[i]} s`))
  assert.deepEqual(dauerZeilen(['a', 'b', 'c', 'd'], [1.5, 30, undefined, 7], 2), ['   30.0 s  b', '    7.0 s  d', '   38.5 s  Summe aller 3 Prüfungen'], 'langsamste zuerst, Summe über alle Gelaufenen, ungelaufene fehlen')
  const dreissig = Array.from({ length: 30 }, (_, i) => `p${i}`)
  const z = dauerZeilen(dreissig, dreissig.map((_, i) => i + 1))
  assert.equal(z.length, 26, 'Standard zeigt 25 langsamste plus Summe')
  assert.ok(z[0].endsWith('p29') && z[24].endsWith('p5'), 'die 25 langsamsten, längste zuerst')
  assert.ok(z[25].includes('465.0 s') && z[25].includes('Summe aller 30'), 'Summe zählt alle 30, nicht nur die gezeigten')
  console.log('  ✓ Laufzeit je Auftrag und Dauer-Zeilen')
}
{
  let aktiv = 0
  let spitze = 0
  const zaehle = (a) => ({
    ...a,
    vorher: () => spitze = Math.max(spitze, ++aktiv),
    nachher: () => {
      aktiv--
      return null
    },
  })
  await fange(acht(-1).map(zaehle), { alle: true, n: 3 })
  assert.equal(spitze, 3, 'genau N Aufträge gleichzeitig, nicht mehr und nicht weniger')
  console.log('  ✓ Parallelität erreicht N und überschreitet es nicht')
}
{
  const [e] = await fange(acht(1), { alle: false, n: 1 })
  assert.equal(e.gelaufen, 2, 'ohne --alle startet nach dem ersten roten Auftrag keiner mehr')
  assert.deepEqual(e.rote, [{ index: 1, status: 3, netz: false, ende: ['aus1;'] }])
  console.log('  ✓ ohne --alle: nach dem ersten roten kein weiterer Start')
}
{
  const [e, text] = await fange(acht(3), { alle: false, n: 1, anfang: [3] })
  assert.equal(e.gelaufen, 1, 'ein vorgezogener roter Auftrag stoppt die übrigen')
  assert.equal(text, '#3|aus3;', 'seine Ausgabe geht nicht verloren, obwohl davor nichts lief')
  console.log('  ✓ vorgezogener roter Auftrag: Ausgabe bleibt erhalten')
}
{
  const zehn = Array.from({ length: 10 }, (_, i) => [i % 2 ? 2 : 1, `z${i}

`])
  assert.deepEqual(letzteZeilen(zehn), ['z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8', 'z9'], 'acht letzte nicht leere Zeilen, beide Kanäle in Reihenfolge')
  assert.deepEqual(letzteZeilen(zehn, 1), ['z9'], 'genau eine Zeile bei n = 1')
  assert.deepEqual(letzteZeilen([]), [], 'ohne Ausgabe keine Zeilen')
  console.log('  ✓ letzteZeilen: Kürzung, Kanäle, leer')
}
if (process.platform === 'win32') {
  console.log('  übersprungen: Signal-Fall (Windows kennt keine Signale als Beendigungsgrund)')
} else {
  const [e, text] = await fange([knoten(`${schreibe('vorher\n')}; process.kill(process.pid, 'SIGKILL')`)], { alle: true })
  assert.deepEqual(e.rote, [{ index: 0, status: 1, netz: false, ende: ['vorher', 'Prozess durch Signal SIGKILL beendet (kein Exit-Code).'] }])
  assert.match(text, /SIGKILL/)
  console.log('  ✓ Signal-Tod nennt das Signal in der Ausgabe')
}
{
  const a = knoten(schreibe('ok'))
  a.nachher = () => 'Nachprüfung rot'
  const [e, text] = await fange([a], { alle: true })
  assert.deepEqual(e.rote, [{ index: 0, status: 1, netz: false, ende: ['okNachprüfung rot'] }], 'ein Fehltext von nachher macht den Auftrag rot')
  assert.match(text, /Nachprüfung rot/)
  console.log('  ✓ nachher() kann einen grünen Auftrag rot machen')
}
{
  const a = knoten(`${warte(150)}; ${schreibe('spaet')}`)
  const [e, text] = await fange([a], { alle: true })
  assert.equal(e.gelaufen, 1, 'der Pool wartet auf den letzten Auftrag')
  assert.match(text, /spaet/)
  console.log('  ✓ Pool kehrt erst nach dem letzten Auftrag zurück')
}
{
  const haenger = knoten(
    `const k = require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' }); ${schreibe('kind=')}; process.stdout.write(String(k.pid) + '\\n'); setTimeout(() => {}, 60000)`,
  )
  const schnell = knoten(schreibe('flott'))
  const [e, text] = await fange([schnell, haenger, knoten(schreibe('auch'))], { alle: true, n: 3, fristS: 1.5 })
  assert.deepEqual(e.rote.map((r) => [r.index, r.status]), [[1, 1]], 'nur der Hänger ist rot, mit Exit 1; die schnellen bleiben grün')
  assert.equal(e.rote[0].ende.at(-1), 'Frist 1.5 s überschritten, Prozess samt Kindern beendet.', 'Meldung steht als letzte Zeile, davor die Ausgabe des Hängers')
  assert.ok(e.sekunden[1] < 45, 'der Pool kehrt nach der Frist zurück, nicht nach dem Hänger (der würde 60 s laufen)')
  assert.match(text, /^#0\|flott#1\|kind=\d+\nFrist 1\.5 s überschritten.*\n#2\|auch$/, 'Ausgabereihenfolge unverändert')
  const kind = Number(text.match(/kind=(\d+)/)[1])
  assert.ok(await wirdBeendet(kind), 'das Kind des Hängers ist mit beendet (nicht mehr da oder nur noch Zombie)')
  console.log('  ✓ Frist: Hänger rot mit Meldung samt Kind beendet, schnelle grün, Reihenfolge gleich')
}
{
  assert.equal(zustandAusStat('123 (node) Z 1 123 123 0 -1'), 'Z', 'Zombie wird erkannt')
  assert.equal(zustandAusStat('123 (a) b) S 1 123'), 'S', 'Klammern im Namen stören nicht')
  assert.equal(lebt(process.pid), true, 'der eigene, laufende Prozess lebt')
  const k = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' })
  assert.equal(lebt(k.pid), true, 'ein laufendes Kind lebt (sonst prüfte die Beendigung nichts)')
  k.kill('SIGKILL')
  assert.ok(await wirdBeendet(k.pid), 'ein beendetes Kind gilt als beendet')
  console.log('  ✓ lebt(): laufend ja, beendet oder Zombie nein')
}
{
  const aufrufe = []
  const ziel = (art) => (p) => aufrufe.push([art, p])
  beendeBaum(42, { plattform: 'win32', taskkill: ziel('taskkill'), gruppe: ziel('gruppe') })
  beendeBaum(43, { plattform: 'linux', taskkill: ziel('taskkill'), gruppe: ziel('gruppe') })
  assert.deepEqual(aufrufe, [['taskkill', 42], ['gruppe', 43]], 'Windows nimmt taskkill, sonst die Prozessgruppe')
  assert.deepEqual(taskkillArgs(7), ['/T', '/F', '/PID', '7'], 'taskkill nimmt Kindprozesse (/T) mit')
  assert.ok(FRIST_S >= 120 && FRIST_S <= 1500, 'Standardfrist liegt über dem langsamsten Test (147 s lokal) und unter dem Job-Timeout (1800 s)')
  beendeBaum(44, { plattform: 'linux', gruppe: () => { throw new Error('ESRCH') } })
  console.log('  ✓ beendeBaum: Weg je Plattform, bereits beendeter Prozess wirft nicht')
}

/** Kleines Git-Repo mit einer getrackten Datei. */
function repo() {
  const ordner = mkdtempSync(join(tmpdir(), 'git-wache-'))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: ordner, stdio: 'ignore' })
  writeFileSync(join(ordner, 'x.txt'), 'eins\n')
  git('init', '-q')
  git('add', '.')
  git('commit', '-q', '-m', 'a')
  return ordner
}
{
  const ordner = repo()
  const vorher = gitStand(ordner)
  assert.deepEqual(veraenderte(vorher, gitStand(ordner)), [], 'ohne Änderung nichts gemeldet')
  const schreibt = knoten(`require('node:fs').writeFileSync('x.txt', 'zwei\\n')`)
  schreibt.cwd = ordner
  const [e, text] = await fange([schreibt], { alle: true, wurzel: ordner })
  assert.deepEqual(e.veraendert, ['x.txt'], 'eine Prüfung, die eine getrackte Datei schreibt, wird gemeldet')
  assert.match(text, /x\.txt/)
  const nochmal = knoten(`require('node:fs').writeFileSync('x.txt', 'drei\\n')`)
  nochmal.cwd = ordner
  const [e3] = await fange([nochmal], { alle: true, wurzel: ordner })
  assert.deepEqual(e3.veraendert, ['x.txt'], 'auch eine schon geänderte Datei wird gemeldet, wenn der Lauf ihren Inhalt ändert')
  const neuAnlegen = knoten(`require('node:fs').writeFileSync('neu.txt', 'neu\\n')`)
  neuAnlegen.cwd = ordner
  const [e4] = await fange([neuAnlegen], { alle: true, wurzel: ordner })
  assert.deepEqual(e4.veraendert, ['neu.txt'], 'eine neu angelegte, ungetrackte Datei wird gemeldet')
  await new Promise((r) => setTimeout(r, 50))
  const neuAendern = knoten(`require('node:fs').writeFileSync('neu.txt', 'abc\\n')`)
  neuAendern.cwd = ordner
  const [e5] = await fange([neuAendern], { alle: true, wurzel: ordner })
  assert.deepEqual(e5.veraendert, ['neu.txt'], 'eine geänderte ungetrackte Datei wird gemeldet')
  const neuLoeschen = knoten(`require('node:fs').rmSync('neu.txt')`)
  neuLoeschen.cwd = ordner
  const [e6] = await fange([neuLoeschen], { alle: true, wurzel: ordner })
  assert.deepEqual(e6.veraendert, ['neu.txt'], 'eine gelöschte ungetrackte Datei wird gemeldet')
  const still = knoten(schreibe('still'))
  still.cwd = ordner
  const [e2] = await fange([still], { alle: true, wurzel: ordner })
  assert.deepEqual(e2.veraendert, [], 'eine schon vorher geänderte Datei bleibt ohne Meldung, wenn der Lauf sie nicht anfasst')
  const vertieft = knoten(`require('node:child_process').execFileSync('git', ['config', 'core.abbrev', '12'])`)
  vertieft.cwd = ordner
  const [e7] = await fange([vertieft], { alle: true, wurzel: ordner })
  assert.deepEqual(e7.veraendert, [], 'längere Hash-Abkürzung (flacher Klon vertieft) ändert keinen Dateistand')
  assert.deepEqual(veraenderte(gitStand(tmpdir()), gitStand(tmpdir())), [], 'kein Git-Arbeitsbaum: keine Meldung')
  console.log('  ✓ Wächter meldet geschriebene getrackte Dateien, sonst nichts')
}
console.log('arbeiterpool-pruefung: grün')
