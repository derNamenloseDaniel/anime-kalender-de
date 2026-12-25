/**
 * Kernzeilen sagen dasselbe wie der volle Bestand (`bau/13-5-kern-gleich.ts`): der Vergleich, seine Ausnahmeliste und das Angleichen als reine Funktionen
 * an festen Zeilen. Dazu die Browserseite: `loadAllTitles` legt den Kern über den vollen Bestand; darauf beruht, was als Fehler zählt.
 * Den echten Bauschritt samt Abbruch fährt `check-kern-gleich-bau.ts`. Kennungen ab 900000. Läuft in `check:logic`.
 *
 * Aufruf: `npx tsx pipeline/check-kern-gleich.ts`
 */
import type { Title } from '../shared/types.ts'
import { loadAllTitles, type Dataset } from '../web/src/lib/data.ts'
import { KERN_LAESST_WEG, kernAbweichungen, kernWieBestand } from './bau/13-5-kern-gleich.ts'
import { titelDesFehlers } from './lib/widerspruch-marken.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

const titel = (id: number, extra: object = {}): Title => ({ id, titleDe: `T${id}`, genres: ['Drama'], ...extra }) as unknown as Title
const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

console.log('\nVergleich:')
{
  const paar = [titel(900401, { score: 71 }), titel(900402, { score: 72 })]
  pruefe('gleich: keine Meldung, auch bei anderer Reihenfolge der Felder und mit Titeln nur im Bestand', kernAbweichungen(paar, [titel(900403), { score: 72, ...titel(900402) } as Title, titel(900401, { score: 71 })]).length === 0, kernAbweichungen(paar, paar))

  const veraltet = kernAbweichungen([titel(900401, { score: 71 }), titel(900402, { score: 60 }), titel(900403, { score: 73 })], [titel(900401, { score: 71 }), titel(900402, { score: 72 }), titel(900403, { score: 74 })])
  pruefe('Kern veraltet: je Titel eine Zeile mit Kennung, Feld und beiden Werten', gleich(veraltet, ['Titel 900402: Feld „score“ in titles-core.json weicht vom Bestand ab: 60 statt 72', 'Titel 900403: Feld „score“ in titles-core.json weicht vom Bestand ab: 73 statt 74']), veraltet)

  /* Das Panel eines Kerntitels lädt den vollen Bestand nicht: Was im Kern fehlt, fehlt dem Nutzer. */
  const fehlt = kernAbweichungen([titel(900401), titel(900402), titel(900403)], [titel(900401), titel(900402, { angebotSeit: { platform: 'netflix', date: '2026-06-01' } }), titel(900403, { hasVoices: true })])
  pruefe('Feld fehlt im Kern und wird gebraucht: gemeldet mit dem Wert des Bestands', gleich(fehlt, ['Titel 900402: Feld „angebotSeit“ in titles-core.json weicht vom Bestand ab: fehlt statt {"platform":"netflix","date":"2026-06-01"}', 'Titel 900403: Feld „hasVoices“ in titles-core.json weicht vom Bestand ab: fehlt statt true']), fehlt)

  const nurKern = kernAbweichungen([titel(900401, { synchroAnkuendigung: { von: '2027-01' } })], [titel(900401)])
  pruefe('Feld nur noch im Kern: gemeldet, denn der Browser behält es', gleich(nurKern, ['Titel 900401: Feld „synchroAnkuendigung“ in titles-core.json weicht vom Bestand ab: {"von":"2027-01"} statt fehlt']), nurKern)

  pruefe('gewollte Abweichung: `tr` und `os` darf der Kern weglassen', kernAbweichungen([titel(900401), titel(900402)], [titel(900401, { tr: 5 }), titel(900402, { tr: 6, os: true })]).length === 0)
  const falscherRang = kernAbweichungen([titel(900401, { tr: 4 })], [titel(900401, { tr: 5 })])
  pruefe('ein anderer Wert ist auch dort ein Fehler: der Kern überschriebe den Rang', gleich(falscherRang, ['Titel 900401: Feld „tr“ in titles-core.json weicht vom Bestand ab: 4 statt 5']), falscherRang)
  pruefe('jede Ausnahme nennt ihren Grund; es sind genau `tr` und `os`', gleich(Object.keys(KERN_LAESST_WEG), ['tr', 'os']) && Object.values(KERN_LAESST_WEG).every((g) => g.length > 20), KERN_LAESST_WEG)

  const neu = kernAbweichungen([titel(900401), titel(900402)], [titel(900401, { feldVonMorgen: 1 }), titel(900402, { feldVonMorgen: 2 })])
  pruefe('neues Feld ohne Eintrag: fällt von selbst unter die Prüfung', neu.length === 2 && neu.every((f) => f.includes('Feld „feldVonMorgen“')), neu)
  pruefe('Kerntitel ohne Gegenstück im Bestand: nichts zu vergleichen', kernAbweichungen([titel(900409)], [titel(900401)]).length === 0)
}

console.log('\nMeldung:')
{
  const weg = (n: number, dub: boolean) => ({ platform: 'crunchyroll', url: `https://www.example.org/serie-${n}`, dub })
  const lang = (letzter: boolean) => [weg(1, true), weg(2, true), weg(3, true), weg(4, letzter), ...[5, 6, 7, 8].map((n) => weg(n, true))]
  const [zeile] = kernAbweichungen([titel(900401, { streams: lang(false) })], [titel(900401, { streams: lang(true) })])
  pruefe('lange Werte: beide Seiten beginnen kurz vor dem Unterschied und sind gekürzt', zeile === 'Titel 900401: Feld „streams“ in titles-core.json weicht vom Bestand ab: …"https://www.example.org/serie-4","dub":false},{"platform":"crunchyroll","url":"https://www.example.org/serie-5","dub":true},{"platform":"crunchyroll","url":"ht… statt …"https://www.example.org/serie-4","dub":true},{"platform":"crunchyroll","url":"https://www.example.org/serie-5","dub":true},{"platform":"crunchyroll","url":"htt…', zeile)
  /* Mit Anführungszeichen genau 160 Zeichen: passt noch ganz hin, ein Zeichen mehr wird gekürzt. */
  const mitLaenge = (n: number) => kernAbweichungen([titel(900401, { note: 'a'.repeat(n) })], [titel(900401, { note: 'b' })])[0]
  pruefe('ein Wert mit 160 Zeichen steht ganz da, mit 161 gekürzt', mitLaenge(158)!.includes(`ab: "${'a'.repeat(158)}" statt "b"`) && mitLaenge(159)!.includes(`ab: "${'a'.repeat(159)}… statt "b"`), [mitLaenge(158), mitLaenge(159)])
  pruefe('Fehlerzeile trägt genau eine Titelkennung (Marke zum Zurückhalten)', titelDesFehlers(zeile!, new Map(), () => true) === 900401)

  const viele = (n: number, score: number) => Array.from({ length: n }, (_, i) => titel(900500 + i, { score }))
  pruefe('20 Abweichungen stehen alle da', kernAbweichungen(viele(20, 1), viele(20, 2)).length === 20)
  const mehr = kernAbweichungen(viele(23, 1), viele(23, 2))
  pruefe('ab der 21. nur noch die Zahl', mehr.length === 21 && mehr[19]!.startsWith('Titel 900519:') && mehr[20] === '… und 3 weitere Abweichungen', mehr.slice(19))
}

console.log('\nAngleichen:')
{
  const kern = [titel(900402, { score: 60, alt: true }), titel(900401), titel(-900404), titel(900403)]
  const bestand = [titel(900401, { tr: 1 }), titel(900402, { score: 72, tr: 2, os: true }), titel(900403, { neu: 1, tr: 3 }), titel(900405)]
  const neu = kernWieBestand(kern, bestand)
  pruefe('veraltete Zeile trägt die Felder des Bestands, das überholte Feld ist weg, `tr` und `os` bleiben draußen', gleich(neu[0], titel(900402, { score: 72 })), neu[0])
  pruefe('auch die letzte Zeile, nicht nur die erste', gleich(neu[3], titel(900403, { neu: 1 })), neu[3])
  pruefe('gleiche Zeile und Zeile ohne Gegenstück bleiben dieselben Objekte', neu[1] === kern[1] && neu[2] === kern[2])
  pruefe('Auswahl und Reihenfolge des Kerns bleiben', gleich(neu.map((t) => t.id), [900402, 900401, -900404, 900403]), neu.map((t) => t.id))
  pruefe('danach meldet der Vergleich nichts', kernAbweichungen(neu, bestand).length === 0, kernAbweichungen(neu, bestand))
}

console.log('\nBrowser (`loadAllTitles`):')
{
  const ohneKern = [titel(900401, { score: 71, tr: 1 }), titel(900402, { score: 72, tr: 2 })]
  globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => ohneKern })) as unknown as typeof fetch
  const data = { titleById: new Map([[900402, titel(900402, { score: 60 })]]) } as unknown as Dataset
  const zeilen = (await loadAllTitles(data)) as (Title & { tr?: number })[]
  pruefe('der Wert des Kerns überschreibt den des Bestands: deshalb ist jeder andere Wert ein Fehler', zeilen[1]?.score === 60 && zeilen[0]?.score === 71, zeilen)
  pruefe('was der Kern weglässt, kommt aus dem Bestand: deshalb dürfen `tr` und `os` fehlen', zeilen[1]?.tr === 2, zeilen[1])
}

if (verletzt) process.exit(1)
console.log('\nKern gleich Bestand: alle Zusicherungen gehalten.')
