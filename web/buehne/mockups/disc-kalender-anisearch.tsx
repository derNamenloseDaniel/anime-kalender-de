import { mockup } from '../register.ts'

/*
  Kalenderknopf an Disc-Varianten, die nur ein aniSearch-Artikel kennt (Daniel, 06.12.2026: „Warum kalender icon nicht bei allen
  einträgen?“). Vorher: nur Varianten mit Bestandstermin tragen den Knopf (Vol. 1 Steelcase, Vol. 2, Vol. 3 schlicht), nicht
  Vol. 3 Steelcase und Platinum VIP. Nachher: jede kommende Variante mit Datum aus dem Artikel. Das Nachher ist das echte Bauteil;
  die Bilder „Vorher“ stehen im PR des Baus (Stand origin/zug).
*/
mockup({
  name: 'disc-kalender-anisearch',
  titel: 'Disc-Bereich: Kalenderknopf auch bei Ausgaben nur aus aniSearch',
  ausschnitt: 'detailpanel',
  faelle: ['bocchi-the-rock-disc'],
  varianten: {
    A: {
      ersatz: {},
      notiz: 'Jede kommende Variante mit Datum trägt den Kalenderknopf; der Eintrag nennt den aniSearch-Artikel als Quelle. Ohne Datum, nur mit Monat oder erschienen: kein Knopf.',
    },
  },
})
