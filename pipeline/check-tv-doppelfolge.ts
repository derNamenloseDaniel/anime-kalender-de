/**
 * Zusicherungen zur Doppelfolge „A / B“ einer TV-Sendung (`doppelfolgeNummer`, `lib/tv-doppelfolge.ts`, aufgerufen in `sendungenAnhaengen`;
 * Mängelart `tv-sichtung-ohne-folge`, Yuna & Stitch 5027: „Der Riesenstitch / Felix, der Putzteufel“ = Folge 4 und 5).
 * Erfundene Titel ab 900000, keine echten Dateien; das Soll ist von Hand gerechnet.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-tv-doppelfolge.ts`
 */
import type { Release } from '../shared/types.ts'
import { doppelfolgeNummer } from './lib/tv-doppelfolge.ts'
import { sendungenAnhaengen, type WikiListen } from './lib/tv-termine.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const T = 900301
const LISTE = [
  [1, 'Ein erster Anfang hier'],
  [2, 'Der große Riesenfisch'],
  [3, 'Felix, der kleine Putzteufel'],
  [4, 'Die Ananasfabrik am Meer'],
  [6, 'Das sechste Abenteuer'],
  [7, 'Das siebte Abenteuer'],
] as const
const wiki: WikiListen = { [T]: { seite: 'T', folgen: LISTE.map(([nr, dt]) => ({ nr, dt })) } }
const sendung = (folge: string) => ({ titleId: T, titel: `Reihe ${T}`, folge, sender: 'KiKA', start: '2026-09-20T06:10:00+02:00', ende: '2026-09-20T06:30:00+02:00', gesehenAm: '2026-09-19' })
const termin = { titleId: T, platform: 'tv', sender: 'KiKA', slug: `t-${T}`, schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release

/** Die Nummer der Sendung über den echten Aufrufer `sendungenAnhaengen`. */
function nummer(folge: string): number | undefined {
  const r = { ...termin } as Release
  sendungenAnhaengen([r], [sendung(folge)], '2026-01-01', wiki)
  return r.sendungen?.[0]?.nr
}
const aus = (nr: Record<string, number>) => (h: string) => nr[h]

console.log('\nDoppelfolge über den echten Aufrufer')
pruefe('zwei benachbarte Folgen (2, 3) → Nummer der ersten Hälfte', nummer('Der große Riesenfisch / Felix, der kleine Putzteufel') === 2, nummer('Der große Riesenfisch / Felix, der kleine Putzteufel'))
pruefe('Schreibvariante (Apostroph, Zeichensetzung) trifft über den Kern', nummer('Der große Riesenfisch / Felix der kleine Putzteufel!') === 2)
pruefe('Hälften nicht benachbart (3 und 4 sind benachbart, 4 und 6 nicht) → keine Nummer', nummer('Die Ananasfabrik am Meer / Das sechste Abenteuer') === undefined)
pruefe('Hälften in falscher Reihenfolge (3 vor 2) → keine Nummer', nummer('Felix, der kleine Putzteufel / Der große Riesenfisch') === undefined)
pruefe('eine Hälfte steht in keiner Liste → keine Nummer', nummer('Der große Riesenfisch / Etwas ganz Unbekanntes') === undefined)
pruefe('drei Teile „A / B / C“ → keine Nummer', nummer('Das sechste Abenteuer / Das siebte Abenteuer / Der große Riesenfisch') === undefined)
pruefe('Folgentitel ohne Schrägstrich bleibt unberührt (Einzelfolge)', nummer('Der große Riesenfisch') === 2)
pruefe('führt die Liste den ganzen Doppeltitel als eine Folge (9), gilt diese Nummer vor der ersten Hälfte (2)', (() => {
  const ganz = 'Der große Riesenfisch / Felix, der kleine Putzteufel'
  const r = { ...termin } as Release
  const mitGanz: WikiListen = { [T]: { seite: 'T', folgen: [...LISTE, [9, ganz] as const].map(([nr, dt]) => ({ nr, dt })) } }
  sendungenAnhaengen([r], [sendung(ganz)], '2026-01-01', mitGanz)
  return r.sendungen?.[0]?.nr
})() === 9)

console.log('\ndoppelfolgeNummer: Grenzen')
const n = aus({ A: 4, B: 5, C: 7, D: 3 })
pruefe('Abstand genau 1 gilt', doppelfolgeNummer('A / B', n) === 4)
pruefe('Abstand 2 gilt nicht', doppelfolgeNummer('B / C', n) === undefined)
pruefe('Abstand −1 (umgekehrt) gilt nicht', doppelfolgeNummer('B / A', n) === undefined)
pruefe('gleiche Nummer zweimal gilt nicht', doppelfolgeNummer('A / A', n) === undefined)
pruefe('erste Hälfte unbekannt → keine Nummer', doppelfolgeNummer('X / B', n) === undefined)
pruefe('zweite Hälfte unbekannt → keine Nummer', doppelfolgeNummer('A / X', n) === undefined)
pruefe('doppeltes Leerzeichen nach dem Strich: die Hälfte wird beschnitten', doppelfolgeNummer('A /  B', n) === 4)
pruefe('Schrägstrich ohne Leerzeichen („A/B“) ist keine Doppelfolge', doppelfolgeNummer('A/B', n) === undefined)

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nalle Zusicherungen halten')
