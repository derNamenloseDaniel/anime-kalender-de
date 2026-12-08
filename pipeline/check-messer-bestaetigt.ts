/**
 * **„bestätigt hh:mm“ unter der Fälligkeit** (`web/src/components/detail/messer-bestaetigt.tsx`, 08.12.2026): gerendert über den echten
 * Aufrufer (`AntwortKasten` → `KastenKopfblock`) mit Mini-DOM und fetch-Attrappe. Fall: Space Mercenary Folge 7, 15.11.2026 15:00 Berlin
 * (= 14:00Z), Uhr 15:05; deutsche Fassung kam 15:19 (Anlass von `check-cr-faellig.ts`).
 * Belegt: Hauptzeile unverändert und ohne Nachweis-Wort; Nachweis nur bei Sichtung genau dieses Termins (Folge, Datum, Slot);
 * Ausfall, leere Antwort, kaputtes JSON: still nichts; keine Abfrage ohne fällige Folge oder ohne Worker-Adresse; 60 s eine Abfrage.
 * Aufruf: `npx tsx pipeline/check-messer-bestaetigt.ts` (in `check:logic`).
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Release, Title } from '../shared/types.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { bestaetigtAm, messSchluessel, sichtungenAusStand, sichtungsZeit } from '../shared/ausbleiben-sichtung.ts'
import { expandEvents } from '../shared/logic.ts'
festeUhr('2026-11-15T14:05:00Z')
ignoriereCss()
const { AntwortKasten } = await import('../web/src/components/detail/antwort-kasten.tsx')
const { translate } = await import('../web/src/lib/i18n.tsx')
const { holeSichtungen, sichtungsWorker, sichtungenVergessen } = await import('../web/src/lib/messer-sichtung.ts')
const { MesserBestaetigt } = await import('../web/src/components/detail/messer-bestaetigt.tsx')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const SLOT = Date.UTC(2026, 10, 15, 14, 0) // 15:00 Berlin
const UM_15_19 = Date.UTC(2026, 10, 15, 14, 19)
const SCHLUESSEL = 'GT00384006:7:2026-11-15'
const HEUTE = '2026-11-15'

function release(observed: Record<number, string>): Release {
  return {
    slug: 'cr-GT00384006',
    titleId: 186541,
    name: 'Reborn as a Space Mercenary Staffel 1',
    platform: 'crunchyroll',
    platformUrl: 'https://www.crunchyroll.com/de/series/GT00384006/x',
    releaseType: 'weekly',
    year: 2026,
    schedule: { firstEpisodeDate: '2026-10-04', time: '15:00', episodeCount: 13, episodeCountAssumed: false, estimated: false, observed },
  } as unknown as Release
}
const folgeEvent = (n: number) => expandEvents(release(BIS_6)).find((e) => e.episode === n)!
const BIS_6 = { 1: '2026-10-04', 2: '2026-10-11', 3: '2026-10-18', 4: '2026-10-25', 5: '2026-11-01', 6: '2026-11-08' }
const titel = (bis: number): Title => ({
  id: 186541,
  format: 'TV',
  episodes: 13,
  titleEn: 'Reborn as a Space Mercenary',
  streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/GT00384006/x', dub: true, dubRanges: [{ from: 1, to: bis, dub: true }] }] }) as unknown as Title

/** Was die fetch-Attrappe liefert: ein Rumpf (JSON), ein Status, oder sie wirft. */
let antwortDerRoute: { rumpf?: string; status?: number; wirft?: boolean; warte?: Promise<void> } = {}
const abrufe: string[] = []
let letzteInit: RequestInit | undefined
const fristen: number[] = []
const echteFrist = AbortSignal.timeout.bind(AbortSignal)
AbortSignal.timeout = (ms: number) => (fristen.push(ms), echteFrist(ms))
globalThis.fetch = (async (eingabe: RequestInfo | URL, init?: RequestInit) => {
  const url = String(eingabe)
  if (!url.includes('/ausbleiben/')) return new Response('{}') // Folgen-Daten des Panels, hier ohne Belang
  abrufe.push(url)
  letzteInit = init
  if (antwortDerRoute.warte) await antwortDerRoute.warte
  if (antwortDerRoute.wirft) throw new TypeError('Failed to fetch')
  return new Response(antwortDerRoute.rumpf ?? '{}', { status: antwortDerRoute.status ?? 200 })
}) as typeof fetch
const sichtung = (k: string, slot: number, gesehen: number) => JSON.stringify({ sichtungen: { [k]: { slot, gesehen } } })

async function kasten(bisBeobachtet: Record<number, string>, bis: number): Promise<{ haupt: string; nachweis: string[]; text: string }> {
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({ src: '', srcset: '', sizes: '', decode: () => Promise.resolve() }))
  const r = release(bisBeobachtet)
  const t = titel(bis)
  const antwort = berechneAntwort({ title: t, releases: [r], today: HEUTE, jetzt: new Date('2026-11-15T14:05:00Z') })!
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(AntwortKasten, { antwort, title: t, t: translate as never, today: HEUTE, releases: [r] })))
  for (let i = 0; i < 3; i++) await act(async () => { await new Promise((f) => setTimeout(f, 0)) })
  const text = (k: MiniKnoten): string => (k.textContent ?? '').replace(/\s+/g, ' ').trim()
  const haupt = dom.wurzel.finde((k) => k.tagName === 'P' && /\bfont-bold\b/.test(k.getAttribute('class') ?? '')).map(text)[0] ?? ''
  const nachweis = dom.wurzel.finde((k) => k.getAttribute?.('data-messer-bestaetigt') !== null && k.getAttribute?.('data-messer-bestaetigt') !== undefined).map(text)
  const ergebnis = { haupt, nachweis, text: text(dom.wurzel) }
  await act(async () => wurzel.unmount())
  dom.entferne()
  return ergebnis
}
async function fall(antwort: typeof antwortDerRoute, beobachtet: Record<number, string> = BIS_6, bis = 6) {
  sichtungenVergessen()
  abrufe.length = 0
  antwortDerRoute = antwort
  return kasten(beobachtet, bis)
}

console.log('Regeln (rein):')
const f7 = { releaseSlug: 'cr-GT00384006', episode: 7, date: HEUTE, time: '15:00' }
pruefe('bestaetigtAm: genau dieser Termin', bestaetigtAm(f7, { [SCHLUESSEL]: { slot: SLOT, gesehen: UM_15_19 } }) === UM_15_19)
pruefe('bestaetigtAm: anderer Slot (verschoben) zählt nicht', bestaetigtAm(f7, { [SCHLUESSEL]: { slot: SLOT + 36e5, gesehen: UM_15_19 } }) === null)
pruefe('bestaetigtAm: ohne Uhrzeit nichts', bestaetigtAm({ ...f7, time: undefined }, { [SCHLUESSEL]: { slot: SLOT, gesehen: UM_15_19 } }) === null)
pruefe('bestaetigtAm: ohne Uhrzeit nichts, auch bei Slot 00:00 Berlin', bestaetigtAm({ ...f7, time: undefined }, { [SCHLUESSEL]: { slot: Date.UTC(2026, 10, 14, 23, 0), gesehen: UM_15_19 } }) === null)
pruefe('bestaetigtAm: Folge 8 am selben Tag findet die Sichtung von Folge 7 nicht', bestaetigtAm({ ...f7, episode: 8 }, { [SCHLUESSEL]: { slot: SLOT, gesehen: UM_15_19 } }) === null)
pruefe('bestaetigtAm: Folge 8 findet ihre eigene', bestaetigtAm({ ...f7, episode: 8 }, { 'GT00384006:8:2026-11-15': { slot: SLOT, gesehen: UM_15_19 } }) === UM_15_19)
pruefe('bestaetigtAm: kein Crunchyroll-Schlüssel nichts', bestaetigtAm({ ...f7, releaseSlug: 'netflix-x' }, { 'netflix-x:7:2026-11-15': { slot: SLOT, gesehen: UM_15_19 } }) === null)
pruefe('bestaetigtAm: ohne Sichtungen nichts', bestaetigtAm(f7, null) === null)
pruefe('sichtungsZeit: Berliner Uhrzeit (Winter, +1 h)', sichtungsZeit(UM_15_19) === '15:19', sichtungsZeit(UM_15_19))
pruefe('sichtungsZeit: Sommerzeit (+2 h)', sichtungsZeit(Date.UTC(2026, 6, 1, 13, 5)) === '15:05', sichtungsZeit(Date.UTC(2026, 6, 1, 13, 5)))
pruefe('sichtungsZeit: über Mitternacht', sichtungsZeit(Date.UTC(2026, 10, 15, 23, 30)) === '00:30', sichtungsZeit(Date.UTC(2026, 10, 15, 23, 30)))

const auszug = sichtungenAusStand({ a: { slotMs: SLOT, gesehenAm: UM_15_19, staffel: 'GS', lesungen: 2 }, b: null, c: { slotMs: SLOT, letzteLesung: UM_15_19 }, d: 5 })
pruefe('sichtungenAusStand: nur Gesehenes, nur slot und gesehen', JSON.stringify(auszug) === JSON.stringify({ a: { slot: SLOT, gesehen: UM_15_19 } }), auszug)
pruefe('sichtungenAusStand: kein Objekt → leer', JSON.stringify(sichtungenAusStand(null)) === '{}' && JSON.stringify(sichtungenAusStand('x')) === '{}')
pruefe('messSchluessel: Serie, Folge, Datum', messSchluessel(f7) === SCHLUESSEL, messSchluessel(f7))
pruefe('messSchluessel: ohne Folge keiner', messSchluessel({ ...f7, episode: null }) === null)
pruefe('messSchluessel: ohne Crunchyroll-Serie keiner', messSchluessel({ ...f7, releaseSlug: 'aoashi-staffel-2' }) === null)
pruefe('sichtungsZeit: einstellige Stunde und Minute aufgefüllt', sichtungsZeit(Date.UTC(2026, 10, 15, 6, 5)) === '07:05', sichtungsZeit(Date.UTC(2026, 10, 15, 6, 5)))

console.log('\nAbruf:')
pruefe('ohne Vite ist die Worker-Adresse leer (nie fragen)', sichtungsWorker.adresse === '', sichtungsWorker.adresse)
abrufe.length = 0
pruefe('ohne Adresse: genau null, kein Abruf', (await holeSichtungen(0)) === null && abrufe.length === 0)
sichtungsWorker.adresse = 'https://w.example.invalid'
sichtungenVergessen()
antwortDerRoute = { wirft: true }
pruefe('Netzfehler: genau null', (await holeSichtungen(0)) === null)
pruefe('Abruf mit Zeitlimit 5 s am Signal', fristen.at(-1) === 5000 && letzteInit?.signal instanceof AbortSignal, [fristen, typeof letzteInit?.signal])
sichtungenVergessen()
abrufe.length = 0
antwortDerRoute = { rumpf: '{"sichtungen":{}}' }
await holeSichtungen(1_000_000)
await holeSichtungen(1_059_999)
pruefe('59,999 s später: kein zweiter Abruf', abrufe.length === 1, abrufe.length)
await holeSichtungen(1_060_000)
pruefe('genau 60 s später: neuer Abruf', abrufe.length === 2, abrufe.length)

console.log('\nWechsel der Folge:')
{
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const nachweis = () => dom.wurzel.finde((k) => k.getAttribute?.('data-messer-bestaetigt') != null).map((k) => k.textContent)
  const T = translate as never
  const f8 = { ...folgeEvent(7), episode: 8 }
  const ruhe = async () => { for (let i = 0; i < 3; i++) await act(async () => { await new Promise((f) => setTimeout(f, 0)) }) }
  sichtungenVergessen()
  antwortDerRoute = { rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19) }
  await act(async () => wurzel.render(h(MesserBestaetigt, { e: folgeEvent(7), T })))
  await ruhe()
  pruefe('Folge 7: bestätigt', JSON.stringify(nachweis()) === '["bestätigt 15:19"]', nachweis())
  let frei!: () => void
  sichtungenVergessen()
  antwortDerRoute = { rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19), warte: new Promise<void>((f) => (frei = f)) }
  await act(async () => wurzel.render(h(MesserBestaetigt, { e: f8, T })))
  pruefe('Wechsel auf Folge 8, Antwort steht aus: alter Nachweis sofort weg', nachweis().length === 0, nachweis())
  frei()
  await ruhe()
  pruefe('Folge 8 ohne eigene Sichtung: nichts', nachweis().length === 0, nachweis())
  sichtungenVergessen()
  antwortDerRoute = { rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19), warte: new Promise<void>((f) => (frei = f)) }
  await act(async () => wurzel.render(h(MesserBestaetigt, { e: folgeEvent(7), T })))
  sichtungenVergessen() // Folge 8 bekommt ihre eigene, sofortige Antwort; die von Folge 7 kommt danach
  antwortDerRoute = { rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19) }
  await act(async () => wurzel.render(h(MesserBestaetigt, { e: f8, T })))
  await ruhe()
  frei()
  await ruhe()
  pruefe('späte Antwort für Folge 7 landet nicht bei Folge 8', nachweis().length === 0, nachweis())
  await act(async () => wurzel.unmount())
  dom.entferne()
}

console.log('\nPanel:')
sichtungsWorker.adresse = 'https://w.example.invalid'
const HAUPT = 'Folge 7 seit 15:00 Uhr'

let k = await fall({ rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19) })
pruefe('Sichtung: Hauptzeile unverändert', k.haupt.startsWith(HAUPT) && !/bestätigt|gesehen|geprüft/i.test(k.haupt), k.haupt)
pruefe('Sichtung: klein darunter „bestätigt 15:19“', JSON.stringify(k.nachweis) === '["bestätigt 15:19"]', k.nachweis)
pruefe('Sichtung: genau eine Abfrage an die Route', JSON.stringify(abrufe) === '["https://w.example.invalid/ausbleiben/sichtungen"]', abrufe)

k = await fall({ rumpf: '{"sichtungen":{}}' })
pruefe('keine Sichtung: kein Nachweis, Hauptzeile gleich', k.nachweis.length === 0 && k.haupt.startsWith(HAUPT), k)
k = await fall({ rumpf: sichtung('GT00384006:6:2026-11-08', Date.UTC(2026, 10, 8, 14, 0), UM_15_19) })
pruefe('Sichtung einer anderen Folge: kein Nachweis', k.nachweis.length === 0, k.nachweis)
k = await fall({ rumpf: sichtung(SCHLUESSEL, SLOT - 30 * 6e4, UM_15_19) })
pruefe('Sichtung desselben Schlüssels mit anderem Slot: kein Nachweis', k.nachweis.length === 0, k.nachweis)

for (const [name, a] of [['Route wirft', { wirft: true }], ['Route 503', { status: 503, rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19) }], ['kaputtes JSON', { rumpf: 'kein json' }], ['Liste statt Objekt', { rumpf: '{"sichtungen":[1]}' }], ['Text statt Objekt', { rumpf: '{"sichtungen":"GT00384006:7:2026-11-15"}' }], ['Eintrag ohne Zahlen', { rumpf: '{"sichtungen":{"GT00384006:7:2026-11-15":"x"}}' }], ['null', { rumpf: 'null' }]] as const) {
  k = await fall(a)
  pruefe(`Ausfall (${name}): still kein Nachweis, Panel steht`, k.nachweis.length === 0 && k.haupt.startsWith(HAUPT) && abrufe.length === 1, [k.nachweis, k.haupt, abrufe])
}

k = await fall({ rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19) }, { ...BIS_6, 7: HEUTE }, 7)
pruefe('Folge schon beobachtet (nicht fällig): keine Abfrage, kein Nachweis', abrufe.length === 0 && k.nachweis.length === 0, [abrufe, k.nachweis, k.haupt])

sichtungsWorker.adresse = ''
k = await fall({ rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19) })
pruefe('ohne Worker-Adresse: keine Abfrage', abrufe.length === 0 && k.nachweis.length === 0, abrufe)
sichtungsWorker.adresse = 'https://w.example.invalid'

sichtungenVergessen()
abrufe.length = 0
antwortDerRoute = { rumpf: sichtung(SCHLUESSEL, SLOT, UM_15_19) }
await kasten(BIS_6, 6)
await kasten(BIS_6, 6)
pruefe('zwei Panels in derselben Minute: eine Abfrage', abrufe.length === 1, abrufe)

if (verletzt) {
  console.error(`\ncheck-messer-bestaetigt: ${verletzt} Verletzung(en).`)
  process.exit(1)
}
console.log('\ncheck-messer-bestaetigt: alle Zusicherungen halten.')
