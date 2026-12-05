// Prüft `glatt()`: DTSTAMP-Zeile verschiedener Baue wird gleich, DTSTART/DTEND bleiben verschieden, ISO-Zeitstempel wie bisher.
import assert from 'node:assert/strict'
import { glatt } from './bau-vergleich-glatt.mjs'

const termin = (stamp, start, ende = '20261201T110000Z') =>
  ['BEGIN:VEVENT', `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${ende}`, 'END:VEVENT', ''].join('\r\n')

// DTSTAMP: zwei Baue, zwei Zeiten -> gleich
assert.equal(glatt(termin('20261205T013000Z', '20261201T100000Z')), glatt(termin('20261206T235959Z', '20261201T100000Z')))
assert.equal(glatt(termin('20261205T013000Z', '20261201T100000Z')).includes('DTSTAMP:<zeit>'), true)
assert.equal(glatt('A\r\nDTSTAMP:20260101T000000Z\r\nB\r\nDTSTAMP:20270101T000000Z\r\n').match(/<zeit>/g).length, 2)

// DTSTART / DTEND verschieden -> bleibt verschieden
assert.notEqual(glatt(termin('20261205T013000Z', '20261201T100000Z')), glatt(termin('20261205T013000Z', '20261201T103000Z')))
assert.notEqual(
  glatt(termin('20261205T013000Z', '20261201T100000Z', '20261201T110000Z')),
  glatt(termin('20261205T013000Z', '20261201T100000Z', '20261201T120000Z')),
)
// DTSTAMP-Muster mitten in anderer Zeile (z. B. Beschreibung) bleibt unberührt
assert.equal(glatt('DESCRIPTION:DTSTAMP:20261205T013000Z'), 'DESCRIPTION:DTSTAMP:20261205T013000Z')

// ISO und Dauer wie bisher
assert.equal(glatt('"at": "2026-12-05T01:30:00.123Z"'), '"at": "<zeit>"')
assert.equal(glatt('"at": "2026-12-05T01:30:00Z"'), '"at": "<zeit>"')
assert.equal(glatt('fertig in 12.5 s und 300ms'), 'fertig in <dauer> und <dauer>')
console.log('bau-vergleich-glatt ok')
