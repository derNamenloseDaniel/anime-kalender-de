import type { Title } from '../../shared/types.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'
import type { MarkenBestand } from '../lib/widerspruch-marken.ts'

/**
 * **Jede Kernzeile sagt dasselbe wie der volle Bestand.** Der Kern (`titles-core.json`) entsteht früh (`13-2-auslieferung.ts`), spätere Phasen
 * schreiben weiter an `titles.json`. Im Browser zählt aber der Kern: `loadAllTitles` legt ihn über den vollen Bestand (`Object.assign(t, existing)`),
 * und das Panel eines Kerntitels lädt den vollen Bestand gar nicht erst. Ein veraltetes, fehlendes oder überzähliges Feld steht dem Nutzer also falsch
 * da: 25.08. und 07.09.2026 `streams`, 02.12.2026 `angebotSeit`, 24.12.2026 `ankuendigung.erwartet`.
 *
 * Zwei Schritte: `gleicheKernAn` zieht die Zeilen nach (Ursache), `pruefeKernGleichBestand` bricht nach dem letzten Schreiber von `titles.json` ab,
 * wenn trotzdem etwas abweicht. Ein Abbruch statt einer Meldung, weil nach dem Angleichen nur noch ein Fehler in der Reihenfolge des Baus übrig bleibt.
 */

type Zeile = Pick<Title, 'id'>

/**
 * **Die einzige Liste der gewollten Abweichungen:** Felder von `titles.json`, die der Kern weglässt, mit Grund. Weglassen ist die einzige erlaubte Form:
 * Fehlt ein Feld im Kern, bleibt das des vollen Bestands stehen; ein anderer Wert im Kern überschriebe es. Ein neues Feld ohne Eintrag wird geprüft.
 */
export const KERN_LAESST_WEG: Readonly<Record<string, string>> = {
  tr: 'Platz in der Sortierung nach Titel (`titel-rang.ts`): nur die Datenbank liest ihn, und die zeigt ihre Liste erst aus Kachel-Datei oder vollem Bestand',
  os: 'Marke „ohne belegte Synchro“ (`titel-rang.ts`): nur Liste, Karte und Suchhinweis der Datenbank lesen sie, ebenfalls erst nach dem Laden',
}

const felder = (zeile: object): Record<string, unknown> => zeile as Record<string, unknown>
const text = (wert: unknown): string => JSON.stringify(wert) ?? 'fehlt'

/** Die Felder, in denen die Kernzeile von der Zeile des Bestands abweicht: anderer Wert, nur im Kern, oder im Kern vergessen (ohne `KERN_LAESST_WEG`). */
function abweichendeFelder(kern: Zeile, voll: Zeile): string[] {
  const [k, v] = [felder(kern), felder(voll)]
  return [...new Set([...Object.keys(k), ...Object.keys(v)])].filter((f) => (f in k || !(f in KERN_LAESST_WEG)) && text(k[f]) !== text(v[f]))
}

/** Die Zeile des Bestands, so wie der Kern sie führt. */
const alsKernzeile = <T extends Zeile>(voll: T): T => Object.fromEntries(Object.entries(voll).filter(([f]) => !(f in KERN_LAESST_WEG))) as T

/** Der Kern mit den Zeilen des Bestands; gleiche Zeilen und Zeilen ohne Gegenstück bleiben dieselben Objekte, Auswahl und Reihenfolge bleiben. */
export function kernWieBestand<T extends Zeile>(kern: T[], bestand: T[]): T[] {
  const nachId = new Map(bestand.map((t) => [t.id, t]))
  return kern.map((k) => {
    const voll = nachId.get(k.id)
    return voll && abweichendeFelder(k, voll).length ? alsKernzeile(voll) : k
  })
}

/** Beide Werte ab kurz vor der ersten Stelle, an der sie auseinandergehen: Bei langen Listen (`streams`) stünde sonst zweimal derselbe Anfang da. */
function werte(kern: unknown, voll: unknown): string {
  const [a, b] = [text(kern), text(voll)]
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const ab = Math.max(0, i - 40)
  const stueck = (s: string): string => `${ab ? '…' : ''}${s.slice(ab, ab + 160)}${s.length > ab + 160 ? '…' : ''}`
  return `${stueck(a)} statt ${stueck(b)}`
}

const HOECHSTENS = 20

/** Widersprüche zwischen Kern und Bestand (leer = in Ordnung), je Titel und Feld eine Zeile mit beiden Werten; ab der 21. nur noch die Zahl. */
export function kernAbweichungen(kern: Zeile[], bestand: Zeile[]): string[] {
  const nachId = new Map(bestand.map((t) => [t.id, t]))
  const fehler = kern.flatMap((k) => {
    const voll = nachId.get(k.id)
    if (!voll) return []
    return abweichendeFelder(k, voll).map((f) => `Titel ${k.id}: Feld „${f}“ in titles-core.json weicht vom Bestand ab: ${werte(felder(k)[f], felder(voll)[f])}`)
  })
  return fehler.length > HOECHSTENS ? [...fehler.slice(0, HOECHSTENS), `… und ${fehler.length - HOECHSTENS} weitere Abweichungen`] : fehler
}

const lies = (datei: string): Title[] => readJson<Title[]>(`${OUT}/${datei}.json`, [])
/** Der volle Bestand zum Kern: Anime aus `titles.json`, Cartoons mit Termin aus `cartoons.json` (dort gewinnt der Kern ganz, `loadCartoons`). */
const liesBestand = (): Title[] => [...lies('titles'), ...lies('cartoons'), ...lies('animationsfilme')]

/** Zieht den geschriebenen Kern auf den Stand des geschriebenen Bestands; schreibt nur bei Änderung. */
export function gleicheKernAn(): void {
  const kern = lies('titles-core')
  const neu = kernWieBestand(kern, liesBestand())
  const geaendert = neu.filter((t, i) => t !== kern[i]).length
  if (!geaendert) return
  writeJson(`${OUT}/titles-core.json`, neu)
  log(`${geaendert} Kernzeile(n) auf den Stand der Auslieferung gebracht`)
}

/** Läuft nach dem letzten Schreiber von `titles.json` und vor den Dateien, die aus dem Kern geschnitten werden (Woche, Saison- und Datenbank-Kopf). */
export function pruefeKernGleichBestand(marken?: MarkenBestand): void {
  const kern = lies('titles-core')
  brichAbBeiWiderspruch(kernAbweichungen(kern, liesBestand()), 'Abweichung(en) zwischen Kern und Bestand — Bau abgebrochen. Ein Schritt schreibt nach gleicheKernAn() noch an titles.json.', marken)
  log(`Kern gleich Bestand: ${kern.length} Zeilen geprüft`)
}
