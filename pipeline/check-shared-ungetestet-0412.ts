/**
 * Tests für drei bisher ungetestete Funktionen aus `shared/` (Nacht-Auftrag Q6d, Issue 4420), die Anzeige und Daten zugleich speisen:
 * `mediumAus` (Editionsangabe → „DVD“/„Blu-ray“/„DVD + BD“), `unterscheidenderZusatz` (Reihenname aus dem Originaltitel) und
 * `platformFromSite` (AniList-Linkziel → Plattform-ID). Soll-Werte sind Literale, keine Rückgabe des Prüflings. Läuft in `check:logic`.
 */
import { mediumAus } from '../shared/disc-medium.ts'
import { platformFromSite } from '../shared/mappings.ts'
import { unterscheidenderZusatz } from '../shared/titles.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (ist === soll) return
  fehler++
  console.error(`FEHLER: ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}

/* mediumAus: das Medium steht am Ende oder mittendrin, „beides“ gewinnt, ohne Angabe bleibt es leer. */
gleich('medium: keine Angabe', mediumAus(undefined), undefined)
gleich('medium: leerer Text', mediumAus(''), undefined)
gleich('medium: Blu-ray am Ende', mediumAus('Limited Steelbook Edition, Blu-ray'), 'Blu-ray')
gleich('medium: Bluray ohne Strich', mediumAus('Bluray Box'), 'Blu-ray')
gleich('medium: groß geschrieben', mediumAus('BLU-RAY Collector'), 'Blu-ray')
gleich('medium: DVD mittendrin', mediumAus('Komplettbox DVD Edition'), 'DVD')
gleich('medium: dvd klein', mediumAus('dvd-box'), 'DVD')
gleich('medium: beides mit Und', mediumAus('DVD & Blu-ray'), 'DVD + BD')
gleich('medium: beides, Blu-ray zuerst', mediumAus('Blu-ray und DVD'), 'DVD + BD')
gleich('medium: DVDs ist kein Wortrand', mediumAus('Mehrere DVDs'), undefined)
gleich('medium: weder noch', mediumAus('Sammelbox Limited Edition'), undefined)

/* unterscheidenderZusatz: Zusatz ab dem ersten abweichenden Wort, Part/Cour wird Teil, sonst nichts erfunden. */
gleich('zusatz: Part 2', unterscheidenderZusatz('Attack on Titan 2nd Season Part 2', 'Attack on Titan 2nd Season'), 'Teil 2')
gleich('zusatz: Cour 2', unterscheidenderZusatz('Foo Cour 2', 'Foo'), 'Teil 2')
gleich('zusatz: klein geschrieben part', unterscheidenderZusatz('Foo part 3', 'Foo'), 'Teil 3')
gleich('zusatz: Part mit Titelrest', unterscheidenderZusatz('Attack on Titan Part 3 - The Conflict', 'Attack on Titan'), 'Teil 3 - The Conflict')
gleich('zusatz: Doppelpunkt gehört zum Namen', unterscheidenderZusatz('Black Clover: Jump Festa 2016 Special', 'Black Clover'), 'Jump Festa 2016 Special')
gleich('zusatz: Gedankenstrich vorn weg', unterscheidenderZusatz('Foo - Bar', 'Foo'), 'Bar')
gleich('zusatz: Wortvergleich ohne Groß/Klein', unterscheidenderZusatz('foo Season 2', 'Foo'), 'Season 2')
gleich('zusatz: Season bleibt Season', unterscheidenderZusatz('Foo Season 2 Part 2', 'Foo Season 2'), 'Teil 2')
gleich('zusatz: Part 2b kein Teil', unterscheidenderZusatz('Foo Part 2b', 'Foo'), 'Part 2b')
gleich('zusatz: Part und Cour in einem Zusatz', unterscheidenderZusatz('Foo Part 2 Cour 3', 'Foo'), 'Teil 2 Teil 3')
gleich('zusatz: Apart ist kein Part', unterscheidenderZusatz('Foo Apart 2', 'Foo'), 'Apart 2')
gleich('zusatz: führender Leerraum', unterscheidenderZusatz(' Foo Part 2', 'Foo'), 'Teil 2')
gleich('zusatz: Komma am Namen', unterscheidenderZusatz('Foo, Bar', 'Foo'), 'Bar')
gleich('zusatz: Ausrufezeichen am Namen', unterscheidenderZusatz('Foo! Bar', 'Foo'), 'Bar')
gleich('zusatz: Fragezeichen am Namen', unterscheidenderZusatz('Foo? Bar', 'Foo'), 'Bar')
gleich('zusatz: Punkt am Namen', unterscheidenderZusatz('Foo. Bar', 'Foo'), 'Bar')
gleich('zusatz: Bindestrich am Namen', unterscheidenderZusatz('Foo- Bar', 'Foo'), 'Bar')
gleich('zusatz: Halbgeviertstrich am Namen', unterscheidenderZusatz('Foo– Bar', 'Foo'), 'Bar')
gleich('zusatz: Geviertstrich am Namen', unterscheidenderZusatz('Foo— Bar', 'Foo'), 'Bar')
gleich('zusatz: Doppelpunkt vorn am Wort', unterscheidenderZusatz('Foo :Bar X', 'Foo Bar'), 'X')
gleich('zusatz: Ausrufezeichen vorn am Wort', unterscheidenderZusatz('Foo !Bar X', 'Foo Bar'), 'X')
gleich('zusatz: Doppelpunkt allein', unterscheidenderZusatz('Foo : Bar', 'Foo'), 'Bar')
gleich('zusatz: Geviertstrich allein', unterscheidenderZusatz('Foo — Bar', 'Foo'), 'Bar')
gleich('zusatz: Halbgeviertstrich allein', unterscheidenderZusatz('Foo – Bar', 'Foo'), 'Bar')
gleich('zusatz: Original gleich', unterscheidenderZusatz('Foo Season 2', 'Foo Season 2'), undefined)
gleich('zusatz: Original fehlt', unterscheidenderZusatz(undefined, 'Foo'), undefined)
gleich('zusatz: Geschwister fehlt', unterscheidenderZusatz('Foo Part 2', undefined), undefined)
gleich('zusatz: leeres Original', unterscheidenderZusatz('', 'Foo'), undefined)
gleich('zusatz: Original ist nur Anfang des Geschwisters', unterscheidenderZusatz('Black Clover', 'Black Clover: Jump Festa'), undefined)
gleich('zusatz: nur Leerraum', unterscheidenderZusatz('  ', 'Foo'), undefined)

/* platformFromSite: je Plattform mindestens zwei Schreibweisen, Fremdes und Beinahe-Treffer bleiben leer. */
gleich('site: Crunchyroll', platformFromSite('Crunchyroll'), 'crunchyroll')
gleich('site: Crunchyroll klein', platformFromSite('crunchyroll.com'), 'crunchyroll')
gleich('site: Netflix', platformFromSite('Netflix'), 'netflix')
gleich('site: Netflix Adresse', platformFromSite('NETFLIX Germany'), 'netflix')
gleich('site: Amazon', platformFromSite('Amazon'), 'primevideo')
gleich('site: Prime Video', platformFromSite('Prime Video'), 'primevideo')
gleich('site: Amazon Prime Video', platformFromSite('Amazon Prime Video'), 'primevideo')
gleich('site: Disney', platformFromSite('Disney Plus'), 'disneyplus')
gleich('site: Disney klein', platformFromSite('disney+'), 'disneyplus')
gleich('site: ADN ausgeschrieben', platformFromSite('Animation Digital Network'), 'adn')
gleich('site: ADN Kürzel', platformFromSite('ADN'), 'adn')
gleich('site: adn klein', platformFromSite('adn'), 'adn')
gleich('site: Adnan ist nicht ADN', platformFromSite('Adnan Anime'), undefined)
gleich('site: YouTube', platformFromSite('YouTube'), 'youtube')
gleich('site: YouTube klein', platformFromSite('youtube.com/anime'), 'youtube')
gleich('site: Hulu', platformFromSite('Hulu'), undefined)
gleich('site: leer', platformFromSite(''), undefined)

if (fehler > 0) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-shared-ungetestet-0412: ok')
