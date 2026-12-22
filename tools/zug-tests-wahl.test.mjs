/** Test zu `zug-tests-wahl.mjs`: Prüfungen der Kette, Auswahl an beiden Seiten, Planung nach der Frist. */
import assert from 'node:assert/strict'
import { betroffene, planen, pruefungen } from './zug-tests-wahl.mjs'

let anzahl = 0
function gleich(name, ist, soll) {
  anzahl++
  assert.deepEqual(ist, soll, `${name}: ${JSON.stringify(ist)}`)
}

const STAND = new Map([
  ['tools/check-logic-liste.txt', '# Kopf\npipeline/check-p.ts\npipeline/check-nacht.ts\npipeline/check-weg.ts\n'],
  ['tools/pruefung-ort.json', JSON.stringify({ logik: { 'pipeline/check-nacht.ts': { ort: 'nachts' } }, tests: { 'tools/nacht.test.mjs': { ort: 'nachts' } } })],
  ['tools/pruef-dauern.json', JSON.stringify({ logik: { 'pipeline/check-p.ts': 5 }, tests: { 'x.test.mjs': 7, '../.claude/hooks/a-test.mjs': 9 } })],
  ['package.json', JSON.stringify({ scripts: { 'check:worker-schritte': 'tsc -p w && tsx tools/worker-a.test.ts &&tsx tools/worker-b.test.ts && node tools/y.test.mjs' } })],
  ...['pipeline/check-p.ts', 'pipeline/check-nacht.ts', 'pipeline/check-einzeln.ts', 'tools/x.test.mjs', 'tools/nacht.test.mjs', 'tools/unter/z.test.mjs', '.claude/hooks/a-test.mjs', 'tools/worker-a.test.ts', 'tools/worker-b.test.ts'].map((p) => [p, '']),
])
gleich('Prüfungen: Liste, Tests, Hooks, Worker; ohne Nacht, Gelöschtes und Ungelistetes', pruefungen(STAND).map((p) => [p.pfad, p.tsx, p.dauer]).sort(), [
  ['.claude/hooks/a-test.mjs', false, 9],
  ['pipeline/check-p.ts', true, 5],
  ['tools/worker-a.test.ts', true, 0.8],
  ['tools/worker-b.test.ts', true, 0.8],
  ['tools/x.test.mjs', false, 7],
])
gleich('Prüfungen: ohne Listen keine', pruefungen(new Map()), [])
const P = (pfad, dauer = 1) => ({ pfad, tsx: true, dauer })
const GRAPH = new Map([['pr.ts', ['nah', 'fern1', 'nurpr']], ['zug.ts', ['nah', 'fern1', 'nurzug']], ['fern1', ['fern', 'fern-kurz']]])
gleich('betroffen ist nur, was an beiden Seiten hängt; nahe zuerst, dann kurze', betroffene([P('fern', 3), P('nurpr'), P('fern-kurz'), P('nurzug'), P('nah', 9)], GRAPH, ['pr.ts'], ['zug.ts']).map((p) => [p.pfad, p.abstand]), [['nah', 2], ['fern-kurz', 4], ['fern', 4]])
const SCHIEF = new Map([['pr.ts', ['schief', 'm1']], ['m1', ['gerade']], ['zug.ts', ['w1', 'gerade']], ['w1', ['w2']], ['w2', ['w3']], ['w3', ['schief']]])
gleich('der Abstand zählt beide Seiten: 2 + 1 vor 1 + 4', betroffene([P('schief'), P('gerade')], SCHIEF, ['pr.ts'], ['zug.ts']).map((p) => [p.pfad, p.abstand]), [['gerade', 3], ['schief', 5]])
const namen = ({ plan, rest }) => [plan.map((p) => p.pfad), rest.map((p) => p.pfad)]
gleich('planen: 100 s mal 2 Plätze, 85 % davon; zu lange fällt heraus, kürzere rücken nach', namen(planen([P('a', 85), P('b', 86), P('c', 84), P('d', 2), P('e', 1)], 100, 2)), [['a', 'c', 'e'], ['b', 'd']])
gleich('planen: länger als die Frist eines Platzes passt nie, auch wenn die Summe reicht', namen(planen([P('a', 86)], 100, 2)), [[], ['a']])
gleich('planen: genau voll passt', namen(planen([P('a', 85), P('b', 85)], 100, 2)), [['a', 'b'], []])

console.log(`zug-tests-wahl.test: ${anzahl} Fälle grün`)
