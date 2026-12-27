/**
 * Zusicherung zu `web/src/lib/tv-termin.ts`, der Rechnung hinter der TV-Karte: Abstand zum Beginn, große Zeile, „begonnen ohne bekanntes
 * Ende“, dazu die Hinweise am Livestream-Knopf (`liveText`) in den seltenen Fällen. Feste Werte, keine Uhr. Aufruf: `npm run check:logic`.
 */
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { liveText, tvBeleg } from '../web/src/components/detail/tv-karte.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import '../web/src/lib/i18n-spaet.ts'
import { begonnenOhneEnde, restBis, terminGross } from '../web/src/lib/tv-termin.ts'

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

const TAG = '2027-01-08'
const rest = (time: string | undefined, jetzt: string, mehr: object = {}) => restBis({ date: TAG, time, ...mehr }, TAG, jetzt)

console.log('\nAbstand zum Beginn:')
gleich('59 Minuten', rest('20:15', '19:16'), 'in 59 Min.')
gleich('genau eine Stunde, ohne „0 Min.“', rest('20:15', '19:15'), 'in 1 Std.')
gleich('61 Minuten', rest('20:15', '19:14'), 'in 1 Std. 1 Min.')
gleich('zum Beginn nichts mehr', rest('20:15', '20:15'), '')
gleich('ohne Uhrzeit nichts', rest(undefined, '10:00'), '')
gleich('geschätzte Uhrzeit: keine Minuten', rest('20:15', '19:15', { timeEstimated: true }), '')
gleich('… der Tag bleibt belegt', restBis({ date: TAG, time: '20:15', timeEstimated: true }, '2027-01-05', '10:00'), 'in 3 Tagen')
gleich('über die Umstellung auf Sommerzeit ein Tag', restBis({ date: '2027-03-29' }, '2027-03-28', '10:00'), 'morgen')
gleich('gestern: nichts', restBis({ date: TAG, time: '20:15' }, '2027-01-09', '10:00'), '')

console.log('\nGroße Zeile:')
gleich('anderer Tag', terminGross({ date: TAG, zeit: '20:15' }, '2026-12-27'), 'Fr 08.01. · 20:15 Uhr')
gleich('geschätzt', terminGross({ date: TAG, zeit: '≈ 20:15' }, '2026-12-27'), 'Fr 08.01. · ≈ 20:15 Uhr')
gleich('ohne Uhrzeit', terminGross({ date: TAG, zeit: '' }, '2026-12-27'), 'Fr 08.01.')
gleich('heute ohne Uhrzeit', terminGross({ date: TAG, zeit: '' }, TAG), 'Heute')

console.log('\nBegonnen, Ende unbekannt:')
{
  const termin = (time: string | undefined, mehr: object = {}) => ({ date: TAG, time, ...mehr }) as ReleaseEvent
  const drei = [termin('08:00'), termin('12:00'), termin('20:15')]
  const um = (jetzt: string, termine = drei, sendungen: { start: string; ende: string }[] = []) => begonnenOhneEnde(termine, sendungen, TAG, jetzt)?.time
  gleich('vor dem ersten: keiner', um('07:59'), undefined)
  gleich('auf die Minute: der erste', um('08:00'), '08:00')
  gleich('der letzte begonnene zählt', um('13:00'), '12:00')
  gleich('steht das Ende im Programm, ist er vorbei', um('13:00', drei, [{ start: `${TAG}T12:00`, ende: `${TAG}T12:30` }]), undefined)
  gleich('ein anderer Eintrag im Programm sagt nichts über ihn', um('13:00', drei, [{ start: `${TAG}T08:00`, ende: `${TAG}T08:30` }]), '12:00')
  gleich('geschätzter Beginn: keiner', um('13:00', [termin('12:00', { timeEstimated: true })]), undefined)
  gleich('ausgebliebener Termin: der davor', um('13:00', [termin('08:00'), termin('12:00', { verpasst: {} })]), '08:00')
  gleich('ohne Uhrzeit: keiner', um('13:00', [termin(undefined)]), undefined)
  gleich('gestern: keiner', begonnenOhneEnde(drei, [], '2027-01-09', '21:00'), undefined)
}

console.log('\nLivestream-Knopf in den seltenen Fällen:')
{
  const r = { sender: 'ProSieben MAXX', releaseType: 'movie', sources: [], quellen: [] } as unknown as Release
  const t = translate as never
  const termin = (zeit: string) => ({ date: TAG, zeit, was: '', rest: '' })
  gleich('ohne Uhrzeit nur der Tag', liveText(r, 'vorher', termin(''), '2026-12-27', 'Joyn', t), { text: 'Livestream', hinweis: 'Öffnet ProSieben MAXX auf Joyn. Der Film läuft dort erst am 08.01.' })
  gleich('geschätzt: „etwa“', liveText(r, 'vorher', termin('≈ 20:15'), '2026-12-27', 'Joyn', t), { text: 'Livestream ab ≈ 20:15', hinweis: 'Öffnet ProSieben MAXX auf Joyn. Der Film läuft dort erst am 08.01. um etwa 20:15.' })
  gleich('ohne bekannten Termin nur das Ziel', liveText(r, 'vorher', undefined, '2026-12-27', 'Joyn', t), { text: 'Livestream', hinweis: 'Öffnet ProSieben MAXX auf Joyn.' })
  gleich('ohne Quelle kein Beleg', tvBeleg(r, undefined), undefined)
  gleich('die Programmseite geht vor', tvBeleg({ ...r, sources: ['https://www.example.org/x'] } as Release, { text: '', premiere: false, programm: 'https://tv.de/sendung/1/' }), { url: 'https://tv.de/sendung/1/', name: 'tv.de' })
}

console.log(`\nTV-Termin: ${verletzt ? `${verletzt} verletzt` : 'alle Prüfungen bestanden'}`)
if (verletzt) process.exit(1)
