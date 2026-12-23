/**
 * `useHeute` (App): ein offener Tab zeichnet kurz nach Mitternacht Berlin neu (`web/src/lib/use-heute.ts`), mit einem Timer auf genau diesen
 * Zeitpunkt; verborgen läuft keiner, die Rückkehr zieht den Tag nach. Gerendert im Mini-DOM. Aufruf: `npm run check:logic`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'

const { useHeute } = await import('../web/src/lib/use-heute.ts')

/** Woraus `App` ihr `today` nimmt: der Name der aufgerufenen Funktion, gelesen am Syntaxbaum (Kommentare und Texte zählen nicht). */
function quelleDesTags(quelltext: string): string | undefined {
  const baum = ts.createSourceFile('App.tsx', quelltext, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const app = baum.statements.find((s): s is ts.FunctionDeclaration => ts.isFunctionDeclaration(s) && s.name?.text === 'App')
  const today = app?.body?.statements
    .flatMap((s) => (ts.isVariableStatement(s) ? [...s.declarationList.declarations] : []))
    .find((d) => d.name.getText(baum) === 'today')?.initializer
  return today && ts.isCallExpression(today) ? today.expression.getText(baum) : undefined
}

assert.equal(quelleDesTags("export default function App() {\n  // const today = useHeute()\n  const today = todayIso()\n}"), 'todayIso', 'Gegenfall: der alte Stand wird erkannt')
assert.equal(quelleDesTags(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')), 'useHeute', 'App nimmt den Tag, der um Mitternacht neu zeichnet')

let uhrZurueck = festeUhr('2026-12-31T22:00:00Z') // 31.12. 23:00 Berlin
const stelleUhr = (iso: string) => {
  uhrZurueck()
  uhrZurueck = festeUhr(iso)
}

const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
const dok = (globalThis as unknown as { document: MiniKnoten & { hidden?: boolean } }).document
const sicht = async (verborgen: boolean) => {
  dok.hidden = verborgen
  await act(async () => {
    for (const hr of dok.hoerer.get('visibilitychange') ?? []) hr.f({ type: 'visibilitychange' })
  })
}
let zeichnungen = 0
function Anzeige() {
  zeichnungen++
  return h('p', null, useHeute())
}
const wurzel = createRoot(dom.wurzel as unknown as Element)
await act(async () => wurzel.render(h(Anzeige)))
assert.equal(dom.wurzel.textContent, '2026-12-31')
assert.equal(uhr.offen(), 1, 'ein Timer auf Mitternacht')

stelleUhr('2026-12-31T22:59:00Z')
await uhr.schiebe(59 * 60_000, async (f) => act(async () => f()))
assert.equal(dom.wurzel.textContent, '2026-12-31', '23:59: noch der alte Tag')
stelleUhr('2026-12-31T23:00:01Z')
await uhr.schiebe(60_000 + 1000, async (f) => act(async () => f()))
assert.equal(dom.wurzel.textContent, '2027-01-01', 'nach Mitternacht Berlin: neuer Tag, auch über den Jahreswechsel')
assert.equal(uhr.offen(), 1, 'nächster Tageswechsel geplant')

/* Rückkehr in den Tab am selben Tag zeichnet nicht neu; ein Tag später schon. */
await sicht(true)
assert.equal(uhr.offen(), 0, 'verborgen: kein Timer')
const vorher = zeichnungen
await sicht(false)
assert.ok(zeichnungen - vorher <= 1, `gleicher Tag: höchstens ein Durchlauf ohne Änderung (${zeichnungen - vorher})`)
await sicht(true)
stelleUhr('2027-01-02T08:00:00Z')
await sicht(false)
assert.equal(dom.wurzel.textContent, '2027-01-02', 'Rückkehr zieht den Tag nach')

/* Zeichnet die App aus anderem Grund neu, gilt sofort der heutige Tag, nicht der beim letzten Timer gemerkte. */
stelleUhr('2027-01-03T08:00:00Z')
await act(async () => wurzel.render(h(Anzeige)))
assert.equal(dom.wurzel.textContent, '2027-01-03', 'jedes Zeichnen liest den heutigen Tag')

await act(async () => wurzel.unmount())
assert.equal(uhr.offen(), 0, 'Verlassen räumt auf')
uhrZurueck()
console.log('check-tageswechsel: ok')
