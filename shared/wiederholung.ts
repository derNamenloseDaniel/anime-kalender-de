/**
 * **Belegt ein Anbieter die Folgen dieses Titels auf Deutsch?** Eine Belegregel für den Antwortkasten (`antwort-wiederholung.ts`) und die
 * Kennzeichen am Termin (`Staffelstart`, `Staffelfinale`): Nur ein Weg mit deutschem Ja **und** Folgenbereichen belegt etwas.
 */
import { dubAbdeckung } from './dub-grenze.ts'
import type { StreamLink, Title } from './types.ts'

const mitBereichen = (title: Pick<Title, 'streams'>): StreamLink[] => (title.streams ?? []).filter((s) => s.dub === true && s.dubRanges?.length) // dub-lesart: irgendwie – nur Wege mit Folgenbereichen belegen

/** Die Wege, die alle `gesamt` Folgen mit Bereichen auf Deutsch belegen. */
export function komplettBelegteWege(title: Pick<Title, 'streams'>, gesamt: number | undefined): StreamLink[] {
  return mitBereichen(title).filter((s) => gesamt && dubAbdeckung(s.dubRanges, gesamt).vollstaendig)
}
