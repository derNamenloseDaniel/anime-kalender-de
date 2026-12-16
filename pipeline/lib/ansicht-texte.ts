/**
 * Titel und Beschreibung der Reiter mit eigener Seite (`shared/ansicht-seiten.ts`): für den Kopf der Seite
 * (`ansicht-seiten.ts`) und das Vorschaubild (`og-ansicht.ts`). Allgemein gehalten, die Favoriten liegen nur im Browser;
 * jede Aussage steht schon so in der Seite selbst oder im Projektziel (Termine, Filter, Kalender-Abo, Newsletter).
 */
import type { AnsichtMitSeite } from '../../shared/ansicht-seiten.ts'

export interface AnsichtText {
  /** Name des Reiters, groß im Vorschaubild. */
  reiter: string
  titel: string
  beschreibung: string
}

const MARKE = 'Anime-Kalender DE'

function text(reiter: string, beschreibung: string): AnsichtText {
  return { reiter, titel: `${reiter} – ${MARKE}`, beschreibung }
}

export const ANSICHT_TEXTE: Record<AnsichtMitSeite, AnsichtText> = {
  monat: text('Monat', 'Alle Anime-Termine mit deutscher Synchro im Monatsüberblick.'),
  datenbank: text('Datenbank', 'Alle Anime mit deutscher Synchro, filterbar nach Anbieter, Genre, Jahr und mehr.'),
  news: text('News', 'Neuigkeiten rund um Anime mit deutscher Synchro.'),
  saison: text('Saison', 'Die Anime der Saison mit deutscher Synchro: jetzt, zuletzt und im Ausblick.'),
  abo: text('Kalender-Abo', 'Die Anime-Termine als Kalender-Abo in den eigenen Kalender übernehmen.'),
  newsletter: text('Newsletter', 'Rechtzeitig per E-Mail erfahren, wann neue Anime-Folgen auf Deutsch erscheinen.'),
  quellen: text('Quellen', 'Woher die Termine und Synchro-Angaben stammen.'),
  verpasst: text('Verpasst?', 'Neue Folgen deiner Favoriten, die du noch nicht gesehen hast.'),
  entdecken: text('Entdecken', 'Anime mit deutscher Synchro entdecken: was gucken?'),
  impressum: text('Impressum', 'Anbieterkennzeichnung von Anime-Kalender DE.'),
  datenschutz: text('Datenschutz', 'Wie Anime-Kalender DE mit deinen Daten umgeht.'),
}
