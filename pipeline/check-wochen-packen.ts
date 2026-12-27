/**
 * Zusicherungen zur Packform der Kachel-Datei (`shared/wochen-packen.ts`, `pipeline/lib/packform-pruefen.ts`): Auspacken gibt die Kachel-Datei Wert für Wert
 * zurück, auch bei Randfällen (Termin ohne Feld, das das Release trägt; fremde Kennung; Ketten mit Lücke, Rückschritt, gleichem Tag), und die Prüfung des Baus
 * wird rot, sobald die Packform etwas verändert. Erwartete Schlüssel und Werte stehen hier fest, nicht aus dem Modul geholt.
 * Aufruf: `npm run check:logic`
 */
import { isDeepStrictEqual } from 'node:util'
import type { Release, ReleaseEvent } from '../shared/types.ts'
import type { WochenDatei } from '../shared/wochen-datei.ts'
import { entpackeKachel, packeKachel } from '../shared/wochen-packen.ts'
import { pruefePackform } from './lib/packform-pruefen.ts'

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const release = (slug: string, extra: object = {}): Release =>
  ({ slug, titleId: 900001, name: `Name ${slug}`, platform: 'tv', releaseType: 'weekly', year: 2026, schedule: { firstEpisodeDate: '2026-10-05' }, ...extra }) as Release
const termin = (extra: object): ReleaseEvent =>
  ({ id: 'a@2026-10-05', releaseSlug: 'a', titleId: 900001, date: '2026-10-05', name: 'Name a', platform: 'tv', releaseType: 'weekly', ...extra }) as ReleaseEvent
const datei = (releases: Release[], events: ReleaseEvent[]): WochenDatei => ({ von: '2026-10-05', bis: '2026-10-11', titles: [], releases, events })
const roh = (x: unknown) => JSON.parse(JSON.stringify(x)) as WochenDatei
const hin = (d: WochenDatei) => entpackeKachel(roh(packeKachel(d)))

console.log('Packform der Kachel-Datei:')
const a = release('a', { sender: 'Super RTL' })
const b = release('b', { platform: 'netflix', releaseType: 'batch' })
const events = [
  termin({ sender: 'Super RTL' }),
  termin({ id: 'a@2026-10-06#7', date: '2026-10-06', episode: 7, sender: 'Super RTL' }),
  termin({ id: 'eigene-kennung', date: '2026-10-07', sender: 'Super RTL' }),
  termin({ id: 'a@2026-10-08', date: '2026-10-08', platform: 'netflix', sender: 'Super RTL' }),
  termin({ id: 'a@2026-10-09', date: '2026-10-09' }),
  termin({ id: 'fremd@2026-10-10', releaseSlug: 'fremd', date: '2026-10-10', titleId: 5 }),
  termin({ id: 'b@2026-10-11#2', releaseSlug: 'b', date: '2026-10-11', episode: 2, name: 'Name b', platform: 'netflix', releaseType: 'batch' }),
]
const d = datei([a, b], events)
const gepackt = roh(packeKachel(d))
const e = gepackt.events as unknown as Record<string, unknown>[]
pruefe('Termin: gleiche Felder entfallen, Stelle im Release steht statt der Kennung', !('name' in e[0]!) && !('titleId' in e[0]!) && !('platform' in e[0]!) && !('releaseType' in e[0]!) && !('sender' in e[0]!) && e[0]!.r === 0 && !('releaseSlug' in e[0]!), e[0])
pruefe('Termin: id <slug>@<date> entfällt', !('id' in e[0]!))
pruefe('Termin: id <slug>@<date>#<episode> wird zu #', e[1]!.id === '#', e[1])
pruefe('Termin: andere id bleibt wörtlich', e[2]!.id === 'eigene-kennung', e[2])
pruefe('Termin: abweichende Plattform bleibt', e[3]!.platform === 'netflix' && !('name' in e[3]!), e[3])
pruefe('Termin: fehlendes Feld, das das Release trägt, steht als null', e[4]!.sender === null, e[4])
pruefe('Termin: Release unbekannt, nichts entfällt außer der Standard-id', e[5]!.releaseSlug === 'fremd' && e[5]!.titleId === 5 && e[5]!.name === 'Name a' && !('r' in e[5]!), e[5])
pruefe('Termin: zweites Release trägt Stelle 1', e[6]!.r === 1 && !('platform' in e[6]!), e[6])
pruefe('Auspacken gibt alle Termine zurück', isDeepStrictEqual(hin(d).events, d.events), hin(d).events)
pruefe('Packform-Prüfung des Baus: in Ordnung', pruefePackform(d, roh(packeKachel(d))).length === 0, pruefePackform(d, roh(packeKachel(d))))

const reihe = (observed: Record<string, string>, zeiten?: Record<string, string>) => release('a', { schedule: { firstEpisodeDate: '2026-10-05', observed, ...(zeiten ? { zeiten } : {}) } })
const wochen = { 1: '2026-10-05', 2: '2026-10-12', 3: '2026-10-19', 4: '2026-10-26' }
const tage = (r: Release) => roh(packeKachel(datei([r], []))).releases[0]!
const reihen: Array<[string, Record<string, string>, Record<string, string>]> = [
  ['Wochentakt', wochen, { 1: '2026-10-05~777' }],
  ['gleicher Tag mehrerer Folgen', { 1: '2026-10-05', 2: '2026-10-05', 3: '2026-10-05' }, { 1: '2026-10-05~00' }],
  ['zwei Folgen je Tag mit Wochenende (Fernsehen)', { 1: '2026-10-08', 2: '2026-10-08', 3: '2026-10-09', 4: '2026-10-09', 5: '2026-10-12' }, { 1: '2026-10-08~0103' }],
  ['Lücke in den Folgen beginnt eine neue Kette', { 1: '2026-10-05', 2: '2026-10-12', 4: '2026-10-26', 5: '2026-11-02' }, { 1: '2026-10-05~7', 4: '2026-10-26~7' }],
  ['Rückschritt im Datum beginnt eine neue Kette', { 1: '2026-10-12', 2: '2026-10-05', 3: '2026-10-06' }, { 1: '2026-10-12', 2: '2026-10-05~1' }],
  ['Abstand 35 Tage passt in ein Zeichen, 36 nicht', { 1: '2026-10-05', 2: '2026-11-09', 3: '2026-12-15' }, { 1: '2026-10-05~z', 3: '2026-12-15' }],
  ['einzelne Folge bleibt', { 7: '2026-10-05' }, { 7: '2026-10-05' }],
  ['Folgen 8 bis 11 werden nach Zahl sortiert', { 8: '2026-10-05', 9: '2026-10-12', 10: '2026-10-19', 11: '2026-10-26' }, { 8: '2026-10-05~777' }],
  ['Wert mit Uhrzeit ist kein Datum', { 1: '2026-10-05T10:00', 2: '2026-10-12T10:00' }, { 1: '2026-10-05T10:00', 2: '2026-10-12T10:00' }],
  ['Schlüssel ohne Zahl lässt die Reihe unverändert', { x: '2026-10-05', 1: '2026-10-05', 2: '2026-10-12' }, { x: '2026-10-05', 1: '2026-10-05', 2: '2026-10-12' }],
]
for (const [name, werte, soll] of reihen) {
  const r = reihe(werte)
  const p = tage(r).schedule!.observed!
  pruefe(`Reihe: ${name}`, isDeepStrictEqual(p, soll) && isDeepStrictEqual(hin(datei([r], [])).releases[0], r), p)
  const erste = release('a', { ersteDeutsch: werte })
  pruefe(`Erste deutsche Ausstrahlung: ${name}`, isDeepStrictEqual(tage(erste).ersteDeutsch, soll) && isDeepStrictEqual(hin(datei([erste], [])).releases[0], erste), tage(erste).ersteDeutsch)
}

const siebenunddreissig = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [i + 1, `10:${String(i).padStart(2, '0')}`]))
const zeitReihen: Array<[string, Record<string, string>, Record<string, string>]> = [
  ['wechselnde Uhrzeiten, Lücke beginnt eine neue Kette', { 1: '16:05', 2: '16:05', 3: '16:15', 5: '16:15', 6: '16:15', 8: '16:05' }, { 1: '16:05,16:15~001', 5: '16:15~00', 8: '16:05' }],
  ['die 37. verschiedene Uhrzeit beginnt eine neue Kette', siebenunddreissig, { 1: `${Object.values(siebenunddreissig).slice(0, 36).join()}~0123456789abcdefghijklmnopqrstuvwxyz`, 37: '10:36' }],
  ['ein Wert anderer Form steht für sich', { 1: '16:05', 2: '16,05', 3: '16:05', 4: '16:05' }, { 1: '16:05', 2: '16,05', 3: '16:05~00' }],
  ['Schlüssel ohne Zahl lässt die Reihe unverändert', { x: '16:05', 1: '16:05', 2: '16:05' }, { x: '16:05', 1: '16:05', 2: '16:05' }],
]
for (const [name, werte, soll] of zeitReihen) {
  const r = release('a', { schedule: { firstEpisodeDate: '2026-10-05', zeiten: werte } })
  const p = tage(r).schedule!.zeiten!
  pruefe(`Zeiten: ${name}`, isDeepStrictEqual(p, soll) && isDeepStrictEqual(hin(datei([r], [])).releases[0], r), p)
}
const beide = release('a', { ersteDeutsch: wochen, schedule: { firstEpisodeDate: '2026-10-05', observed: wochen, zeiten: { 1: '16:05', 2: '16:05' } } })
const vorher = roh(datei([beide], []))
packeKachel(datei([beide], []))
pruefe('Packen lässt das übergebene Release unberührt', isDeepStrictEqual(roh(datei([beide], [])), vorher))
/* Ein Deploy zwischen Code und nächstem Bestandsbau liefert die alte Form noch aus. */
const alteForm = roh(datei([release('a', { schedule: { firstEpisodeDate: '2026-10-05', observed: { '1-4': '2026-10-05+7', '5-6': '2026-11-01', 9: '2026-11-08' }, zeiten: { '1-2': '16:05', 3: '16:15' } } })], []))
pruefe(
  'Form bis 27.12.2026 (Schlüssel a-b, Wert +7) wird noch gelesen',
  isDeepStrictEqual(entpackeKachel(alteForm).releases[0]!.schedule, { firstEpisodeDate: '2026-10-05', observed: { ...wochen, 5: '2026-11-01', 6: '2026-11-01', 9: '2026-11-08' }, zeiten: { 1: '16:05', 2: '16:05', 3: '16:15' } }),
)
pruefe('eine ungepackte Datei kommt unverändert heraus', isDeepStrictEqual(entpackeKachel(roh(d)), d))

const kaputt = roh(packeKachel(d))
const ersterTermin = kaputt.events[0] as unknown as Record<string, unknown>
ersterTermin.platform = 'netflix'
pruefe('Packform-Prüfung wird rot, wenn ein Termin nach dem Auspacken abweicht', pruefePackform(d, kaputt).some((f) => f.startsWith('Packform: Termin ')), pruefePackform(d, kaputt))
const kaputt2 = roh(packeKachel(datei([reihe(wochen)], [])))
kaputt2.releases[0]!.schedule!.observed = { 1: '2026-10-05~776' } as unknown as Record<number, string>
pruefe('Packform-Prüfung wird rot, wenn eine Reihe nach dem Auspacken abweicht', pruefePackform(datei([reihe(wochen)], []), kaputt2).some((f) => f.startsWith('Packform: Release a')))
const kaputt3 = roh(packeKachel(d))
kaputt3.events.pop()
pruefe('Packform-Prüfung wird rot bei fehlendem Termin', pruefePackform(d, kaputt3).length > 0)

/* N-601: Stellen, die die Mutationsprobe offenließ. Soll-Werte stehen als Literale da; gepackt wird hier ohne JSON-Umweg, damit auch Schlüssel mit Wert `undefined` auffallen. */
const direkt = (r: Release) => packeKachel(datei([r], [])).releases[0]!.schedule!.observed as unknown
const keinDatum = (von: string, bis: string) => direkt(reihe({ 1: von, 2: bis }))
pruefe('Reihe: ein Wert in anderer Schreibweise (zehn Zeichen, aber kein ISO-Datum) macht den Abstand unbekannt, erste Folge', isDeepStrictEqual(keinDatum('10/05/2026', '2026-10-12'), { 1: '10/05/2026', 2: '2026-10-12' }), keinDatum('10/05/2026', '2026-10-12'))
pruefe('Reihe: ein Wert in anderer Schreibweise macht den Abstand unbekannt, zweite Folge', isDeepStrictEqual(keinDatum('2026-10-05', '10/12/2026'), { 1: '2026-10-05', 2: '10/12/2026' }), keinDatum('2026-10-05', '10/12/2026'))
const ohneZeitplan = release('a', { schedule: undefined })
const gepacktOhne = packeKachel(datei([ohneZeitplan], []))
pruefe('Release ohne Zeitplan: Packen und Auspacken lassen es unverändert', gepacktOhne.releases[0]!.schedule === undefined && isDeepStrictEqual(hin(datei([ohneZeitplan], [])).releases[0], roh(ohneZeitplan)), gepacktOhne.releases[0])
const eigeneId = datei([a], [termin({ id: 'eigene-kennung-7', date: '2026-10-07', episode: 7, sender: 'Super RTL' })])
const eigeneIdPackt = roh(packeKachel(eigeneId)).events[0] as unknown as Record<string, unknown>
pruefe('Termin mit Folge und eigener id: die id bleibt wörtlich, Auspacken gibt den Termin zurück', eigeneIdPackt.id === 'eigene-kennung-7' && isDeepStrictEqual(hin(eigeneId).events, eigeneId.events), eigeneIdPackt)

console.log(verletzt ? `\n${verletzt} von ${faelle} Zusicherung(en) zur Packform verletzt.` : `\nWochen-Packform: ${faelle} Zusicherungen halten.`)
process.exit(verletzt ? 1 : 0)
