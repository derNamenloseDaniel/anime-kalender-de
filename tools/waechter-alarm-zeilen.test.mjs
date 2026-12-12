// ALARM-Zeilen der Worker-Wächter in laeufe-aufraeumen (12.12.2026): feste Antworten, Lesefehler als eigene ALARM-Zeile, Verdrahtung.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { WAECHTER_FRIST_MS, waechterAlarmZeilen } from './waechter-alarm-zeilen.mjs'

const URL_ = 'https://w.example.invalid/waechter-alarme'
const antwort = (koerper, status = 200) => async () => new Response(typeof koerper === 'string' ? koerper : JSON.stringify(koerper), { status })

// Kein offener Alarm: keine Zeile.
assert.deepEqual(await waechterAlarmZeilen(antwort({ jetzt: 'x', alarme: [] }), URL_), [])

// Zwei offene Alarme: je eine Zeile im festen Format, Reihenfolge der Antwort.
const zwei = await waechterAlarmZeilen(
  antwort({
    alarme: [
      { name: 'frische', seit: '2026-12-12T08:00:00.000Z', zuletzt: '2026-12-12T10:00:00.000Z', befund: 'Datenstand ist 400 min alt (Schwelle 360 min)' },
      { name: 'konto', seit: '2026-12-12T09:00:00.000Z', zuletzt: '2026-12-12T10:00:00.000Z', befund: 'GET /users/x antwortet mit 404' },
    ],
  }),
  URL_,
)
assert.deepEqual(zwei, [
  'ALARM Worker-Wächter frische: Datenstand ist 400 min alt (Schwelle 360 min) (seit 2026-12-12T08:00:00.000Z)',
  'ALARM Worker-Wächter konto: GET /users/x antwortet mit 404 (seit 2026-12-12T09:00:00.000Z)',
])

// Mehrzeiliger Befund bleibt eine Zeile (der Hook des Dirigenten liest zeilenweise).
const mehrzeilig = await waechterAlarmZeilen(antwort({ alarme: [{ name: 'a', seit: 's', befund: 'eins\nzwei\r\n  drei' }] }), URL_)
assert.equal(mehrzeilig.length, 1)
assert.equal(mehrzeilig[0], 'ALARM Worker-Wächter a: eins zwei drei (seit s)')

// Endpunkt nicht erreichbar: eigene ALARM-Zeile (stiller Ausfall verboten) — HTTP-Fehler, Netzfehler, Unsinn, Zeitüberschreitung.
const lesefehler = [
  ['HTTP 503', antwort('x', 503)],
  ['HTTP 404', antwort('x', 404)],
  ['kein JSON', antwort('<html>')],
  ['ohne Liste', antwort({ fehler: 'x' })],
  ['Liste kein Array', antwort({ alarme: 'x' })],
  [
    'Netzfehler',
    async () => {
      throw new TypeError('fetch failed')
    },
  ],
]
for (const [name, abruf] of lesefehler) {
  const zeilen = await waechterAlarmZeilen(abruf, URL_)
  assert.equal(zeilen.length, 1, name)
  assert.match(zeilen[0], /^ALARM Worker-Wächter nicht lesbar: https:\/\/w\.example\.invalid\/waechter-alarme \(/, name)
}
assert.match((await waechterAlarmZeilen(antwort('x', 503), URL_))[0], /HTTP 503/)
assert.match((await waechterAlarmZeilen(async () => { throw new TypeError('fetch failed') }, URL_))[0], /fetch failed/)

// Der Abruf bekommt eine Frist (ein hängender Worker hält den Überblick nicht auf).
let signal
await waechterAlarmZeilen(async (_u, opt) => { signal = opt?.signal; return new Response('{"alarme":[]}') }, URL_)
assert.ok(signal instanceof AbortSignal && WAECHTER_FRIST_MS <= 30_000)

// Verdrahtung: laeufe-aufraeumen ruft den Endpunkt `/waechter-alarme` des Workers, gibt die Zeilen aus und rechnet sie in die WACHE-Bilanz ein.
const quelle = readFileSync(new URL('./laeufe-aufraeumen.mjs', import.meta.url), 'utf8')
assert.match(quelle, /waechterAlarmZeilen\(waechterAbruf\(\), new URL\('\/waechter-alarme', WORKER\)\.href\)/)
assert.match(quelle, /for \(const zeile of waechterZeilen\) console\.log\(zeile\)/)
assert.match(quelle, /\.\.\.synchroZeilen, \.\.\.waechterZeilen\]/)

console.log('waechter-alarm-zeilen.test: grün')
