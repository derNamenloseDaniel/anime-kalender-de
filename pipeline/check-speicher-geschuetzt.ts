/**
 * Wächter (Ratsche, nur sinkend): Kein Zugriff auf `localStorage`/`sessionStorage` in `web/src` ohne `try` im selben Funktionskörper.
 * Anlass: Befund U-04 (`docs/wissen/befund-2026-10-02.md`), Nacht 10./11.12.2026 (N-90). Sind die Website-Daten gesperrt (Safari,
 * Sandbox-iframe), wirft schon das Lesen der Eigenschaft `SecurityError`; `main.tsx` las `localStorage.getItem('theme')` auf Modulebene
 * und brach damit das ganze Bündel ab (weiße Seite). Neue Zugriffe laufen über `web/src/lib/speicher.ts`.
 *
 * Gezählt wird mit dem TypeScript-Parser (`pipeline/lib/speicher-geschuetzt.ts`), nicht mit einer Zeilenheuristik. Je Datei gilt eine
 * Höchstzahl; Dateien ohne Eintrag dürfen keine ungeschützte Stelle haben. Ein Eintrag braucht eine Begründung und darf nur sinken.
 * Zuerst fahren die festen Fälle des Zählers (Fixtures mit je zwei Gliedern), dann der echte Bestand. Wurzel: `AK_ROOT` oder dieses Repo.
 * Läuft in `check:logic`.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bewerteSpeicherBestand, ungeschuetzteSpeicherZugriffe } from './lib/speicher-geschuetzt.ts'

/** Datei (relativ zu `web/src`) → höchstens so viele ungeschützte Stellen, mit Grund. Nur sinken. */
const AUSNAHMEN: Record<string, { max: number; grund: string }> = {
  'lib/speicher.ts': {
    max: 2,
    grund: 'Der Helfer selbst: `echt()` liest die Eigenschaft, und jeder Aufrufer darin steht in einem eigenen `try` (speicherHandle, Lesen, Schreiben, Löschen).',
  },
}

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, info?: unknown): void {
  faelle++
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}

const zaehle = (code: string, datei = 'x.ts'): number[] => ungeschuetzteSpeicherZugriffe(code, datei)

// Feste Fälle des Zählers: je Regel ein Fall, der zählt, und einer, der nicht zählt.
pruefe('Modulebene ohne try zählt', zaehle(`const s = localStorage.getItem('a')`).length === 1)
pruefe('Modulebene im try zählt nicht', zaehle(`let s; try { s = localStorage.getItem('a') } catch { s = null }`).length === 0)
pruefe('Zustandsinitialisierer ohne try zählt', zaehle(`const f = () => useState(() => localStorage.getItem('a') === '1')`).length === 1)
pruefe('Zustandsinitialisierer mit try darin zählt nicht', zaehle(`const f = () => useState(() => { try { return localStorage.getItem('a') } catch { return null } })`).length === 0)
pruefe('try um die aufrufende Funktion schützt die innere nicht', zaehle(`try { const g = () => localStorage.setItem('a', '1'); g() } catch {}`).length === 1)
pruefe('catch-Zweig ist nicht geschützt', zaehle(`try { x() } catch { localStorage.removeItem('a') }`).length === 1)
pruefe('finally-Zweig ist nicht geschützt', zaehle(`try { x() } finally { localStorage.removeItem('a') }`).length === 1)
pruefe('Standardwert eines Parameters zählt', zaehle(`export function f(s = localStorage) { try { s.getItem('a') } catch {} }`).length === 1)
pruefe('sessionStorage zählt wie localStorage', zaehle(`function f() { sessionStorage.setItem('a', '1') }`).length === 1)
pruefe('window.localStorage zählt', zaehle(`function f() { return window.localStorage }`).length === 1)
pruefe('zwei Stellen: beide Zeilen genannt', zaehle(`function f() {\n localStorage.getItem('a')\n try { localStorage.getItem('b') } catch {}\n localStorage.setItem('c', '1')\n}`).join(',') === '2,4')
pruefe('Kommentar und Zeichenkette zählen nicht', zaehle(`/* localStorage */ const t = 'localStorage.getItem' // sessionStorage`).length === 0)
pruefe('Typname und Objektschlüssel zählen nicht', zaehle(`type T = { localStorage: string }; const o = { localStorage: 1 }`).length === 0)
pruefe('TSX wird gelesen', zaehle(`const A = () => <b>{localStorage.getItem('a')}</b>`, 'x.tsx').length === 1)

// Feste Fälle der Bewertung: je Datei ein Glied über, an und unter der Höchstzahl, dazu eine Datei ohne Eintrag.
const fest = bewerteSpeicherBestand(
  { 'a.ts': [3, 9, 12], 'b.ts': [4], 'c.ts': [], 'd.ts': [7, 8], 'e.ts': [2] },
  { 'a.ts': { max: 2 }, 'b.ts': { max: 1 }, 'c.ts': { max: 1 }, 'd.ts': { max: 2 } },
)
pruefe('Bewertung: über der Höchstzahl ist ein Verstoß mit Zeilen', fest.verstoesse.some((v) => v === 'a.ts: 3 ungeschützte Stelle(n) (erlaubt 2) in Zeile 3, 9, 12'), fest.verstoesse)
pruefe('Bewertung: Datei ohne Eintrag mit einer Stelle ist ein Verstoß', fest.verstoesse.some((v) => v.startsWith('e.ts: 1 ungeschützte Stelle(n) (erlaubt 0)')), fest.verstoesse)
pruefe('Bewertung: genau an der Höchstzahl ist kein Verstoß', !fest.verstoesse.some((v) => v.startsWith('b.ts') || v.startsWith('d.ts')), fest.verstoesse)
pruefe('Bewertung: genau zwei Verstöße', fest.verstoesse.length === 2, fest.verstoesse)
pruefe('Bewertung: unter der Höchstzahl nur Warnung, nennt die Datei', fest.warnungen.length === 1 && fest.warnungen[0]!.startsWith('c.ts: 0 ungeschützte Stelle(n) unter der Höchstzahl 1'), fest.warnungen)

function dateien(ordner: string): string[] {
  return (readdirSync(ordner, { recursive: true }) as string[])
    .map((d) => d.replaceAll('\\', '/'))
    .filter((d) => /\.tsx?$/.test(d) && !/\.test\./.test(d))
    .sort()
}

const wurzel = process.env.AK_ROOT ?? fileURLToPath(new URL('..', import.meta.url))
const quelle = join(wurzel, 'web', 'src')
let summe = 0
for (const [datei, { max, grund }] of Object.entries(AUSNAHMEN)) {
  pruefe(`Ausnahme ${datei} hat eine Begründung`, grund.trim().length >= 20)
  pruefe(`Ausnahme ${datei}: Höchstzahl ist eine ganze Zahl über 0`, Number.isInteger(max) && max > 0, max)
}
const jeDatei: Record<string, number[]> = {}
for (const datei of dateien(quelle)) {
  jeDatei[datei] = zaehle(readFileSync(join(quelle, datei), 'utf8'), datei)
  summe += jeDatei[datei].length
}
const urteil = bewerteSpeicherBestand(jeDatei, AUSNAHMEN)
for (const v of urteil.verstoesse) pruefe(`web/src/${v} — über speicher.ts lesen/schreiben`, false)
for (const w of urteil.warnungen) console.log(`  ⚠ WARNUNG ${w}`)
for (const datei of Object.keys(AUSNAHMEN)) pruefe(`Ausnahme ${datei} nennt eine vorhandene Datei`, dateien(quelle).includes(datei))

if (fehler) {
  console.error(`[speicher-geschuetzt] ${fehler} von ${faelle} Prüfungen rot`)
  process.exit(1)
}
console.log(`[speicher-geschuetzt] ${faelle} Prüfungen grün; ungeschützte Stellen in web/src: ${summe} (nur die Ausnahmen)`)
