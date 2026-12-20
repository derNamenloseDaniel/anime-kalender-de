/**
 * `lib/anbieter-umwandeln.ts` und `lib/anbieter-luecken.ts`: der Black-Clover-Fall (80238012, 20.12.2026).
 * Netflix zählt 1–171 ohne 103, wir 1–170. Gemeldet sind alle Folgen außer 51 und 102 (die letzte Folge von Staffel 1 und 2).
 */
import { erwarteteNummern, findeLuecken } from './lib/anbieter-luecken.ts'
import type { RohFolge, RohSeite } from './lib/anbieter-roh.ts'
import { wandleUm, type UnsereFolge } from './lib/anbieter-umwandeln.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean | undefined, gefunden?: unknown) => {
  if (!ok) fehler.push(`${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

/* Unsere 170 Folgen mit eigenen Titeln. */
const unsere: UnsereFolge[] = Array.from({ length: 170 }, (_, i) => [i + 1, `Folge ${i + 1} Titel`] as const)
/* Netflix' Nummer n entspricht unserer n bis 102 und unserer n − 1 ab 104. */
const unsereNr = (n: number) => (n <= 102 ? n : n - 1)
const roh = (n: number, extra: Partial<RohFolge> = {}): RohFolge => ({ t: `Folge ${unsereNr(n)} Titel`, s: null, ton: 'gemessen', b: 'dub', sp: 'de|Deutsch', am: '2026-08-31', ...extra })
const folgen: Record<string, RohFolge> = {}
for (let n = 1; n <= 171; n++) if (n !== 51 && n !== 102 && n !== 103) folgen[String(n)] = roh(n)
folgen['104'] = roh(104, { t: 'Folge 103 Titel' })
const seite: RohSeite = {
  staffeln: [
    { seq: 1, name: 'St. 1', folgen: 51, erste: 1 },
    { seq: 2, name: 'St. 2', folgen: 51, erste: 52 },
    { seq: 3, name: 'St. 3', folgen: 52, erste: 104 },
    { seq: 4, name: 'St. 4', folgen: 16, erste: 156 },
  ],
  staffelnAm: '2026-08-31',
  folgen,
}

const z = new Map(wandleUm(folgen, unsere).map((x) => [x.anbieter, x]))
pruefe('Netflix 104 → unsere 103', z.get(104)?.unsere === 103, z.get(104))
pruefe('Netflix 155 → unsere 154', z.get(155)?.unsere === 154)
pruefe('Netflix 171 → unsere 170', z.get(171)?.unsere === 170)
pruefe('Netflix 50 → unsere 50', z.get(50)?.unsere === 50)
pruefe('keine Nummer offen', [...z.values()].every((x) => x.unsere != null && x.grund === 'titel'))

/* Ohne Titel: Reihenfolge zwischen zwei Ankern, aber nie bei ungleicher Zahl. */
const ohneTitel: Record<string, RohFolge> = {}
for (const n of [1, 2, 3, 4, 5]) ohneTitel[String(n)] = roh(n, { t: n === 1 || n === 5 ? `Folge ${n} Titel` : null })
const zo = new Map(wandleUm(ohneTitel, unsere.slice(0, 5)).map((x) => [x.anbieter, x]))
pruefe('Reihenfolge zwischen Ankern', zo.get(3)?.unsere === 3 && zo.get(3)?.grund === 'reihenfolge', zo.get(3))
const ungleich = new Map(wandleUm({ '1': roh(1), '2': roh(2, { t: null }), '5': roh(5) }, unsere.slice(0, 5)).map((x) => [x.anbieter, x]))
pruefe('ungleiche Zahl zwischen Ankern: offen, nicht geraten', ungleich.get(2)?.unsere === null && ungleich.get(2)?.grund === 'offen', ungleich.get(2))
pruefe('Titel doppelt: kein Anker', wandleUm({ '1': roh(1, { t: 'X' }), '2': roh(2, { t: 'X' }) }, [[1, 'X'], [2, 'X']]).every((x) => x.grund !== 'titel'))

const erwartet = erwarteteNummern(seite.staffeln)
pruefe('erwarteteNummern: 170 Nummern, 103 fehlt, 104 und 171 da', erwartet.length === 170 && !erwartet.includes(103) && erwartet.includes(104) && erwartet.at(-1) === 171, erwartet.length)
pruefe('erwarteteNummern: Staffel ohne erste Nummer zählt nicht', erwarteteNummern([{ seq: 1, name: null, folgen: 5, erste: null }]).length === 0)

const l = findeLuecken(seite, unsere)
const art = (a: string) => l.find((x) => x.art === a)
pruefe('a: Nummernsprung bei 103', art('a')?.text === 'Nummernsprung bei 103 (Art a)', art('a'))
pruefe('c: 51 und 102 nicht gemeldet', JSON.stringify(art('c')?.nummern) === '[51,102]' && art('c')?.text === '51, 102 nicht gemeldet (Art c)', art('c'))
pruefe('b: keine, der Anbieter führt 170 wie wir', !art('b'))
pruefe('keine Annahmen', !art('c-angenommen'))

const angenommen = findeLuecken({ ...seite, folgen: { ...folgen, '10': roh(10, { ton: 'angenommen' }), '11': roh(11, { ton: 'angenommen' }) } }, unsere)
pruefe('Annahme-Zeile', angenommen.find((x) => x.art === 'c-angenommen')?.text === '10–11 nur angenommen, nicht gemessen (Art c)')

const weniger = findeLuecken({ staffeln: [{ seq: 1, name: 'St. 1', folgen: 36, erste: 1 }], folgen: Object.fromEntries(Array.from({ length: 36 }, (_, i) => [String(i + 1), roh(i + 1, { t: `Folge ${i + 1} Titel` })])) }, unsere.slice(0, 145))
pruefe('b: Eyeshield-Fall (36 statt 145)', weniger.find((x) => x.art === 'b')?.text.startsWith('Anbieter führt 36 Folgen, wir 145: 109 fehlen dort (Art b)'), weniger.find((x) => x.art === 'b'))
pruefe('ohne unsere Liste keine Art b', !findeLuecken(seite, null).some((x) => x.art === 'b'))

console.log(`Umwandeln und Lücken: ${fehler.length ? fehler.length + ' Fehler' : 'ok'}`)
for (const f of fehler) console.error(`FEHLER: ${f}`)
process.exit(fehler.length ? 1 : 0)
