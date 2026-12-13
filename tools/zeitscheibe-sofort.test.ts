/** Test der Testhilfe `zeitscheibeSofort` (tools/mini-dom.ts): `scheduler.yield` gibt per Microtask ab, die Rücknahme stellt den alten Stand wieder her. */
import assert from 'node:assert/strict'
import { zeitscheibeSofort } from './mini-dom.ts'

type Scheduler = { yield?: () => Promise<void> }
const g = globalThis as { scheduler?: Scheduler }

const vorher = g.scheduler
const alt = { yield: () => new Promise<void>(() => {}) }
g.scheduler = alt
const zurueck = zeitscheibeSofort()
assert.notEqual(g.scheduler, alt, 'die Hilfe ersetzt den Scheduler')
let timeoutFeuerte = false
setTimeout(() => (timeoutFeuerte = true), 0)
await g.scheduler!.yield!()
assert.equal(timeoutFeuerte, false, 'yield kehrt per Microtask zurück, vor jedem setTimeout')
zurueck()
assert.equal(g.scheduler, alt, 'die Rücknahme stellt den alten Scheduler wieder her')

g.scheduler = undefined
zeitscheibeSofort()()
assert.equal(g.scheduler, undefined, 'ohne alten Scheduler bleibt auch danach keiner')
g.scheduler = vorher
await new Promise((fertig) => setTimeout(fertig, 5))
console.log('zeitscheibe-sofort: ok (Microtask-Yield, Rücknahme)')
