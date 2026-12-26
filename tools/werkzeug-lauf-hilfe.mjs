/**
 * Hilfe für die Tests der Messwerkzeuge (Paket G, 10.12.2026): Wegwerf-Wurzel unter `os.tmpdir()` mit Kopien einzelner
 * Repo-Dateien (optional mit festen Ersetzungen, etwa einem Pfad außerhalb des Repos oder einer kürzeren Liste), Verweis auf
 * `node_modules` des Repos (damit `playwright` aufgelöst wird) und ein Kindprozess mit Frist. Kein Netz, kein Eintrag im Repo.
 */
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Neue Wurzel; `node_modules` zeigt aufs Repo. Aufräumen mit `raeumeAuf`. */
export function wegwerfWurzel(name) {
  const wurzel = mkdtempSync(join(tmpdir(), `${name}-`))
  symlinkSync(join(REPO, 'node_modules'), join(wurzel, 'node_modules'), 'junction')
  return wurzel
}

/** Entfernt die Wurzel, ohne ins `node_modules` des Repos zu greifen (erst den Verweis lösen). */
export function raeumeAuf(wurzel) {
  const verweis = join(wurzel, 'node_modules')
  if (lstatSync(verweis, { throwIfNoEntry: false })) unlinkSync(verweis) // rmSync ohne recursive scheitert unter Windows an der Verknüpfung (Node 24)
  rmSync(wurzel, { recursive: true, force: true })
}

/** Kopiert `rel` (Datei oder Ordner) aus dem Repo in die Wurzel; `ersatz` = Paare [alt, neu], jedes `alt` muss genau einmal vorkommen (mit drittem Eintrag `true`: mindestens einmal, alle werden ersetzt);`nach` = anderer Zielpfad. */
export function kopiere(wurzel, rel, ersatz = [], nach = rel) {
  const ziel = join(wurzel, nach)
  mkdirSync(dirname(ziel), { recursive: true })
  cpSync(join(REPO, rel), ziel, { recursive: true })
  if (!ersatz.length) return ziel
  let text = readFileSync(ziel, 'utf8')
  for (const [alt, neu, alle] of ersatz) {
    const n = text.split(alt).length - 1
    if (n < 1 || (n !== 1 && !alle)) throw new Error(`${rel}: „${alt}“ kommt ${n}-mal vor, erwartet ${alle ? 'mindestens' : 'genau'} einmal`)
    text = text.split(alt).join(neu)
  }
  writeFileSync(ziel, text)
  return ziel
}

/** Schreibt `inhalt` nach `wurzel/rel` (Ordner werden angelegt). */
export function schreibe(wurzel, rel, inhalt) {
  const ziel = join(wurzel, rel)
  mkdirSync(dirname(ziel), { recursive: true })
  writeFileSync(ziel, inhalt)
  return ziel
}

/**
 * Kleine Kalender-Seite für die Handy-Messungen (Ladezeiten): Werkzeugleiste mit Woche/Monat/Blättern/Filter, nach `verzoegerungMs`
 * erscheint ein Termin (`.ak-oeffnen`, Tipp öffnet ein Panel mit „Schließen“); `fremd`: früher Termin nur bei abgefangenem Fremdbild, abgebrochenem Fremdabruf und 412 px Breite (sonst nach 4 s). `arbeit` = Schleifendurchläufe Rechenarbeit vor dem
 * Zeichnen (fester Aufwand: die CPU-Drosselung der Messung streckt ihn). `aenderungMs` > 0: jede Bedienung ändert die Seite erst so viele ms
 * später (Zeit bis zur Ruhe, ohne dass der Tipp selbst lange rechnet).
 */
export function kalenderSeite({ verzoegerungMs = 0, arbeit = 0, fremd = false, aenderungMs = 0 } = {}) {
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,">
<div role="toolbar"><button>Woche</button><button>Monat</button><button aria-label="Nächster Zeitraum">&gt;</button><button aria-label="Voriger Zeitraum">&lt;</button><button aria-controls="ak-filter">Filter</button></div>
<div id="ak-filter" hidden>Filter</div><div id="stand"></div><main id="m"></main><div id="panel" hidden><button>Schließen</button></div>
<script>
let summe = 0
for (let i = 0; i < ${arbeit}; i++) summe += Math.sqrt(i)
const m = document.getElementById('m')
const spaeter = (fn) => (${aenderungMs} ? setTimeout(fn, ${aenderungMs}) : fn())
const schalte = (text) => { document.getElementById("stand").textContent = text }
for (const b of document.querySelectorAll('[role=toolbar] button')) {
  b.addEventListener("click", () => spaeter(() => {
    if (b.hasAttribute('aria-controls')) document.getElementById('ak-filter').hidden = !document.getElementById('ak-filter').hidden
    else schalte((b.getAttribute('aria-label') || b.textContent) + Math.random())
  }))
}
document.querySelector('#panel button').addEventListener('click', () => spaeter(() => { document.getElementById('panel').hidden = true }))
let gezeigt = false
const zeige = () => {
  if (gezeigt) return
  gezeigt = true
  m.innerHTML = '<div id="karte" style="padding:20px"><button class="ak-oeffnen">Termin</button></div>'
  document.getElementById('karte').addEventListener('click', () => spaeter(() => { document.getElementById('panel').hidden = false }))
}
if (${fremd}) {
  // Der Termin erscheint früh nur, wenn ein fremdes Bild ein Pixel bekommt, ein fremder Abruf abgebrochen wird und das Fenster 412 px breit ist (Pixel 7).
  const bereit = { bild: false, abbruch: false }
  const pruefe = () => { if (bereit.bild && bereit.abbruch && innerWidth === 412) zeige() }
  const bild = new Image()
  bild.onload = () => { bereit.bild = bild.naturalWidth === 1; pruefe() }
  bild.src = 'https://bilder.example/cover.png'
  fetch('https://fremd.example/schrift.woff2', { mode: 'no-cors' }).catch(() => { bereit.abbruch = true; pruefe() })
  setTimeout(zeige, 4000)
} else setTimeout(zeige, ${verzoegerungMs})
</script>`
}

/** Startet `node <skript> …args` mit Frist; Rückgabe { code, aus (stdout+stderr), stdout, stderr }. */
export function laufe(skript, args = [], { cwd, frist = 120_000, env = {} } = {}) {
  const r = spawnSync(process.execPath, [skript, ...args], { cwd, encoding: 'utf8', timeout: frist, windowsHide: true, env: { ...process.env, ...env }, maxBuffer: 1 << 24 })
  if (r.error) throw new Error(`${skript}: ${r.error.message}`)
  return { code: r.status, stdout: r.stdout, stderr: r.stderr, aus: `${r.stdout}${r.stderr}` }
}
