/**
 * Ein im Filterfenster gewählter Filter der Datenbank bleibt nach dem Schließen (27.12.2026): der echte Router (`useRoute`) und der echte
 * Verlaufseintrag (`useVerlaufEintrag`) an einem nachgebauten Verlauf, der wie der Browser Einträge, Marken, `popstate` und `hashchange` führt.
 * Dieselben Wege an der gebauten Seite, mit dem echten Fenster: `tools/seiten-bedienung/filterfenster.mjs` (täglich).
 * Aufruf: `npm run check:logic`.
 */
import { act, createElement as h, useState } from 'react'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

ignoriereCss()
const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) }, () => ({}))

/* --- der Verlauf des Browsers --- */
const eintraege: { state: unknown; url: URL }[] = []
let stelle = 0
const hier = () => eintraege[stelle]!
const hoerer: [string, () => void][] = []
const melde = (art: string) => hoerer.filter(([a]) => a === art).forEach(([, f]) => f())
function springe(um: number): void {
  if (!eintraege[stelle + um]) return
  const alt = hier().url.hash
  stelle += um
  /* Die Raute ist verglichen, bevor ein Hörer die Adresse umschreibt. */
  const anders = alt !== hier().url.hash
  melde('popstate')
  if (anders) melde('hashchange')
}
function neu(state: unknown, url: string): void {
  eintraege.splice(stelle + 1)
  eintraege.push({ state, url: new URL(url, hier().url) })
  stelle++
}
/** Der Browser wirft bei weniger als zwei Angaben. */
const geprueft = (angaben: unknown[]) => {
  if (angaben.length < 2) throw new TypeError(`2 Angaben nötig, nur ${angaben.length} da`)
}
const verlauf = {
  get state() { return hier().state },
  pushState: (...a: [unknown, string, string?]) => (geprueft(a), neu(a[0], a[2] || hier().url.href)),
  replaceState: (...a: [unknown, string, string?]) => (geprueft(a), void (eintraege[stelle] = { state: a[0], url: new URL(a[2] || hier().url.href, hier().url) })),
  /* Wie im Browser erst nach dem laufenden Schritt. */
  back: () => queueMicrotask(() => springe(-1)),
}
const ort = {
  get href() { return hier().url.href },
  get pathname() { return hier().url.pathname },
  get search() { return hier().url.search },
  get hash() { return hier().url.hash },
  set hash(raute: string) {
    neu(null, raute)
    melde('popstate')
    melde('hashchange')
  },
}
const speicher = { getItem: () => null, setItem() {}, removeItem() {} }
Object.assign(window, {
  history: verlauf,
  localStorage: speicher,
  addEventListener: (art: string, f: () => void) => void hoerer.push([art, f]),
  removeEventListener: (art: string, f: () => void) => void hoerer.splice(hoerer.findIndex(([a, g]) => a === art && g === f), 1),
})
Object.defineProperty(window, 'location', { value: ort })
Object.assign(globalThis, { history: verlauf, location: ort, localStorage: speicher })

const { createRoot } = await import('react-dom/client')
const { useRoute } = await import('../web/src/lib/router.ts')
const { useVerlaufEintrag } = await import('../web/src/lib/use-verlauf-eintrag.ts')

/* --- die Seite: Liste und Filterfenster --- */
let seite!: { kw: string[]; fsk: number[]; offen: boolean; waehle: (kw: string[]) => void; fenster: (offen: boolean) => void }
/** Jede gezeichnete Wahl, um ein Bild ohne Filter zwischendurch zu bemerken. */
const gezeichnet: string[] = []
function Fenster({ offen, schliessen }: { offen: boolean; schliessen: () => void }) {
  useVerlaufEintrag(offen, schliessen)
  return null
}
function Seite() {
  const [route, navigate] = useRoute()
  const [offen, fenster] = useState(false)
  const kw = route.filters.keywords
  gezeichnet.push(kw.join('+'))
  seite = { kw, fsk: route.filters.fsk, offen, fenster, waehle: (neueKw) => navigate({ filters: { ...route.filters, keywords: neueKw } }) }
  return h(Fenster, { offen, schliessen: () => fenster(false) })
}

/** Führt `schritte` nacheinander aus, jeder mit fertig gezeichneter Seite, und gibt danach Adresse, Wahl und Fenster an. */
async function lauf(start: string[], ...schritte: (() => void)[]) {
  eintraege.length = 0
  eintraege.push(...start.map((url) => ({ state: null, url: new URL(url, 'https://x.test') })))
  stelle = start.length - 1
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Seite)))
  for (const schritt of schritte) {
    gezeichnet.length = 0
    await act(async () => schritt())
    await act(async () => {})
  }
  const ende = { adresse: ort.pathname + decodeURIComponent(ort.hash), kw: seite.kw, offen: seite.offen, stelle }
  await act(async () => wurzel.unmount())
  return ende
}
const auf = () => seite.fenster(true)
const fertig = () => seite.fenster(false)
const waehle = (...kw: string[]) => () => seite.waehle(kw)
const zurueck = () => springe(-1)
const vor = () => springe(1)
const NEWS = '/news/'
const DB = '/datenbank/'

console.log('\nFertig, Schleier, Escape: die Wahl bleibt')
pruefe('zwei Filter gewählt, Fertig', await lauf([NEWS, DB], auf, waehle('Magie'), waehle('Magie', 'Cartoon'), fertig), { adresse: '/datenbank/#?kw=Magie,Cartoon', kw: ['Magie', 'Cartoon'], offen: false, stelle: 2 })
pruefe('… der Eintrag gehört danach keinem Fenster mehr', hier().state, null)
pruefe('… und die Rollstelle bleibt Sache des Browsers', 'scrollRestoration' in verlauf, false)
pruefe('… danach nimmt ein Zurück die Wahl zurück und bleibt in der Datenbank', await lauf([NEWS, DB], auf, waehle('Magie'), waehle('Magie', 'Cartoon'), fertig, zurueck), { adresse: DB, kw: [], offen: false, stelle: 1 })
pruefe('… und Vor holt sie wieder', await lauf([NEWS, DB], auf, waehle('Magie'), fertig, zurueck, vor), { adresse: '/datenbank/#?kw=Magie', kw: ['Magie'], offen: false, stelle: 2 })
pruefe('geteilter Link mit Filter: Zurück führt auf den Filter des Links', await lauf([NEWS, `${DB}#?kw=Magie`], auf, waehle('Magie', 'Cartoon'), fertig, zurueck), { adresse: '/datenbank/#?kw=Magie', kw: ['Magie'], offen: false, stelle: 1 })
pruefe('zweimal geöffnet: jedes Fenster ist ein Schritt', await lauf([NEWS, DB], auf, waehle('Magie'), fertig, auf, waehle('Magie', 'Cartoon'), fertig, zurueck), { adresse: '/datenbank/#?kw=Magie', kw: ['Magie'], offen: false, stelle: 2 })
pruefe('ein Chip über der Liste ist danach wieder ein eigener Schritt', await lauf([NEWS, DB], auf, waehle('Magie', 'Cartoon'), fertig, waehle('Magie'), zurueck), { adresse: '/datenbank/#?kw=Magie,Cartoon', kw: ['Magie', 'Cartoon'], offen: false, stelle: 2 })

console.log('\nNichts gewählt: kein leerer Schritt im Verlauf')
pruefe('Fertig ohne Wahl', await lauf([NEWS, DB], auf, fertig), { adresse: DB, kw: [], offen: false, stelle: 1 })
pruefe('Fertig nach gewählt und wieder abgewählt', await lauf([NEWS, DB], auf, waehle('Magie'), waehle(), fertig), { adresse: DB, kw: [], offen: false, stelle: 1 })

console.log('\nZurück im offenen Fenster schließt nur das Fenster')
pruefe('die Wahl bleibt', await lauf([NEWS, DB], auf, waehle('Magie'), waehle('Magie', 'Cartoon'), zurueck), { adresse: '/datenbank/#?kw=Magie,Cartoon', kw: ['Magie', 'Cartoon'], offen: false, stelle: 1 })
pruefe('… ohne dass die Liste zwischendurch ungefiltert gezeichnet wird', [...new Set(gezeichnet)], ['Magie+Cartoon'])
pruefe('… das nächste Zurück verlässt die Datenbank', await lauf([NEWS, DB], auf, waehle('Magie'), zurueck, zurueck), { adresse: NEWS, kw: [], offen: false, stelle: 0 })
pruefe('ohne Wahl schließt es ebenso', await lauf([NEWS, DB], auf, zurueck), { adresse: DB, kw: [], offen: false, stelle: 1 })
pruefe('zwei Schritte zurück auf einmal: die Seite davor bekommt die Wahl nicht', await lauf([NEWS, DB], auf, waehle('Magie'), () => springe(-2)), { adresse: NEWS, kw: [], offen: true, stelle: 0 })

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nFilter bleibt nach dem Schließen: alle Zusicherungen erfüllt.')
