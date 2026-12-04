/**
 * Zusicherung: Drei Funktionen aus `shared/`, die bisher kein Test nannte, rechnen richtig.
 *  - `bereicheMitFolgen` (shared/logic.ts): ergänzte Folgen werden als deutsch eingetragen, direkt anschließende
 *    Bereiche gleicher Art zusammengezogen, Bereiche anderer Art (nicht deutsch) nie verschluckt.
 *  - `tmdbFuerTitel` (shared/folgen-anker.ts): eigene TMDB-Folgen gehen vor; der Reihenkopf nur bei gleicher Folgenzahl,
 *    gleichem Startjahr und passender Folgenlaufzeit (8 min Toleranz).
 *  - `partNummer` (shared/staffel-part.ts): „Teil N" / „Part V" nur am Namensende, nie bei Staffelangabe.
 * Soll-Werte stehen als eigene Literale hier, nicht aus den Prüflingen. Aufruf: `npm run check:logic`.
 */
import { bereicheMitFolgen } from '../shared/logic.ts'
import { tmdbFuerTitel } from '../shared/folgen-anker.ts'
import { partNummer } from '../shared/staffel-part.ts'
import type { TmdbFolge } from '../shared/folgen-zuordnung.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
function gleich(name: string, ist: unknown, soll: unknown): void {
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)
}

type B = { from: number; to: number; dub: boolean }
const b = (from: number, to: number, dub: boolean): B => ({ from, to, dub })

console.log('bereicheMitFolgen')
gleich('1–10 plus 11, 12 wird 1–12', bereicheMitFolgen([b(1, 10, true)], [11, 12]), [b(1, 12, true)])
gleich(
  'Lücke bleibt: 3–5 schließt an 1–2 an, 9 steht allein',
  bereicheMitFolgen([b(1, 2, true)], [3, 4, 5, 9]),
  [b(1, 5, true), b(9, 9, true)],
)
gleich('Abstand 2 (2 und 4) wird nicht verbunden', bereicheMitFolgen([b(1, 2, true)], [4]), [b(1, 2, true), b(4, 4, true)])
gleich('Abstand 1 (2 und 3) wird verbunden', bereicheMitFolgen([b(1, 2, true)], [3]), [b(1, 3, true)])
gleich('Bereich ohne Dub wird nicht mit Dub verschmolzen', bereicheMitFolgen([b(1, 5, false)], [6]), [b(1, 5, false), b(6, 6, true)])
gleich(
  'Dub-Folge vor einem Nicht-Dub-Bereich bleibt getrennt',
  bereicheMitFolgen([b(5, 8, false)], [4]),
  [b(4, 4, true), b(5, 8, false)],
)
gleich('Folge im schon deutschen Bereich ändert nichts (Größtes bleibt)', bereicheMitFolgen([b(1, 10, true)], [5]), [b(1, 10, true)])
gleich('Folge innerhalb eines Nicht-Dub-Bereichs bleibt als eigener Dub-Bereich', bereicheMitFolgen([b(1, 5, false)], [3]), [b(1, 5, false), b(3, 3, true)])
gleich(
  'Unsortierte Bereiche werden sortiert und zusammengezogen',
  bereicheMitFolgen([b(20, 25, true), b(1, 3, true)], [4]),
  [b(1, 4, true), b(20, 25, true)],
)
gleich('Folgen schließen zwei Bereiche zu einem', bereicheMitFolgen([b(1, 3, true), b(5, 8, true)], [4]), [b(1, 8, true)])
gleich(
  'Ohne neue Folgen bleibt die Abfolge gemischter Bereiche',
  bereicheMitFolgen([b(1, 3, true), b(4, 6, false), b(7, 9, true)], []),
  [b(1, 3, true), b(4, 6, false), b(7, 9, true)],
)
const eingabe = [b(1, 2, true)]
bereicheMitFolgen(eingabe, [3, 4])
gleich('Eingabe wird nicht verändert', eingabe, [b(1, 2, true)])

console.log('tmdbFuerTitel')
/** Eine TMDB-Staffel `s` mit `n` Folgen ab Jahr `jahr`, je `min` Minuten. */
function staffel(s: number, n: number, jahr: number, min: number | null): TmdbFolge[] {
  return Array.from({ length: n }, (_, i) => ({ s, e: i + 1, titel: `S${s}E${i + 1}`, datum: `${jahr}-0${(i % 9) + 1}-15`, minuten: min }))
}
const eigene = { folgen: staffel(1, 3, 2020, 24) }
const kopf = { folgen: [...staffel(1, 12, 2022, 24), ...staffel(2, 13, 2023, 24)] }
const alle = { '100': kopf, '7': eigene }
const reihe = (extra: object) => ({ id: 101, franchiseId: 100, episodes: 13, jpYear: 2023, runtimeMin: 24, ...extra })

pruefe('eigener Eintrag gewinnt vor dem Reihenkopf', tmdbFuerTitel(reihe({ id: 7 }), alle) === eigene)
pruefe('eigener Eintrag ohne Reihenkopf', tmdbFuerTitel({ id: 7 }, alle) === eigene)
pruefe('ohne eigenen Eintrag und ohne Reihenkopf: nichts', tmdbFuerTitel({ id: 9, episodes: 13, jpYear: 2023 }, alle) === undefined)
pruefe('Reihenkopf ohne TMDB-Eintrag: nichts', tmdbFuerTitel(reihe({ franchiseId: 555 }), alle) === undefined)
pruefe('Reihenkopf mit Staffel 2 (13 Folgen, 2023): Kopf', tmdbFuerTitel(reihe({}), alle) === kopf)
pruefe('Staffel 1 (12 Folgen, 2022): Kopf', tmdbFuerTitel(reihe({ episodes: 12, jpYear: 2022 }), alle) === kopf)
pruefe('ohne Startjahr: nichts', tmdbFuerTitel(reihe({ jpYear: null }), alle) === undefined)
pruefe('Startjahr 0 zählt als fehlend: nichts', tmdbFuerTitel(reihe({ jpYear: 0 }), alle) === undefined)
pruefe('Nachbarjahr (2024 statt 2023): nichts', tmdbFuerTitel(reihe({ jpYear: 2024 }), alle) === undefined)
pruefe('Vorjahr (2022 bei Staffel 2 von 2023): nichts', tmdbFuerTitel(reihe({ jpYear: 2022 }), alle) === undefined)
pruefe('keine Staffel mit 14 Folgen: nichts', tmdbFuerTitel(reihe({ episodes: 14 }), alle) === undefined)
pruefe('ohne Folgenzahl: nichts', tmdbFuerTitel(reihe({ episodes: null }), alle) === undefined)
pruefe('Laufzeit 16 min bei 24 min (Abstand 8): Kopf', tmdbFuerTitel(reihe({ runtimeMin: 16 }), alle) === kopf)
pruefe('Laufzeit 32 min bei 24 min (Abstand 8): Kopf', tmdbFuerTitel(reihe({ runtimeMin: 32 }), alle) === kopf)
pruefe('Laufzeit 15 min bei 24 min (Abstand 9): nichts', tmdbFuerTitel(reihe({ runtimeMin: 15 }), alle) === undefined)
pruefe('Laufzeit 33 min bei 24 min (Abstand 9): nichts', tmdbFuerTitel(reihe({ runtimeMin: 33 }), alle) === undefined)
pruefe('Ableger mit 1 min gegen 24 min: nichts', tmdbFuerTitel(reihe({ runtimeMin: 1 }), alle) === undefined)
pruefe('Titel ohne Laufzeit: Kopf', tmdbFuerTitel(reihe({ runtimeMin: null }), alle) === kopf)
const ohneMinuten = { '100': { folgen: [...staffel(1, 12, 2022, null), ...staffel(2, 13, 2023, null)] } }
pruefe('TMDB ohne Minuten: Kopf', tmdbFuerTitel(reihe({}), ohneMinuten) === ohneMinuten['100'])
const gemischt = { '100': { folgen: [...staffel(1, 12, 2022, 24), ...staffel(2, 13, 2023, 1)] } }
pruefe('Laufzeit zählt nur die eigene Staffel: Staffel 1 mit 24 min bleibt', tmdbFuerTitel(reihe({ episodes: 12, jpYear: 2022 }), gemischt) === gemischt['100'])
pruefe('Laufzeit der gewählten Staffel (1 min) gegen 24 min: nichts', tmdbFuerTitel(reihe({}), gemischt) === undefined)
const mitSpecials = { '100': { folgen: [...staffel(0, 13, 2021, 24), ...staffel(1, 12, 2022, 24)] } }
pruefe('Staffel 0 (Specials) zählt nicht: 13 Folgen finden nichts', tmdbFuerTitel(reihe({ jpYear: 2021 }), mitSpecials) === undefined)

/** Ein Reihenkopf mit genau einer Staffel (Nr. 2) aus Folgen `[Minuten, Datum]`. */
function einzeln(paare: [number | null, string | null][]): { folgen: TmdbFolge[] } {
  return { folgen: paare.map(([minuten, datum], i) => ({ s: 2, e: i + 1, titel: null, datum, minuten })) }
}
const titel3 = { id: 102, franchiseId: 100, episodes: 3, jpYear: 2023, runtimeMin: 24 }
const titel5 = { ...titel3, episodes: 5 }
const mitte = (k: { folgen: TmdbFolge[] }) => ({ '100': k })
const d = '2023-05-01'
const lz1 = einzeln([[24, d], [1, d], [24, d]])
pruefe('Median je Staffel sortiert (24, 1, 24 → 24): Kopf', tmdbFuerTitel(titel3, mitte(lz1)) === lz1)
const lz2 = einzeln([[1, d], [24, d], [1, d]])
pruefe('Median je Staffel (1, 24, 1 → 1) gegen 24 min: nichts', tmdbFuerTitel(titel3, mitte(lz2)) === undefined)
const lz3 = einzeln([[0, d], [0, d], [0, d], [24, d], [24, d]])
pruefe('Minuten 0 zählen nicht (0, 0, 0, 24, 24 → 24): Kopf', tmdbFuerTitel(titel5, mitte(lz3)) === lz3)
const dat1 = einzeln([[24, '2024-01-05'], [24, '2023-12-30'], [24, '2024-02-01']])
pruefe('Startjahr ist das früheste Datum der Staffel (2023): Kopf', tmdbFuerTitel(titel3, mitte(dat1)) === dat1)
const dat2 = einzeln([[24, null], [24, null], [24, null]])
pruefe('Staffel ganz ohne Datum: nichts', tmdbFuerTitel(titel3, mitte(dat2)) === undefined)
const dat3 = einzeln([[24, null], [24, '2023-03-01'], [24, null]])
pruefe('Ein Datum genügt, Lücken stören nicht: Kopf', tmdbFuerTitel(titel3, mitte(dat3)) === dat3)

console.log('partNummer')
const teil: [string, number | undefined][] = [
  ['Lupin III. Teil 6', 6],
  ['Lupin III. Part V', 5],
  ['Lupin III.: Part VI', 6],
  ['Lupin III. - Part IV', 4],
  ['Lupin III.–Teil 3', 3],
  ['Teil 4', 4],
  ['Foo Part I', 1],
  ['Foo Part II', 2],
  ['Foo Part III', 3],
  ['Foo Part VII', 7],
  ['Foo Part VIII', 8],
  ['Foo Part IX', 9],
  ['Foo Part X', 10],
  ['Foo Teil 0', 0],
  ['Foo part iv', 4],
  ['Foo Teil 10', 10],
  ['Foo Teil 6  ', 6],
  ['Foo Staffel 2 - Teil 2', undefined],
  ['Foo staffel 2 Teil 2', undefined],
  ['Foo Teil 6 Special', undefined],
  ['FooTeil 6', undefined],
  ['Foo Part 6', undefined],
  ['Foo Teil V', undefined],
  ['Foo Part XI', undefined],
  ['Foo (Teil 6)', undefined],
  ['Foo', undefined],
  ['', undefined],
]
/** Art und Wert, damit NaN, "6" und undefined nicht als gleich gelten. */
const art = (w: unknown): string => `${typeof w}:${String(w)}`
for (const [name, soll] of teil) gleich(`partNummer(${JSON.stringify(name)})`, art(partNummer(name)), art(soll))

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('Alle Zusicherungen halten.')
