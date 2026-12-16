/**
 * Inhalt und Kennung des Vorschaubilds je Reiter mit eigener Seite (`public/og/ansicht-<ansicht>.jpg`, 16.12.2026).
 *
 * Vorher trugen alle Reiter das Markenbild der Startseite (`default.jpg`): Wer `/news/` oder `/verpasst/` teilte, sah in
 * WhatsApp Logo und Slogan, nichts vom Reiter. Das Bild nennt jetzt den Reiter, dessen Beschreibung (`ansicht-texte.ts`) und die Adresse
 * der Seite. Keine Nutzerdaten (die Favoriten liegen nur im Browser) und kein Tagesbestand; nur die Saison trägt ihren Namen aus dem
 * Datum. Wie bei `og-kennung.ts`/`og-standard.ts` ändert die Kennung sich bei jeder Änderung der Eingaben, und die Seiten hängen sie
 * als `?v=` an die Bildadresse (Messenger holen sonst das alte Bild zur alten Adresse). Die Kennungen stehen in `public/og/ansicht-kennung.txt`.
 */
import { createHash } from 'node:crypto'
import type { AnsichtMitSeite } from '../../shared/ansicht-seiten.ts'
import { saisonText, saisonVon } from '../../shared/saison.ts'
import { ANSICHT_TEXTE } from './ansicht-texte.ts'
import { OG_FASSUNG } from './og-fassung.ts'

/** Datei neben den Bildern: eine Zeile je Reiter, „<ansicht> <kennung>“ (Format wie `og-kennung.ts`). */
export const ANSICHT_KENNUNG_DATEI = 'ansicht-kennung.txt'

export interface AnsichtKarte {
  /** Name des Reiters, groß. */
  reiter: string
  /** Zusatz hinter dem Namen (Saison: „Herbst 2026“), sonst leer. */
  zusatz: string
  beschreibung: string
  /** Adresse der Seite ohne Schema, leise unten im Bild. */
  adresse: string
}

/** Die Eingaben des Bilds; `heute` (JJJJ-MM-TT) wirkt nur bei der Saison. */
export function ansichtKarte(ansicht: AnsichtMitSeite, heute: string): AnsichtKarte {
  const { reiter, beschreibung } = ANSICHT_TEXTE[ansicht]
  return { reiter, zusatz: ansicht === 'saison' ? saisonText(saisonVon(heute)) : '', beschreibung, adresse: `anime-kalender.de/${ansicht}/` }
}

/** Fingerabdruck aller Eingaben samt Gestaltungsfassung. */
export function ansichtKennung(karte: AnsichtKarte, fassung: string = OG_FASSUNG): string {
  return createHash('sha1').update(fassung).update('\n').update(JSON.stringify(karte)).digest('hex').slice(0, 10)
}

/** Dateiname im Ordner `og/`. */
export const ansichtBildName = (ansicht: AnsichtMitSeite): string => `ansicht-${ansicht}.jpg`

/** Bildadresse für `og:image` und `twitter:image`; die Kennung hält Messenger-Caches frisch. */
export function ansichtBildAdresse(site: string, ansicht: AnsichtMitSeite, heute: string): string {
  return `${site}og/${ansichtBildName(ansicht)}?v=${ansichtKennung(ansichtKarte(ansicht, heute))}`
}
