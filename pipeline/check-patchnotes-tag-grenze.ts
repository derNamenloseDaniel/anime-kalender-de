/**
 * Grenzfälle für `istTag` (gültiger Patch-Notes-Tag) und `pruefeHighlightsJeTag` (höchstens 2 Highlights je Tag) in `shared/patchnotes.ts`.
 * Soll-Werte sind eigene Literale, nichts kommt aus dem Prüfling außer den beiden Funktionen.
 */
import { istTag, pruefeHighlightsJeTag } from '../shared/patchnotes.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

// istTag: gültige Tage
for (const s of ['2026-10-09', '2026-01-31', '2026-12-31', '2026-02-28', '2024-02-29', '2000-02-29', '2026-04-30', '0001-01-01'])
  pruefe(`istTag: ${s} ist gültig`, istTag(s) === true)

// istTag: ungültige Kalendertage (gleiches Format, aber kein echter Tag)
for (const s of ['2026-02-31', '2026-02-30', '2026-02-29', '2025-02-29', '2100-02-29', '1900-02-29', '2026-04-31', '2026-06-31', '2026-13-01', '2026-00-10', '2026-10-00', '2026-10-32'])
  pruefe(`istTag: ${s} ist kein Tag`, istTag(s) === false)

// istTag: Schaltjahre (durch 4, nicht durch 100, außer durch 400)
pruefe('istTag: 2096-02-29 gültig, 2100-02-29 nicht, 2400-02-29 gültig', istTag('2096-02-29') === true && istTag('2100-02-29') === false && istTag('2400-02-29') === true)

// istTag: Format
for (const s of ['2026-1-09', '2026-10-9', '26-10-09', '2026/10/09', '2026-10-09 ', ' 2026-10-09', '2026-10-09T00:00:00Z', '09.10.2026', '', '20261009', '2026-10-091', '12026-10-09', 'abcd-ef-gh'])
  pruefe(`istTag: Format „${s}“ wird abgelehnt`, istTag(s) === false)

// istTag: Nicht-Zeichenketten (YAML liefert für unquotiertes Datum ein Date)
for (const [name, v] of [['Date', new Date('2026-10-09')], ['Zahl', 20261009], ['null', null], ['undefined', undefined], ['Objekt', {}], ['Liste', ['2026-10-09']], ['true', true]] as [string, unknown][])
  pruefe(`istTag: ${name} wird abgelehnt`, istTag(v) === false)

// pruefeHighlightsJeTag
const h = (datum: unknown, ...hl: unknown[]) => ({ datum, kategorie: 'feature', text: 'x', ...(hl.length && hl[0] === undefined ? {} : { highlight: hl.length ? hl[0] : true }) })
const meld = (roh: Record<string, unknown>[]) => pruefeHighlightsJeTag(roh)

pruefe('Highlights: leere Liste meldet nichts', meld([]).length === 0)
pruefe('Highlights: ein Highlight meldet nichts', meld([h('2026-10-09')]).length === 0)
pruefe('Highlights: genau 2 am Tag (Grenze) melden nichts', meld([h('2026-10-09'), h('2026-10-09')]).length === 0)
const drei = meld([h('2026-10-09'), h('2026-10-09'), h('2026-10-09')])
pruefe('Highlights: 3 am Tag (eins darüber) melden genau eine Zeile mit Tag und Zahl', drei.length === 1 && drei[0] === '2026-10-09: 3 Highlights, erlaubt sind 2', drei)
const vier = meld([1, 2, 3, 4].map(() => h('2026-10-09')))
pruefe('Highlights: 4 am Tag melden die Zahl 4', vier.length === 1 && vier[0] === '2026-10-09: 4 Highlights, erlaubt sind 2', vier)

// zwei Tage gemischt: Tag A zwei (ok), Tag B drei (zu viel), verschränkt
const gemischt = meld([h('2026-10-09'), h('2026-10-10'), h('2026-10-09'), h('2026-10-10'), h('2026-10-10')])
pruefe('Highlights: zwei Tage verschränkt, nur der Tag mit 3 wird gemeldet', gemischt.length === 1 && gemischt[0] === '2026-10-10: 3 Highlights, erlaubt sind 2', gemischt)
const beide = meld([h('2026-10-09'), h('2026-10-09'), h('2026-10-09'), h('2026-10-10'), h('2026-10-10'), h('2026-10-10'), h('2026-10-10')])
pruefe('Highlights: zwei Tage zu viel melden je eine Zeile in Reihenfolge des ersten Auftretens', beide.length === 2 && beide[0] === '2026-10-09: 3 Highlights, erlaubt sind 2' && beide[1] === '2026-10-10: 4 Highlights, erlaubt sind 2', beide)
pruefe('Highlights: je 2 an zwei Tagen (zusammen 4) melden nichts', meld([h('2026-10-09'), h('2026-10-10'), h('2026-10-09'), h('2026-10-10')]).length === 0)

// Einträge ohne datum zählen nicht
pruefe('Highlights: 3 Highlights ohne datum melden nichts', meld([{ kategorie: 'feature', text: 'a', highlight: true }, { kategorie: 'feature', text: 'b', highlight: true }, { kategorie: 'feature', text: 'c', highlight: true }]).length === 0)
pruefe('Highlights: 2 mit datum + 2 ohne datum melden nichts (ohne datum zählt nicht mit)', meld([h('2026-10-09'), h('2026-10-09'), { kategorie: 'feature', text: 'a', highlight: true }, { kategorie: 'feature', text: 'b', highlight: true }]).length === 0)

// highlight nur mit genau true
for (const [name, v] of [['false', false], ['String true', 'true'], ['Zahl 1', 1], ['undefined', undefined], ['null', null]] as [string, unknown][])
  pruefe(`Highlights: ${name} zählt nicht (3 Einträge am Tag melden nichts)`, meld([h('2026-10-09', v), h('2026-10-09', v), h('2026-10-09', v)]).length === 0)
pruefe('Highlights: 2 echte + 3 unechte am Tag melden nichts', meld([h('2026-10-09'), h('2026-10-09'), h('2026-10-09', false), h('2026-10-09', 'true'), h('2026-10-09', 1)]).length === 0)
pruefe('Highlights: 3 echte + 1 unechter am Tag melden 3', meld([h('2026-10-09'), h('2026-10-09', false), h('2026-10-09'), h('2026-10-09')])[0] === '2026-10-09: 3 Highlights, erlaubt sind 2')

// Robustheit: null-Einträge in der Liste
pruefe('Highlights: null-Eintrag in der Liste wird übersprungen', meld([null as unknown as Record<string, unknown>, h('2026-10-09'), h('2026-10-09')]).length === 0)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('Patch-Notes istTag und Highlights je Tag: ok')
