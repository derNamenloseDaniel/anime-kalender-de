import type { Title } from '@shared/types.ts'
import { anzeigeName, grundName } from '@shared/titles.ts'

/**
 * Die eigenen Namen eines Titels, wie die Suche sie liest: zuerst der angezeigte ohne seinen Zusatz, dann Deutsch, Englisch, Umschrift, Originalschrift.
 * Der angezeigte weicht vom gespeicherten ab („Part 2" → „Teil 2", „Final Season" → „Finale Staffel"); ohne ihn fände die Suche
 * nicht, was auf der Kachel steht. Er steht vorn, damit die Fundstelle auf den sichtbaren Text zeigt; samt Staffel oder Jahr
 * (`namensZusatz`) steht er zuletzt: Auch so findet man ihn.
 */
export function eigeneNamen(title: Title): string[] {
  const gemerkt = NAMEN.get(title)
  if (gemerkt) return gemerkt
  const namen = [grundName(title), title.titleDe, title.titleEn, title.titleRomaji, title.titleNative, anzeigeName(title)]
  const eigene = [...new Set(namen.filter((n): n is string => !!n))]
  NAMEN.set(title, eigene)
  return eigene
}

/** Die Suche fragt bei jedem Tastendruck mehrmals nach den Namen jedes Titels; gebildet werden sie einmal. Titel werden nach dem Laden nicht mehr verändert. */
const NAMEN = new WeakMap<Title, string[]>()
