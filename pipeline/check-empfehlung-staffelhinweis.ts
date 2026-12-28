/**
 * „Entdecken“ behauptet nur dann etwas über Staffel 1, wenn es stimmt (28.12.2026): Bei Goblin Slayer 2 stand „Staffel 1 gibt es nicht auf Deutsch“,
 * obwohl sie seit 2019 auf Deutsch auf Disc liegt. Teil 1 fehlte nur im Pool (kein Stream oder Wertung unter 60). Geprüft wird die Marke `ohne1`
 * aus `baueEmpfehlung` und der Satz in beiden Ansichten (Vorschlag und Großansicht). Aufruf: `npm run check:logic`.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { baueEmpfehlung, pruefeEmpfehlung, type Kandidat } from '../shared/empfehlung-pool.ts'
import type { Franchises } from '../shared/franchise-typ.ts'
import type { Title } from '../shared/types.ts'

const g = globalThis as Record<string, unknown>
g.window = { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} }
g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
const { ignoriereCss } = await import('../tools/mini-dom.ts')
ignoriereCss()
const { Vorschlaege } = await import('../web/src/components/empfehlung/Vorschlaege.tsx')
const { Leinwand } = await import('../web/src/components/empfehlung/Leinwand.tsx')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, extra: object = {}): Title =>
  ({ id, franchiseId: 900500, titleDe: `T${id}`, format: 'TV', genres: [], keywords: [], coverImage: 'c.jpg', jpYear: id - 898500, streams: [{ platform: 'netflix', url: 'u', dub: true }], ...extra }) as unknown as Title
const glied = (id: number, extra: object = {}) => ({ id, name: `T${id}`, format: 'TV', jpStart: `${id - 898500}-01`, jpYear: id - 898500, ...extra })
/** Reihe mit drei Staffeln; `teil1` steht vorn in `franchises.json`, `titles` sind die ausgelieferten Titel. */
const einstieg = (titles: Title[], teil1: object, teil2: object = {}): Kandidat =>
  baueEmpfehlung(titles, { 900500: [glied(900500, teil1), glied(900501, teil2), glied(900502)] } as unknown as Franchises).einstiege[0]!
const spaetere = [titel(900501), titel(900502)]

console.log('Marke ohne1')
const nurDisc = einstieg([titel(900500, { streams: [], deErstausgabe: { von: '2019-03-29', synchro: true } }), ...spaetere], {})
pruefe('Staffel 1 auf Deutsch nur auf Disc: Staffel 2 vorgeschlagen, keine Aussage zu Staffel 1', nurDisc.id === 900501 && nurDisc.ab === 2 && nurDisc.ohne1 === undefined, nurDisc)
const schwach = einstieg([titel(900500, { score: 59 }), ...spaetere], {})
pruefe('Staffel 1 deutsch im Stream, Wertung 59: ebenso', schwach.ab === 2 && schwach.ohne1 === undefined, schwach)
const ohne = einstieg(spaetere, { ohneSynchro: true })
pruefe('Staffel 1 ohne bekannte Synchro: Marke', ohne.ab === 2 && ohne.ohne1 === true, ohne)
const fremd = einstieg([titel(900500, { score: 59 }), titel(900502)], {}, { ohneSynchro: true })
pruefe('nur Staffel 2 ohne Synchro, vorgeschlagen Staffel 3: keine Marke, gefragt ist Teil 1', fremd.id === 900502 && fremd.ab === 3 && fremd.ohne1 === undefined, fremd)
const imPool = einstieg([titel(900500), ...spaetere], {})
pruefe('Staffel 1 im Pool: weder ab noch Marke', imPool.duell === true && imPool.ab === undefined && imPool.ohne1 === undefined, imPool)

console.log('Prüfung der Datei')
{
  const datei = baueEmpfehlung(spaetere, { 900500: [glied(900500, { ohneSynchro: true }), glied(900501), glied(900502)] } as unknown as Franchises)
  pruefe('ohne1 neben ab ist in Ordnung', pruefeEmpfehlung(datei, spaetere).length === 0, pruefeEmpfehlung(datei, spaetere))
  const kaputt = { ...datei, einstiege: datei.einstiege.map((k) => ({ ...k, ab: undefined })) }
  pruefe('ohne1 ohne ab wird gemeldet', pruefeEmpfehlung(kaputt, spaetere).some((f) => f.includes('ohne1')), pruefeEmpfehlung(kaputt, spaetere))
}

console.log('Satz in beiden Ansichten')
const nichts = () => {}
const galerie = (k: Kandidat): string => renderToStaticMarkup(h(Vorschlaege, {
  kontext: { datei: { einstiege: [k] }, index: new Map([[k.id, 0]]) } as never,
  gezeigt: [k.id],
  favoriten: new Set<number>(),
  vonVorn: nichts,
  aktionen: { favorit: nichts, gesehen: nichts, nein: nichts, oeffne: nichts },
  ablage: { gesehen: [], verworfen: [], zurueckholen: nichts, alleZurueck: nichts } as never,
}))
const gross = (k: Kandidat): string => renderToStaticMarkup(h(Leinwand, { k, genres: [], eigene: new Set<string>(), zurueck: nichts }))
for (const [ort, zeichne] of [['Vorschlag', galerie], ['Großansicht', gross]] as const) {
  const mit = zeichne(nurDisc)
  pruefe(`${ort}: Staffel 1 gibt es auf Deutsch, der Satz nennt nur die Staffel`, mit.includes('>Das ist Staffel 2<') && !mit.includes('Staffel 1'), mit.match(/>[^<]*Staffel[^<]*</g))
  const fehlt = zeichne(ohne)
  pruefe(`${ort}: Staffel 1 ohne bekannte Synchro`, fehlt.includes('>Beginnt mit Staffel 2 – Staffel 1 ohne bekannte Synchro<'), fehlt.match(/>[^<]*Staffel[^<]*</g))
  pruefe(`${ort}: Teil 1 selbst trägt keinen Hinweis`, !zeichne(imPool).includes('Staffel'))
}

console.log(`VERSTÖSSE: ${verletzt}`)
if (verletzt) process.exit(1)
