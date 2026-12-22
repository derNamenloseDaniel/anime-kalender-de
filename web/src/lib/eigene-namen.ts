import type { Title } from '@shared/types.ts'
import { anzeigeName } from '@shared/titles.ts'

/**
 * Die eigenen Namen eines Titels, wie die Suche sie liest: zuerst der angezeigte, dann Deutsch, Englisch, Umschrift, Originalschrift.
 * Der angezeigte weicht vom gespeicherten ab („Part 2" → „Teil 2", „Final Season" → „Finale Staffel"); ohne ihn fände die Suche
 * nicht, was auf der Kachel steht. Er steht vorn, damit die Fundstelle auf den sichtbaren Text zeigt.
 */
export function eigeneNamen(title: Title): string[] {
  const namen = [anzeigeName(title), title.titleDe, title.titleEn, title.titleRomaji, title.titleNative]
  return [...new Set(namen.filter((n): n is string => !!n))]
}
