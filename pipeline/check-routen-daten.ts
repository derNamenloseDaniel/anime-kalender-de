/**
 * Zusicherungen (19.12.2026, N-668): Welche Ansicht welche Daten braucht (`web/src/lib/routen-daten.ts`) und was der echte Hook `useStartdaten`
 * (react-dom auf dem Mini-DOM aus `tools/mini-dom.ts`, Abruf über eine Attrappe von `fetch`) daraus macht: Abo, Quellen, Impressum und Datenschutz
 * zeichnen aus `meta.json` allein, ohne die drei vollen Dateien; ein geöffneter Titel und jede andere Ansicht holen sie.
 * Soll-Literale je Ansicht, mindestens zwei je Rolle. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { EMPTY_FILTERS } from '../web/src/lib/filters.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
ignoriereCss()
const { useStartdaten, NACHLADEN_FRUEHESTENS_MS } = await import('../web/src/lib/start-daten.ts')
const { datenBedarf, brauchtNurMeta, metaDataset } = await import('../web/src/lib/routen-daten.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nBedarf je Ansicht (Soll-Literale):')
const SOLL: Array<[string, string]> = [
  ['impressum', 'nichts'],
  ['datenschutz', 'nichts'],
  ['abo', 'meta'],
  ['quellen', 'meta'],
  ['woche', 'voll'],
  ['monat', 'voll'],
  ['datenbank', 'voll'],
  ['news', 'voll'],
  ['saison', 'voll'],
  ['verpasst', 'voll'],
  ['entdecken', 'voll'],
  ['newsletter', 'voll'],
]
for (const [view, bedarf] of SOLL) pruefe(`${view} braucht ${bedarf}`, datenBedarf({ view: view as never, title: undefined }) === bedarf, datenBedarf({ view: view as never, title: undefined }))
pruefe('Abo mit geöffnetem Titel braucht alles', datenBedarf({ view: 'abo', title: 5 }) === 'voll')
pruefe('Impressum mit geöffnetem Titel braucht alles', datenBedarf({ view: 'impressum', title: 5 }) === 'voll')
pruefe('brauchtNurMeta: Quellen ja, Saison nein', brauchtNurMeta({ view: 'quellen', title: undefined }) && !brauchtNurMeta({ view: 'saison', title: undefined }))

const META = { generatedAt: '2026-12-19T03:00:00Z', genres: ['Action'], keywords: [], titleCount: 7, releaseCount: 1, eventCount: 1, attribution: [], platforms: [] }
const ds = metaDataset(META as never)
pruefe('metaDataset trägt die echte meta und keine Titel', ds.meta === (META as never) && ds.titles.length === 0 && ds.events.length === 0)

const HEUTE = '2026-12-19'
const abgerufen: string[] = []
const dateien: Record<string, unknown> = {
  'meta.json': META,
  'titles-core.json': [],
  'releases.json': [],
  'events.json': [],
}
Object.assign(globalThis, {
  fetch: async (adresse: string) => {
    const name = String(adresse).split('/').pop()!.split('?')[0]!
    abgerufen.push(name)
    const inhalt = dateien[name]
    return { ok: inhalt !== undefined, status: inhalt === undefined ? 404 : 200, json: async () => inhalt }
  },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
})
const takte: number[] = []
const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, setInterval: (_f: unknown, ms: number) => { takte.push(ms); return 0 }, clearInterval() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as never, () => ({}))
const route = (view: string, title?: number) => ({ view, date: HEUTE, title, filters: { ...EMPTY_FILTERS } }) as never
const VOLLE = ['titles-core.json', 'releases.json', 'events.json']

/** Mountet den Hook auf dieser Adresse und liefert, was er nach dem ersten Abruf zeigt. */
async function starte(r: never, danach?: never) {
  abgerufen.length = 0
  takte.length = 0
  let ergebnis: ReturnType<typeof useStartdaten> | undefined
  let aktuell = r
  const Probe = () => {
    ergebnis = useStartdaten(aktuell, HEUTE)
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Probe)))
  await act(async () => { await new Promise((x) => setTimeout(x, 20)) })
  const aufgerufen = [...abgerufen]
  /* Der Takt von `planeNachladen` (BILD_PRUEFUNG_MS = 300) beginnt erst nach `NACHLADEN_FRUEHESTENS_MS`: Zeit der Kulisse vorstellen, dann zeigt er, dass der Hook das Nachladen der vollen Dateien geplant hat. */
  await uhr.schiebe(NACHLADEN_FRUEHESTENS_MS, (f) => act(async () => f()))
  const nachladenGeplant = takte.includes(300)
  const start = ergebnis!
  if (danach) {
    aktuell = danach
    await act(async () => wurzel.render(h(Probe)))
    await act(async () => { await new Promise((x) => setTimeout(x, 20)) })
  }
  const nachWechsel = ergebnis!
  const danachAufgerufen = [...abgerufen]
  await act(async () => wurzel.unmount())
  return { ergebnis: start, aufgerufen, nachladenGeplant, nachWechsel, danachAufgerufen }
}

console.log('\nuseStartdaten je Adresse:')
for (const view of ['abo', 'quellen', 'impressum', 'datenschutz']) {
  const { ergebnis, aufgerufen } = await starte(route(view))
  pruefe(`${view}: Daten da, ohne volle Dateien`, ergebnis.data !== undefined && VOLLE.every((d) => !aufgerufen.includes(d)), aufgerufen)
  pruefe(`${view}: meta stammt aus meta.json`, ergebnis.data?.meta.titleCount === 7 && ergebnis.voll === undefined)
}
{
  const { nachladenGeplant } = await starte(route('abo'))
  pruefe('Abo plant das Nachladen der vollen Dateien (der Wechsel bleibt schnell)', nachladenGeplant)
  const saison = await starte(route('abo'), route('saison'))
  pruefe('Wechsel von Abo zur Saison holt die vollen Dateien', VOLLE.every((d) => saison.danachAufgerufen.includes(d)) && saison.nachWechsel.voll !== undefined, saison.danachAufgerufen)
  const quellen = await starte(route('abo'), route('quellen'))
  pruefe('Wechsel von Abo zu Quellen holt sie nicht', VOLLE.every((d) => !quellen.danachAufgerufen.includes(d)) && quellen.nachWechsel.data !== undefined, quellen.danachAufgerufen)
}
for (const view of ['saison', 'news']) {
  const { ergebnis, aufgerufen } = await starte(route(view))
  pruefe(`${view}: volle Dateien geholt`, VOLLE.every((d) => aufgerufen.includes(d)) && ergebnis.voll !== undefined, aufgerufen)
}
{
  const { ergebnis, aufgerufen } = await starte(route('abo', 4711))
  pruefe('Abo mit Titel in der Adresse: volle Dateien geholt', VOLLE.every((d) => aufgerufen.includes(d)) && ergebnis.voll !== undefined, aufgerufen)
}

dom.entferne()
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nRouten-Daten: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
