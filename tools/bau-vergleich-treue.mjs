/**
 * Wie treu baut der Ersatz-Cache den ausgelieferten Bestand nach? Für `bau-vergleich.mjs`: Weichen die Anbieter-Wege eines Titels
 * schon im Basisbau von `public/data/titles.json` der Basis ab, läuft der Bau dort anders als in der Kette (der echte AniList-Verweis
 * fehlt, weil der Bau ihn ersetzt hat). Eine Änderung an diesen Titeln kann der Vergleich übersehen (PR 7856: 104174), ein „gleich“
 * sagt zu ihnen nichts. Untergrenze: Auch ein Titel mit gleichen Wegen kann im Cache andere Eingaben haben.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DATEI = 'public/data/titles.json'
const MAX_KENNUNGEN = 20

/** Anbieter, Adresse und Deutsch je Weg, ohne Reihenfolge. Beleg-Daten zählen nicht: sie wandern mit jedem Abruf. */
const wege = (titel) =>
  (titel?.streams ?? [])
    .map((s) => JSON.stringify([s.platform, s.url, s.dub, s.dubRanges]))
    .sort()
    .join()

/** Kennungen (aufsteigend), deren Wege sich unterscheiden oder die nur eine Seite führt. */
export function abweichendeTitel(bestand, gebaut) {
  const a = new Map(bestand.map((t) => [t.id, t]))
  const b = new Map(gebaut.map((t) => [t.id, t]))
  return [...new Set([...a.keys(), ...b.keys()])].filter((id) => !a.has(id) || !b.has(id) || wege(a.get(id)) !== wege(b.get(id))).sort((x, y) => x - y)
}

/** Die Ausgabezeile; leer, wenn nichts abweicht. */
export function treueZeilen(ids) {
  if (!ids.length) return []
  const rest = ids.length > MAX_KENNUNGEN ? ` … und ${ids.length - MAX_KENNUNGEN} weitere` : ''
  return [
    `nicht mitgemessen: ${ids.length} Titel, deren Anbieter-Wege schon der Basisbau anders schreibt als der ausgelieferte Bestand (Ersatz-Cache); ein „gleich“ sagt zu ihnen nichts: ${ids.slice(0, MAX_KENNUNGEN).join(', ')}${rest}`,
  ]
}

/** `treueZeilen` für die Ablage des Basisbaus. Hat der Bau `titles.json` nicht geändert, liegt sie nicht in der Ablage: keine Abweichung. */
export function treueHinweise(git, basis, ablage) {
  const gebaut = join(ablage, DATEI)
  if (!existsSync(gebaut)) return []
  try {
    return treueZeilen(abweichendeTitel(JSON.parse(git('show', `${basis}:${DATEI}`)), JSON.parse(readFileSync(gebaut, 'utf8'))))
  } catch (fehler) {
    // Nur Hinweis: ein Fehler hier bricht den Vergleich nicht ab (Exit-Codes unverändert).
    return [`Treue des Ersatz-Caches nicht prüfbar: ${String(fehler?.message ?? fehler).split('\n')[0].slice(0, 200)}`]
  }
}
