/** Wie die Suche Text liest: Kleinschreibung, Umlaute, Satzzeichen, Wörter (aus search.ts ausgelagert, 28.12.2026). */

/* Dieselben Namen werden bei jedem Suchlauf wieder normalisiert (18.863 Titel × Namensfelder, 07.10.2026: 300 ms am Stück) — jeder nur einmal. */
/* Obergrenze für den Speicher auf schwachen Geräten: bei Überlauf wird neu begonnen (Treffer bleiben richtig, nur der Vorteil setzt aus). */
const NORMALISIERT_MAX = 150_000
const normalisiert = new Map<string, string>()

export function normalize(value: string): string {
  const gemerkt = normalisiert.get(value)
  if (gemerkt !== undefined) return gemerkt
  const neu = value
    .toLowerCase()
    .replace(/[äÄ]/g, 'a')
    .replace(/[öÖ]/g, 'o')
    .replace(/[üÜ]/g, 'u')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
  if (normalisiert.size >= NORMALISIERT_MAX) normalisiert.clear()
  normalisiert.set(value, neu)
  return neu
}

/** Satzzeichen mitten im Wort: nur dort ändert das Weglassen etwas an den Wörtern eines Namens. */
const ZEICHEN_IM_WORT = /[\p{L}\p{N}][^\p{L}\p{N}\s]+[\p{L}\p{N}]/u
const ohneZeichen = new Map<string, string>()

/** Der normalisierte Name ohne Satzzeichen, Leerzeichen bleiben: „Yu-Gi-Oh! Der Film" → „yugioh der film". */
export function ohneSatzzeichen(value: string): string {
  const gemerkt = ohneZeichen.get(value)
  if (gemerkt !== undefined) return gemerkt
  const name = normalize(value)
  const neu = ZEICHEN_IM_WORT.test(name) ? name.replace(/[^\p{L}\p{N}\s]+/gu, '') : name
  if (ohneZeichen.size >= NORMALISIERT_MAX) ohneZeichen.clear()
  ohneZeichen.set(value, neu)
  return neu
}

/**
 * Zerlegt in Wörter.
 *
 * Nicht-lateinische Schrift bleibt am Stück: Japanisch kennt keine
 * Leerzeichen, „転生したらスライムだった件" ist ein einziges Wort und muss als
 * solches gesucht werden können.
 */
export function woerter(value: string): string[] {
  return normalize(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

/** Wörter, die nicht entscheiden, ob ein Name passt (siehe `sucheStufen`). */
export const FUELLWOERTER = new Set(['von', 'der', 'die', 'das', 'des', 'dem', 'den', 'und', 'ein', 'eine', 'the', 'of', 'and', 'a', 'an', 'no'])
