/**
 * **Eine ausländische Ausgabe ist kein deutscher Disc-Termin** (02.01.2027, I Parry Everything!, Vampire Princess Miyu). Die Disc-Vorschläge stammen von
 * aniSearch-Titelseiten und hielten jede Ausgabe ohne Landesflagge für deutsch; aniSearch setzt die Flagge aber oft erst später oder nie. Vier der sechs Termine, deren
 * Seite inzwischen einen anderen Tag nannte, waren britische oder amerikanische Ausgaben.
 *
 * Woran man sie erkennt, ohne Liste: Die EAN beginnt mit einem Vorsatz aus den USA, Großbritannien, Japan oder Australien, die Artikelseite nennt keinen deutschen Ton,
 * und der Verlag führt im ganzen Artikelbestand unter solchen EANs nie deutschen Ton (peppermint und Warner tun es, MVM und AnimEigo nicht).
 */
import type { Release } from '../../shared/types.ts'
import { einzigerArtikel } from './disc-einzige-quelle.ts'
import type { DiscIndex } from './disc-ean.ts'

type Artikel = DiscIndex['artikel'][string]

/** GS1: 00–13 USA und Kanada, 45 und 49 Japan, 50 Großbritannien, 93 Australien. Zwölf Stellen sind eine UPC ohne führende Null. */
const auslandsEan = (ean: string | undefined): boolean => ean !== undefined && /^(?:0\d|1[0-3]|45|49|50|93)\d{11}$/.test(ean.length === 12 ? `0${ean}` : ean)

const nenntDeutsch = (a: Artikel): boolean => Boolean(a.audio?.some((s) => s.startsWith('Deutsch')))

/** Verlage, deren Ausgaben mit ausländischer EAN auch deutschen Ton führen. */
export function verlageMitDeutsch(artikel: DiscIndex['artikel']): Set<string> {
  return new Set(Object.values(artikel).flatMap((a) => (a.publisher && auslandsEan(a.ean) && nenntDeutsch(a) ? [a.publisher] : [])))
}

export const istAuslandsausgabe = (a: Artikel | undefined, deutsche: ReadonlySet<string>): boolean =>
  Boolean(a?.publisher && auslandsEan(a.ean) && !nenntDeutsch(a) && !deutsche.has(a.publisher))

/** Nimmt Disc-Termine heraus, deren einzige Quelle die aniSearch-Seite einer ausländischen Ausgabe ist. Gibt zurück, was entfiel. */
export function auslandsausgabenEntfernen(releases: Release[], index: DiscIndex): string[] {
  const deutsche = verlageMitDeutsch(index.artikel)
  const fremd = releases.filter((r) => r.releaseType === 'disc' && istAuslandsausgabe(index.artikel[einzigerArtikel(r) ?? ''], deutsche))
  for (const r of fremd) releases.splice(releases.indexOf(r), 1)
  return fremd.map((r) => `${r.name} (${r.schedule.firstEpisodeDate})`)
}
