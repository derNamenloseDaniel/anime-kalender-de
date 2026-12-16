/**
 * Titel und Beschreibung der Reiter mit eigener Seite (`shared/ansicht-seiten.ts`): für den Kopf der Seite
 * (`ansicht-seiten.ts`) und das Vorschaubild (`og-ansicht.ts`). Allgemein gehalten, die Favoriten liegen nur im Browser.
 */
import type { AnsichtMitSeite } from '../../shared/ansicht-seiten.ts'

export interface AnsichtText {
  titel: string
  beschreibung: string
}

export const ANSICHT_TEXTE: Record<AnsichtMitSeite, AnsichtText> = {
  verpasst: {
    titel: 'Verpasst? – Anime-Kalender DE',
    beschreibung: 'Neue Folgen deiner Favoriten, die du noch nicht gesehen hast.',
  },
}
