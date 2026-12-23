import { mockup } from '../register.ts'

/**
 * Art eines Titels im Panelkopf (Issue 7914): Zeichen und Wort über dem Titel, Film-Reiter mit Film-Zeichen.
 * Variante A ist die schlichte Zeile der Seite; Variante B setzt dieselbe Zeile in eine Pille (nur Stil), sie kostet Höhe und wirkt wie ein Knopf.
 */
const PILLE = '[data-titelart]{width:max-content;border-radius:9999px;background:var(--ak-pille);padding:2px 10px}'

mockup({
  name: 'titelart',
  titel: 'Serie, Film oder Special auf den ersten Blick',
  ausschnitt: 'detailpanel',
  faelle: ['irregular', 'irregular-serie', 'chihiro', 'conan-special', 'slime-ova', 'conan-kurzserie', 'slime-ona-eine-folge'],
  mit360: true,
  varianten: {
    A: { ersatz: {}, notiz: 'Zeichen und Wort ohne Fläche, direkt über dem Titel; ruhig, keine Verwechslung mit Knöpfen.' },
    B: { ersatz: {}, stil: PILLE, notiz: 'Dieselbe Zeile als Pille.' },
  },
})
