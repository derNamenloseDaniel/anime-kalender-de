import { mockup } from '../register.ts'

/**
 * Film-Reiter (Daniel, 20.12.2026): ein Film einer Reihe mit mindestens zwei Filmen trägt Reiter „1, 2, 3 …“ wie die Staffeln einer Serie.
 * Zeigt die echte Komponente ohne Ersatz (Bildvergleich Vorher/Nachher): Evangelion (Rebuild 1–4), Detektiv Conan (35 Filme, Leiste rollt),
 * Slime (genau zwei Filme), Pokémon (26 Filme, einzelne ohne Synchro).
 */
mockup({
  name: 'film-reiter',
  titel: 'Reiter für die Filme einer Reihe',
  ausschnitt: 'detailpanel',
  faelle: ['evangelion-filme', 'detektiv-conan-film', 'slime-zwei-filme', 'pokemon-film'],
  mit360: true,
  varianten: {
    A: {
      ersatz: {},
      notiz: 'Über dem Kasten stehen die Filme der Reihe als Zahlen in Erscheinungsreihenfolge; ein Tipp wechselt zum Film. Der Tooltip nennt Titel und Jahr, ein angekündigter oder ungesprochener Film ist gestrichelt.',
    },
  },
})
