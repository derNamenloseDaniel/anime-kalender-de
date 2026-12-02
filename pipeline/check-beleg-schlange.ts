/**
 * Prüft die Adressen der Beleg-Schlange (`leseAdressen` in `pipeline/lib/beleg-schlange.ts`, von `pipeline/belege-lesen.ts` aufgerufen): Adressen der Liste „Belege ohne Fundstelle" kommen dazu,
 * keine doppelt, und aniSearch und Kinoheld holt die Liste nicht zurück (ihre Termin-Adressen bleiben in der Schlange).
 * Aufruf: npx tsx pipeline/check-beleg-schlange.ts   (Exit 1 bei Verstoß)
 */
import type { BelegGedaechtnis, Lesung } from './lib/beleg-lesung.ts'
import { leseAdressen } from './lib/beleg-schlange.ts'
import type { Gruppe } from './lib/beleg-suche.ts'

let fehler = 0
const pruefe = (name: string, ok: boolean, info = ''): void => {
  console.log(ok ? '✓' : '✗', name, info)
  if (!ok) fehler++
}

const A2Y_1 = 'https://www.anime2you.de/news/9000001/eins/'
const A2Y_2 = 'https://www.anime2you.de/news/9000002/zwei/'
const ADN = 'https://news.animationdigitalnetwork.com/de/2026/9000003-drei'
const AS_1 = 'https://www.anisearch.de/article/9000004,vier'
const AS_2 = 'https://www.anisearch.de/article/9000005,fuenf'
const KINO_1 = 'https://www.kinoheld.de/film/9000006-sechs'
const KINO_2 = 'https://www.kinoheld.de/film/9000007-sieben'
const MIT_MARKE = 'https://www.anime2you.de/news/9000008/mit-marke/'

/** Eine Lesung ohne Fundstelle (keine Marke, ein Titel) landet auf der Liste; die mit Marke nicht. */
const lesung = (mitMarke: boolean): Lesung => ({ am: '2026-10-28', hash: 'h', bild: 'b.webp', qs: 'ok', bildfassung: 3, ...(mitMarke ? { markierung: [0.1, 0.1, 0.5, 0.1] as [number, number, number, number] } : {}) })
const ohne = [A2Y_1, A2Y_2, ADN, AS_1, AS_2, KINO_1, KINO_2]
const ged: BelegGedaechtnis = Object.fromEntries([...ohne.map((u) => [u, { zuletzt: '2026-10-28', lesungen: [lesung(false)] }]), [MIT_MARKE, { zuletzt: '2026-10-28', lesungen: [lesung(true)] }]])
const gruppen = new Map<string, Gruppe[]>([...ohne, MIT_MARKE].map((u, i) => [u, [{ id: 900001 + i, suchen: ['Titel'], tage: [] }]]))

const sortiert = (a: string[]): string => [...a].sort().join('\n')

const nurListe = leseAdressen([], ged, gruppen)
pruefe('Zusatz: Adressen ohne Fundstelle kommen in die Schlange (Anime2You, ADN)', nurListe.includes(A2Y_1) && nurListe.includes(A2Y_2) && nurListe.includes(ADN), nurListe.join(' '))
pruefe('Zusatz: eine Adresse mit Marke kommt nicht dazu', !nurListe.includes(MIT_MARKE))
pruefe('Filter: aniSearch holt die Liste nicht zurück', !nurListe.includes(AS_1) && !nurListe.includes(AS_2))
pruefe('Filter: Kinoheld holt die Liste nicht zurück', !nurListe.includes(KINO_1) && !nurListe.includes(KINO_2))
pruefe('Filter: genau die drei übrigen Adressen', sortiert(nurListe) === sortiert([A2Y_1, A2Y_2, ADN]))

const gemischt = leseAdressen([A2Y_2, MIT_MARKE, AS_1, KINO_1], ged, gruppen)
pruefe('Doppelte: dieselbe Adresse aus beiden Quellen steht einmal', gemischt.filter((u) => u === A2Y_2).length === 1, gemischt.join(' '))
pruefe('Doppelte: keine Adresse steht zweimal', new Set(gemischt).size === gemischt.length)
pruefe('Normal: Termin-Adressen von aniSearch und Kinoheld bleiben in der Schlange', gemischt.includes(AS_1) && gemischt.includes(KINO_1))
pruefe('Normal: die Adresse mit Marke bleibt, wenn der Termin sie nennt', gemischt.includes(MIT_MARKE))
pruefe('Ganz: normal plus Liste ohne aniSearch und Kinoheld', sortiert(gemischt) === sortiert([A2Y_2, MIT_MARKE, AS_1, KINO_1, A2Y_1, ADN]))
pruefe('Reihenfolge: die Adressen der Termine stehen vor denen der Liste', gemischt.indexOf(MIT_MARKE) < gemischt.indexOf(A2Y_1))

const ohneListe = leseAdressen([A2Y_1], {}, new Map())
pruefe('Leer: ohne Gedächtnis bleibt die normale Liste', ohneListe.length === 1 && ohneListe[0] === A2Y_1)
const kaputt = leseAdressen([], { 'keine adresse': { zuletzt: '2026-10-28', lesungen: [lesung(false)] } }, new Map([['keine adresse', [{ id: 900100, suchen: ['Titel'], tage: [] }]]]))
pruefe('Kaputt: eine Adresse ohne bestimmbaren Host holt die Liste nicht zurück', kaputt.length === 0, kaputt.join(' '))

console.log(fehler ? `✖ ${fehler} Verstöße` : '✔ Beleg-Schlange: Liste kommt dazu, ohne Doppelte, aniSearch und Kinoheld bleiben draußen')
process.exit(fehler ? 1 : 0)
