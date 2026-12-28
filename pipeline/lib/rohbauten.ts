import { rohbauMangel, schreibeRohbau } from './ansicht-rohbau.ts'
import { DATENBANK_ROHBAU } from './datenbank-rohbau.ts'
import { NEWS_ROHBAU } from './news-rohbau.ts'

/** Schreibt die Rohbauten aller Ansichten, die einen haben (`ansicht-rohbau.ts`); meldet je Ansicht eine Zeile. */
export async function schreibeRohbauten(dist: string, heute: string): Promise<string[]> {
  return [await schreibeRohbau(DATENBANK_ROHBAU, dist, heute), await schreibeRohbau(NEWS_ROHBAU, dist, heute)]
}

/** Die Wache nach dem Bau (`check-teilseiten.ts`). */
export async function rohbauMaengel(dist: string, heute: string): Promise<string[]> {
  return [...(await rohbauMangel(DATENBANK_ROHBAU, dist, heute)), ...(await rohbauMangel(NEWS_ROHBAU, dist, heute))]
}
