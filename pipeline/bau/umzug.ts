/**
 * **Gedächtnis der Titel, die in einem anderen aufgegangen sind** (`data/cartoon-umzug.json`): `[alte Kennung, Kennung des bleibenden Titels]`.
 * Alte Kennungen sind westliche Serien und Filme; das Ziel ist ein Anime oder wieder ein westlicher Titel. Daraus entstehen die Weiterleitung
 * der alten Seite (`lib/seiten-umleitungen.ts`) und `ak-umleitung.json` für Gemerktes und `?t=` (`lib/ausgabe-kennung.ts`).
 *
 * Jede Stelle, die zusammenlegt, meldet ihre Paare hier; eingetragen wird nur, was schon einmal ausgeliefert war (02.01.2027: „Rubble & Crew“
 * fiel ohne Eintrag weg, seine Seite und Gemerktes liefen ins Leere).
 */
import type { Title } from '../../shared/types.ts'
import { ladeAlteSeiten, merkeAlteSeiten } from '../lib/alte-seiten.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { titelSchluessel } from '../lib/zuordnung.ts'

export const UMZUG_DATEI = 'data/cartoon-umzug.json'

export type Umzug = [alt: number, neu: number]

export const ladeUmzug = (): Umzug[] => readJson<Umzug[]>(UMZUG_DATEI, [])

/**
 * `bisher` samt den neuen Paaren. Eine bekannte Kennung behält ihren Eintrag; zieht ihr Ziel selbst weiter, zeigt sie gleich auf das Ende der Kette
 * (Browser und Seite folgen nur einem Schritt). Steht der alte Titel wieder auf der Seite und der bleibende nicht mehr, dreht sich das Paar um:
 * Sonst führte Gemerktes auf einen Titel, den es nicht gibt. Die Liste wird nie kürzer, der Browser merkt sich ihre Länge.
 */
export function mitNeuenUmzuegen(bisher: Umzug[], neue: Umzug[], ausgeliefert: ReadonlySet<number> = new Set()): Umzug[] {
  const gedreht = bisher.map(([alt, neu]): Umzug => (neu < 0 && ausgeliefert.has(alt) && !ausgeliefert.has(neu) ? [neu, alt] : [alt, neu]))
  const ziel = new Map(gedreht)
  for (const [alt, neu] of neue) if (!ziel.has(alt)) ziel.set(alt, neu)
  const ende = (alt: number): number => {
    const besucht = new Set([alt])
    let z = ziel.get(alt)!
    while (ziel.has(z) && !besucht.has(ziel.get(z)!)) {
      besucht.add(z)
      z = ziel.get(z)!
    }
    return z
  }
  return [...ziel.keys()].map((alt): Umzug => [alt, ende(alt)])
}

/**
 * TMDB legt manche Serie neu an, der Sammler ersetzt dann die Kennung (`lib/cartoon-tote.ts`) und der alte Eintrag fehlt auch in den Rohdaten.
 * Nachfolger ist der einzige ausgelieferte Titel mit demselben Originalnamen und Jahr („Digital Circus: Sideshow“: drei Kennungen in zehn Tagen).
 */
export function neuAngelegte(vorher: Title[], rohdaten: object, jetzt: Title[]): Umzug[] {
  const schluessel = (t: Title): string => `${titelSchluessel(t.titleEn ?? '')}|${t.jpYear}`
  return vorher.flatMap((alt): Umzug[] => {
    if (String(alt.id) in rohdaten || !alt.jpYear || !titelSchluessel(alt.titleEn ?? '')) return []
    const gleiche = jetzt.filter((t) => t.id !== alt.id && schluessel(t) === schluessel(alt))
    return gleiche.length === 1 ? [[alt.id, gleiche[0]!.id]] : []
  })
}

/**
 * Hält fest, was dieser Bau von der Seite nimmt: Paare, deren alter Titel ausgeliefert war, im Umzug, verlassene Adressen in `data/alte-seiten.json`.
 * `vorher` ist der ausgelieferte Stand derselben Datei, `jetzt` der neue.
 */
export function merkeAbgaenge(vorher: Title[], jetzt: Title[], paare: Umzug[]): void {
  const ausgeliefert = new Set(jetzt.map((t) => t.id))
  const frueher = new Set([...vorher.map((t) => t.id), ...ladeAlteSeiten().map(([id]) => id)])
  const bisher = ladeUmzug()
  const neue = paare.filter(([alt]) => frueher.has(alt) && !ausgeliefert.has(alt))
  const umzug = mitNeuenUmzuegen(bisher, neue, ausgeliefert)
  if (JSON.stringify(umzug) !== JSON.stringify(bisher)) {
    writeJson(UMZUG_DATEI, umzug)
    log(`Umzug: ${neue.length} Titel in einem anderen aufgegangen, ihre alte Kennung leitet dorthin um`)
  }
  merkeAlteSeiten(vorher, jetzt)
}
