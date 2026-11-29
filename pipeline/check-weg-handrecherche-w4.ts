/**
 * Wächter für `data/curated/weg-handrecherche-w4.yaml` (Auftrag kein-weg-lauf3, 29.11.2026): Jeder Handeintrag gibt einem Titel ohne Weg
 * eine Disc-Ausgabe mit belegter deutscher Tonspur. Der Bau liest die Datei über `loadCurated`; hier steht, was ein Eintrag mindestens tragen muss.
 */
import { loadCurated } from './lib/curated.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Erwartung je Eintrag: Kennung, Tag und Verlag stehen als feste Werte hier, nicht aus der Datei. */
const SOLL = [
  { slug: 'shaolin-wuzang-komplette-serie-rough-trade-dvd-2016-10-21', anilistId: 102501, tag: '2016-10-21', verlag: 'Rough Trade' },
  { slug: 'pikachus-ferien-pokemon-der-film-dvd-2001-11-08', anilistId: 5526, tag: '2001-11-08', verlag: 'Warner Bros. Family Entertainment' },
]
type Soll = (typeof SOLL)[number]
type Eintrag = ReturnType<typeof loadCurated>[number]

const BELEG = 'https://www.zeichentrickserien.de/dvd/'

/** Was an einem Eintrag gegen die Erwartung verstößt; leer = in Ordnung. */
function eintragFehler(e: Eintrag, soll: Soll): string[] {
  const f: string[] = []
  if (e.anilistId !== soll.anilistId) f.push('AniList-Kennung')
  if (!(e.platform === 'disc' && e.releaseType === 'disc' && e.schedule?.firstEpisodeDate === soll.tag)) f.push('Disc mit Erscheinungstag')
  if ((e.sources ?? [])[0]?.startsWith(BELEG) !== true) f.push('erste Quelle ist die DVD-Seite')
  if (!/Deutsche Tonspur/.test(e.note ?? '')) f.push('deutsche Tonspur im Hinweis')
  if (e.titleDe !== undefined) f.push('eigener deutscher Titel (der Bau übernähme ihn als titleDe)')
  if (e.publisher !== soll.verlag) f.push(`Verlag ${soll.verlag}`)
  return f
}

/** Wie viele Einträge der Liste tragen einen Soll-Slug; ein doppelter Slug zählt doppelt. */
const anzahlHand = (liste: Eintrag[]): number => liste.filter((e) => SOLL.some((s) => s.slug === e.slug)).length
const genauEinmal = (liste: Eintrag[]): boolean => anzahlHand(liste) === SOLL.length

const alle = loadCurated()
pruefe('alle Handeinträge stehen genau einmal in der kuratierten Liste', genauEinmal(alle), anzahlHand(alle))

for (const soll of SOLL) {
  const e = alle.find((x) => x.slug === soll.slug)
  pruefe(`${soll.slug}: Eintrag vorhanden`, e !== undefined)
  if (!e) continue
  pruefe(`${soll.slug}: Erwartung erfüllt`, eintragFehler(e, soll).length === 0, eintragFehler(e, soll))
}

// Negativproben: jede Verletzung muss genau ihre Meldung auslösen (sonst wäre der Wächter nur ein Ist-Stand).
const gut = alle.find((x) => x.slug === SOLL[0]!.slug)!
const verletzt = (aus: Partial<Eintrag>, erwartet: string): void =>
  pruefe(`Negativprobe: ${erwartet}`, eintragFehler({ ...gut, ...aus }, SOLL[0]!).join('|') === erwartet, eintragFehler({ ...gut, ...aus }, SOLL[0]!))
verletzt({ anilistId: 1 }, 'AniList-Kennung')
verletzt({ platform: 'netflix' }, 'Disc mit Erscheinungstag')
verletzt({ schedule: { firstEpisodeDate: '2016-10-22' } }, 'Disc mit Erscheinungstag')
verletzt({ sources: ['https://www.anime2you.de/news/1/x/'] }, 'erste Quelle ist die DVD-Seite')
verletzt({ sources: [] }, 'erste Quelle ist die DVD-Seite')
verletzt({ note: 'Japanisch' }, 'deutsche Tonspur im Hinweis')
verletzt({ titleDe: 'Shaolin' }, 'eigener deutscher Titel (der Bau übernähme ihn als titleDe)')
verletzt({ releaseType: 'batch' }, 'Disc mit Erscheinungstag')
verletzt({ publisher: 'Kazé' }, 'Verlag Rough Trade')
pruefe('Negativprobe: doppelter Slug ist nicht „genau einmal“', !genauEinmal([...alle, gut]), anzahlHand([...alle, gut]))
pruefe('Negativprobe: fehlender Slug ist nicht „genau einmal“', !genauEinmal(alle.filter((e) => e.slug !== gut.slug)))

process.exit(fehler ? 1 : 0)
