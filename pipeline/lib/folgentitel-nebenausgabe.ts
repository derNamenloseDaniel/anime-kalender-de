import { log } from './util.ts'
import { schluesselAdresse } from './zuordnung.ts'
import { type ListenTitel, type Pruefung, ausgabenart } from './pruefungen-hilfen.ts'

/**
 * **Nennt der Folgentitel die Ausgabenart, gehört die Meldung der Nebenausgabe.**
 *
 * Daniel am 10.09.2026: Netflix mischte bei Haikyu!! die OVA in Staffel 1 (Folge 26), und der
 * Titel der Folge („Haikyu! OVA") war die ganze Zeit unterwegs: Die Erweiterung schickt `folge`
 * mit, der Worker speichert sie seit Migration 028. Zahlen können das nicht unterscheiden
 * (zwei Zerlegungen mit derselben Summe, am selben Tag vier falsche Belege); ein Wort im Titel schon.
 *
 * **Zwei Bedingungen, beide notwendig:** Der Folgentitel nennt die Art, und an der Adresse hängt
 * **genau ein** Titel dieser Art. Sonst bleibt es beim bisherigen Weg — ein erzwungener Treffer
 * wäre schlimmer als keiner.
 *
 * Gibt die neuen Kennungen zurück, oder `undefined`, wenn der Weg nichts ändert.
 */
export function ordneNachFolgentitel(
  gruppe: Pruefung[],
  p: Pruefung,
  ids: number[],
  liste: ListenTitel[],
  nachUrl: Map<string, number[]>,
): number[] | undefined {
  const gemeldeteArt = gruppe
    .map((x) => (x.folge ? ausgabenart(String(x.folge)) : null))
    .find((a): a is 'OVA' | 'SPECIAL' => Boolean(a))
  if (!gemeldeteArt || !ids.length) return undefined
  /* Alle Titel dieser Adresse — auch die, die der Namensweg nicht fand. */
  const kandidaten = (nachUrl.get(schluesselAdresse(p.url)) ?? ids)
    .map((n) => liste.find((x) => x.id === n))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .filter((t) => t.format === gemeldeteArt)
  if (kandidaten.length !== 1 || ids.includes(kandidaten[0]!.id)) return undefined
  log(
    `Folgentitel „${gruppe.find((x) => x.folge)?.folge}" nennt ${gemeldeteArt} — ` +
      `Meldung geht an ${kandidaten[0]!.id} („${kandidaten[0]!.titleDe ?? kandidaten[0]!.titleEn}") ` +
      `statt an ${ids.join(', ')}`,
  )
  return [kandidaten[0]!.id]
}
