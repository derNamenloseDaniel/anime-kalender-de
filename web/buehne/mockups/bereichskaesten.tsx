import { mockup } from '../register.ts'

/** Bereichskästen im Antwortkasten (Daniel, 03.12.2026): jeder Bereich ein getönter Kasten, das Label als Reiter oben links. Zeigt die echte Komponente ohne Ersatz (Bildvergleich Vorher/Nachher). */
mockup({
  name: 'bereichskaesten',
  titel: 'Bereichskästen mit Reiter oben links',
  ausschnitt: 'detailpanel',
  faelle: ['chihiro', 'akira', 'fernsehtag-dragon-ball', 'fernsehtag-yashahime', 'one-piece', '86'],
  varianten: {
    A: {
      ersatz: {},
      notiz: 'Jeder Bereich unter „Auf Deutsch verfügbar“ ist ein Kasten in der Farbe seines Bereichs; das Wort sitzt als gefüllter Reiter bündig oben links im Kasten, das Zeichen (Münze usw.) klein davor.',
    },
  },
})
