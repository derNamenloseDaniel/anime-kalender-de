import { mockup } from '../register.ts'

/**
 * Art eines Titels im Panelkopf (Issue 7914): ein Streifen am unteren Posterrand mit Zeichen und Wort, je Art eine eigene Fläche;
 * Film-Reiter mit Film-Zeichen. Die frühere Zeile über dem Titel war nicht auffällig genug.
 */
mockup({
  name: 'titelart',
  titel: 'Serie, Film oder Special auf den ersten Blick',
  ausschnitt: 'detailpanel',
  faelle: ['irregular', 'irregular-serie', 'chihiro', 'conan-special', 'slime-ova', 'conan-kurzserie', 'slime-ona-eine-folge'],
  mit360: true,
  varianten: {
    A: { ersatz: {}, notiz: 'Streifen am Poster: Serie dunkel, Film hell, Special violett, Musikvideo grün.' },
  },
})
