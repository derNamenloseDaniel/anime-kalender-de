/**
 * Zusicherung zu `lib/handbeleg-nummernsprung.ts` (N-808): Ein Handbeleg mit Bereichen über einem Nummernsprung der Netflix-Zählung ohne Umrechnungsvermerk
 * fällt auf (Black Clover: Netflix 1–171 bei 170 Folgen, Nummer 103 fehlt; der Beleg stand in Netflix-Nummern und lag um 1 daneben). Je Rolle zwei Glieder:
 * Sprung mit Bereich darüber rot, Sprung mit Bereich darunter grün, kein Sprung grün, Sprung mit Vermerk grün. Die Fälle tragen eigene Kennungen
 * (Adressen 98000001–98000005, Titel 908001–908010); die Liste „Black Clover“ steht wörtlich wie in der Staffelliste vom 31.08.2026. Läuft in `check:logic`.
 */
import { findeNummernsprung, findeSpruenge, summeUndHoechste, type NummernListen } from './lib/handbeleg-nummernsprung.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} ${JSON.stringify(info)}`)
}

const st = (folgen: number[], erste: number[]) => folgen.map((f, i) => ({ seq: i + 1, name: '', folgen: f, erste: erste[i]! }))
const listen: NummernListen = {
  98000001: { staffeln: st([51, 51, 52, 16], [1, 52, 104, 156]) }, // Black-Clover-Form: Nummer 103 fehlt
  98000002: { staffeln: st([42, 42, 40], [1, 43, 86]) }, // Nummer 85 fehlt
  98000003: { staffeln: st([13, 13, 13], [1, 14, 27]) }, // durchlaufend ohne Sprung
  98000004: { staffeln: st([10, 12, 8], [1, 1, 1]) }, // je Staffel ab 1, ohne Sprung
  98000005: { staffeln: [{ seq: 1, name: '', folgen: 130, erste: 1 }, { seq: 38, name: '', folgen: 34, erste: 1089 }] }, // Staffeln fehlen im Katalog (One-Piece-Form)
}
const url = (k: string) => `https://www.netflix.com/title/${k}`
const beleg = (id: number, k: string, bereiche: [number, number][], note = 'Folgen mit deutschem Ton') =>
  ({ anilistId: id, title: `Fall ${id}`, platform: 'netflix', url: url(k), dubRanges: bereiche.map(([from, to]) => ({ from, to, dub: true })), note }) as Parameters<typeof findeNummernsprung>[0][number]
const ohneUrl = (id: number, bereiche: [number, number][]) => ({ ...beleg(id, '0', bereiche), url: undefined }) as Parameters<typeof findeNummernsprung>[0][number]
const fund = (belege: Parameters<typeof findeNummernsprung>[0], folgen?: Map<number, number>) => findeNummernsprung(belege, listen, (id) => (id === 908009 ? ['98000001'] : []), folgen)

console.log('\nSprung mit Bereich darüber: rot')
const rot1 = fund([beleg(908001, '98000001', [[1, 155], [156, 170]])])
pruefe('Black-Clover-Form: 1–155 und 156–170 über Nummer 103', rot1.length === 1 && rot1[0]!.anilistId === 908001 && rot1[0]!.kennung === '98000001', rot1)
pruefe('Text nennt Bereiche, ausgelassene Nummer, höchste Netflix-Nummer und Summe', rot1[0]?.text.includes('Bereich 1–155, 156–170') === true && rot1[0]!.text.includes('lässt 103 aus, zählt bis 171, die Liste summiert 170'), rot1[0])
const rot2 = fund([beleg(908002, '98000002', [[1, 85]])])
pruefe('zweite Liste: Bereich bis genau zur ausgelassenen Nummer 85', rot2.length === 1 && rot2[0]!.text.includes('lässt 85 aus, zählt bis 125, die Liste summiert 124'), rot2)
pruefe('Beleg ohne eigene Adresse: die Adressen des Titels gelten', fund([ohneUrl(908009, [[1, 170]])]).length === 1)

console.log('\nSprung, Bereich darunter: grün')
pruefe('Bereich endet vor der ausgelassenen Nummer (1–102)', fund([beleg(908003, '98000001', [[1, 102]])]).length === 0)
pruefe('zweite Liste: 1–84 endet vor Nummer 85', fund([beleg(908004, '98000002', [[1, 84]])]).length === 0)
pruefe('ein Bereich darüber genügt, nur der darüber wird genannt', (fund([beleg(908005, '98000001', [[1, 50], [100, 110]])])[0]?.text ?? '').includes('Bereich 100–110 '))

console.log('\nKein Sprung: grün')
pruefe('durchlaufende Nummern ohne Lücke', fund([beleg(908006, '98000003', [[1, 39]])]).length === 0)
pruefe('Zählung je Staffel ab 1', fund([beleg(908007, '98000004', [[1, 30]])]).length === 0)
pruefe('fehlende Staffeln im Katalog sind kein Sprung (Serienzählung)', fund([beleg(908008, '98000005', [[1, 130], [1089, 1122]])]).length === 0)

console.log('\nSprung mit Vermerk: grün')
pruefe('Umrechnungsvermerk in der note', fund([beleg(908001, '98000001', [[1, 154]], 'Folgen 1–154 — Umrechnung: Netflix 1–102 sind unsere 1–102, ab Netflix 104 minus 1')]).length === 0)
pruefe('zweite Liste mit Vermerk', fund([beleg(908002, '98000002', [[1, 120]], 'Umrechnung: ab Netflix 86 minus 1')]).length === 0)
pruefe('Vermerk nur im Wortlaut „Umrechnung:“, „Umrechnung“ ohne Doppelpunkt zählt nicht', fund([beleg(908001, '98000001', [[1, 154]], 'ohne Umrechnung belegt')]).length === 1)

console.log('\nGrenzen')
pruefe('Titel mit weniger Folgen als die Liste (100 von 124, Bereich bis 90) zählt für sich', fund([beleg(908010, '98000002', [[1, 90]])], new Map([[908010, 100]])).length === 0)
pruefe('Titel mit der ganzen Liste (124 Folgen) zählt', fund([beleg(908010, '98000002', [[1, 100]])], new Map([[908010, 124]])).length === 1)
pruefe('unbekannte Folgenzahl: der Beleg zählt', fund([beleg(908010, '98000002', [[1, 100]])], new Map()).length === 1)
pruefe('Folgenzahl 0 (Titel ohne Angabe): der Beleg zählt', fund([beleg(908010, '98000002', [[1, 100]])], new Map([[908010, 0]])).length === 1)
pruefe('anderer Anbieter bleibt unberührt', fund([{ ...beleg(908001, '98000001', [[1, 155]]), platform: 'disneyplus' }]).length === 0)
pruefe('Beleg ohne Bereiche bleibt unberührt', fund([{ ...beleg(908001, '98000001', []), dubRanges: undefined }]).length === 0)
pruefe('findeSpruenge: Black-Clover-Form genau eine Lücke 103', JSON.stringify(findeSpruenge(listen['98000001']!.staffeln)) === JSON.stringify([{ fehlt: 103, bis: 103 }]))
pruefe('findeSpruenge: Staffeln in umgekehrter Reihenfolge gleiche Lücke', JSON.stringify(findeSpruenge([...listen['98000001']!.staffeln!].reverse())) === JSON.stringify([{ fehlt: 103, bis: 103 }]))
pruefe('summeUndHoechste: 170 und 171', JSON.stringify(summeUndHoechste(listen['98000001']!.staffeln!)) === JSON.stringify({ summe: 170, hoechste: 171 }))
pruefe('Staffeln ohne erste Nummer: kein Sprung', findeSpruenge([{ seq: 1, folgen: 10 }, { seq: 2, folgen: 10 }]).length === 0)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nNummernsprung in Handbelegen: 23 Fälle OK')
