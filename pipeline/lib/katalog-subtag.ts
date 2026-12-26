/**
 * **Der Katalogtag bei Crunchyroll ist der Untertitel-Start** (26.12.2026, Harem in the Labyrinth 127090): Titel ohne Detailabruf übernehmen
 * aniSearchs Katalogtag ungefiltert. Liegt er am japanischen Start und ist Crunchyroll der erste Verlag, belegt ihn nur ein deutscher Ton dort
 * (`streamBelegtDenTag`); sonst bleibt die Synchro belegt, der Tag nicht. Andere Dienste vertonen auch zum Start, sie bleiben unberührt.
 */
import type { Title } from '../../shared/types.ts'
import { verlagAlsDienst } from './anisearch-termine.ts'

/** Was der Katalog zur übernommenen Erstausgabe sagt: japanischer Start, deutscher Tag, Verlage. */
export interface KatalogTag {
  von?: string
  dvon?: string
  pub?: string[]
}

/** Titelkennung → Katalogzeile, aus der die Erstausgabe ungefiltert stammt; geprüft wird erst, wenn die Wege stehen. */
export const katalogTage = new Map<number, KatalogTag>()

const TAG = /^\d{4}-\d{2}-\d{2}$/
const SIMULCAST_ABSTAND_MS = 7 * 864e5

export function streicheKatalogSubTag(title: Title, katalog: KatalogTag, tonBelegt: (deTag: number) => boolean): boolean {
  const erst = title.deErstausgabe
  const { von: jp, dvon, pub = [] } = katalog
  if (!erst?.von || erst.von !== dvon || erst.publisher !== pub[0] || !TAG.test(dvon) || !jp || !TAG.test(jp)) return false
  if (verlagAlsDienst(pub[0] ?? '') !== 'crunchyroll') return false
  if (Math.abs(Date.parse(dvon) - Date.parse(jp)) > SIMULCAST_ABSTAND_MS || tonBelegt(Date.parse(dvon))) return false
  const disc = pub.find((v) => verlagAlsDienst(v) === undefined)
  const { von: _von, publisher: _publisher, ...fassung } = erst
  title.deErstausgabe = { ...fassung, ...(disc ? { publisher: disc } : {}) }
  return true
}
