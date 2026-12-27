/**
 * **Die Anbieterliste eines Cartoons, die TMDB von einem gleichnamigen Titel aus einem anderen Jahr übernommen hat** (26.12.2026, „Recess“ 1976, -136551).
 *
 * TMDB führt an der sowjetischen Serie von 1976 „Disney Plus“ und „Apple TV Store“, dieselbe Liste wie an „Recess“ von 1997 (Disneys Große Pause);
 * „Yakari“ 1983 trägt die elf Anbieter von „Yakari“ 2005. JustWatch, woher TMDB die Listen hat, kennt die Nummer des anderen Titels nicht.
 * Für Anime verwirft `tmdb-angebote-kopie.ts` solche Listen, die Cartoons liefen daran vorbei.
 *
 * Kopie heißt: gleicher Name, mindestens `NAMENSVETTER_JAHRE` Jahre Abstand, dieselben Anbieter, JustWatch verfehlt diesen Titel und führt den anderen
 * unter dessen Jahr oder mit dessen erster Staffel. Passt JustWatchs Serie nicht zum anderen Titel, ist offen, wem die Liste gehört (Barbie
 * „Dreamhouse Adventures“: der Eintrag von 2026 trägt die Serie von 2018), und sie bleibt.
 */
import { anbieterMenge } from './tmdb-angebote-kopie.ts'
import { log } from './util.ts'
import { titelSchluessel } from './zuordnung.ts'
import type { CartoonEintrag } from './cartoons.ts'
import type { JwDateiEintrag } from './jw-eintrag.ts'

/** So weit liegen zwei Titel gleichen Namens mindestens auseinander; eine Fortsetzung oder ein Doppeleintrag bei TMDB beginnt früher. */
export const NAMENSVETTER_JAHRE = 5

type Benannt = { titleDe?: string; titleEn?: string }
type JwBefund = Partial<Pick<JwDateiEintrag, 'ohneTreffer' | 'jwId' | 'jahr'>> & { staffeln?: { nr?: number; folgen?: number }[] }

/** Die Namen eines Titels als Vergleichsschlüssel; ein Name ohne lateinischen Buchstaben gibt keinen. */
export const namensSchluessel = (e: Benannt): string[] => [...new Set([e.titleDe, e.titleEn].map((n) => titelSchluessel(n ?? '')).filter(Boolean))]

/** Gehört JustWatchs Serie wirklich diesem Cartoon: gleiches Jahr (±1) oder, ohne Jahr, dieselbe Folgenzahl der ersten Staffel? */
function istSeineSerie(e: CartoonEintrag, b: JwBefund | undefined): boolean {
  if (!b?.jwId || b.ohneTreffer) return false
  if (b.jahr) return Math.abs(b.jahr - (e.jahr ?? 0)) <= 1
  const erste = b.staffeln?.[0]?.folgen
  return !!erste && erste === e.staffeln?.[0]?.folgen
}

/** Cartoon → der gleichnamige, dessen Anbieterliste er trägt. */
export function cartoonsMitFremderListe(roh: Record<string, CartoonEintrag>, jw: Record<string, JwBefund>): Map<number, number> {
  const jeName = new Map<string, CartoonEintrag[]>()
  for (const e of Object.values(roh)) for (const n of namensSchluessel(e)) (jeName.get(n) ?? jeName.set(n, []).get(n)!).push(e)
  const aus = new Map<number, number>()
  for (const e of Object.values(roh)) {
    if (!e.jahr || !e.anbieterDe.length || !jw[String(e.id)]?.ohneTreffer) continue
    const eigene = anbieterMenge(e.anbieterDe)
    const vetter = namensSchluessel(e)
      .flatMap((n) => jeName.get(n)!)
      .find((x) => !!x.jahr && Math.abs(x.jahr - e.jahr!) >= NAMENSVETTER_JAHRE && anbieterMenge(x.anbieterDe) === eigene && istSeineSerie(x, jw[String(x.id)]))
    if (vetter) aus.set(e.id, vetter.id)
  }
  return aus
}

/**
 * Die Rohdatei ohne diese Listen. Der Titel bleibt im Bestand (`anbieterFremd`, gelesen von `hatAufnahmeBeleg`): Dass die Anbieter nicht seine sind,
 * widerlegt keine deutsche Fassung.
 */
export function ohneFremdeAnbieter(roh: Record<string, CartoonEintrag>, jw: Record<string, JwBefund>): Record<string, CartoonEintrag> {
  const fremd = cartoonsMitFremderListe(roh, jw)
  const paare = [...fremd].map(([id, vetter]) => `${id} (von ${vetter})`)
  log(`${fremd.size} Cartoon-Anbieterlisten verworfen, sie gehören einem gleichnamigen Titel${paare.length ? `: ${paare.join(', ')}` : ''}`)
  return Object.fromEntries(Object.entries(roh).map(([k, e]) => [k, fremd.has(e.id) ? { ...e, anbieterDe: [], anbieterFremd: true } : e]))
}
