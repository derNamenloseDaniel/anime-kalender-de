/**
 * Kennung des Vorschaubilds je Release: ein Fingerabdruck über alles, was ins Bild gezeichnet wird
 * (Titel, Datumsmarke, Folge, Faktzeile, Chips) und die Gestaltungsfassung `OG_FASSUNG`.
 *
 * Der Termin-Kopf hängt vom Tag ab (nächste Folge, Folgenzahl). Ein Bild, das nur „fehlt oder nicht" geprüft
 * wird, zeigt sonst tagelang die Folge von gestern (15.12.2026: Link-Vorschau „Folge 8 von 13", aktuell
 * Folge 11). `build-og.ts` zeichnet neu, sobald die abgelegte Kennung (`public/og/kennung.txt`) von der neuen
 * abweicht; die Seiten rechnen dieselbe Kennung mit derselben Funktion und hängen sie als `?v=` an die
 * Bildadresse — Messenger holen sonst das alte Bild zur alten Adresse. Das Cover gehört nicht dazu:
 * Wechselt nur das Cover, hilft weiter `--force`.
 */
import { createHash } from 'node:crypto'
import type { Release } from '../../shared/types.ts'
import { OG_FASSUNG } from './og-fassung.ts'
import type { KartenDaten } from './og-karte.ts'
import { kartenDaten } from './og-karten-daten.ts'

/** Datei neben den Bildern: eine Zeile je Slug, „<slug> <kennung>". */
export const KENNUNG_DATEI = 'kennung.txt'

const KENNUNG_LAENGE = 10

/** Fingerabdruck der gezeichneten Eingaben samt Gestaltungsfassung. */
export function ogKennung(karte: KartenDaten, fassung: string = OG_FASSUNG): string {
  const eingaben = [karte.title, karte.datum, karte.folge, karte.fakt, ...karte.badges.map((b) => [b.text, b.color, b.akzent ? 1 : 0].join('|'))]
  return createHash('sha1').update(fassung).update('\n').update(JSON.stringify(eingaben)).digest('hex').slice(0, KENNUNG_LAENGE)
}

/** Kennung des Bilds, das `build-og.ts` am Tag `today` für das Release zeichnet. */
export function ogKennungFuer(release: Release, today: string): string {
  return ogKennung(kartenDaten(release, today))
}

export function liesKennungen(text: string | undefined): Map<string, string> {
  const liste = new Map<string, string>()
  for (const zeile of (text ?? '').split('\n')) {
    const i = zeile.lastIndexOf(' ')
    if (i > 0) liste.set(zeile.slice(0, i), zeile.slice(i + 1).trim())
  }
  return liste
}

/** Sortiert, damit zwei Läufe mit gleichem Inhalt dieselbe Datei schreiben. */
export function schreibKennungen(liste: ReadonlyMap<string, string>): string {
  return `${[...liste].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([slug, kennung]) => `${slug} ${kennung}`).join('\n')}\n`
}

/** Zeichnen, wenn das Bild fehlt, erzwungen wird oder die abgelegte Kennung nicht zur neuen passt. */
export function bildMussNeu(vorhanden: boolean, abgelegt: string | undefined, kennung: string, erzwungen: boolean): boolean {
  return erzwungen || !vorhanden || abgelegt !== kennung
}

/** Bildadresse für `og:image` und JSON-LD; die Kennung hält Messenger-Caches frisch. */
export function ogBildAdresse(site: string, release: Release, today: string): string {
  return `${site}og/${release.slug}.jpg?v=${ogKennungFuer(release, today)}`
}
