/**
 * Zusicherungen zum Schreiben der Adresse im Browser (`syncSharePath`, `navigiere`, `ersetzeAdresse`) mit gefälschtem
 * Ort und Verlauf: Unter `/t/<id>/` entsteht nie wieder `t=` im Hash, und eine alte Adresse wird tatsächlich umgeschrieben.
 * Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { EMPTY_FILTERS } from '../web/src/lib/filters.ts'
import { adressHash, ansichtAusPfad, ersetzeAdresse, liesAdresse, navigiere, panelUnterlegen, reiterHref, schreiber, syncSharePath, type AppRoute, type Umgebung } from '../web/src/lib/router.ts'
import { todayIso } from '../shared/time.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

type Aufruf = [string, ...unknown[]]
function umgebung(pathname: string, hash: string, state: unknown = null, folgen = true): { umg: Umgebung; aufrufe: Aufruf[] } {
  const aufrufe: Aufruf[] = []
  const ort = { pathname, search: '', hash }
  /* Wie der Browser: Pfad und Raute der Leiste folgen dem geschriebenen Eintrag (ohne `#` bleibt die Raute leer). */
  const folge = (url?: string | URL | null) => {
    if (!folgen) return
    const [pfad = '', raute] = String(url).split('#')
    ort.pathname = pfad
    ort.hash = raute === undefined ? '' : `#${raute}`
  }
  const verlauf = {
    state,
    replaceState: (_s: unknown, _t: string, url?: string | URL | null) => (aufrufe.push(['ersetzt', String(url)]), folge(url)),
    pushState: (_s: unknown, _t: string, url?: string | URL | null) => (aufrufe.push(['neu', String(url)]), folge(url)),
    back: () => void aufrufe.push(['zurueck']),
  }
  return { umg: { ort, verlauf, base: '' }, aufrufe }
}
const route = (titel?: number): AppRoute => ({ view: 'woche', date: todayIso(), title: titel, filters: { ...EMPTY_FILTERS } }) as AppRoute

console.log('\nsyncSharePath schreibt die Adresse um:')
let t = umgebung('/', '#/woche?t=15957')
syncSharePath('15957', t.umg)
pruefe('Wurzel-Link mit t= → /t/15957/#/woche', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/t/15957/#/woche', t.aufrufe)
t = umgebung('/t/15957/', '#/woche?t=15957')
syncSharePath('15957', t.umg)
pruefe('Seite mit dem alten Doppel (gleicher Pfad) → #/woche', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/t/15957/#/woche', t.aufrufe)
t = umgebung('/t/15957/', '#/woche')
syncSharePath('15957', t.umg)
pruefe('Saubere Adresse bleibt, es wird nichts geschrieben', t.aufrufe.length === 0, t.aufrufe)
t = umgebung('/', '#/woche?t=-284833')
syncSharePath('avatar-284833', t.umg)
pruefe('Namens-Pfad (Cartoon) behält t=', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/t/avatar-284833/#/woche?t=-284833', t.aufrufe)

console.log('\nnavigiere und ersetzeAdresse schreiben unter /t/<id>/ kein t=:')
t = umgebung('/t/15957/', '#/woche')
let gesetzt = 0
navigiere(route(15957), { view: 'datenbank' }, { ...route(15957), view: 'datenbank' }, t.umg, () => void gesetzt++)
pruefe('Ansicht wechseln, der Titel bleibt offen: Hash ohne t=, der Pfad nennt ihn weiter', t.umg.ort.hash === '#/datenbank' && t.umg.ort.pathname === '/t/15957/', t.umg.ort)
t = umgebung('/', '#/woche')
navigiere(route(), { title: 15957 }, route(15957), t.umg, () => void gesetzt++)
pruefe('Panel öffnen von der Wurzel: neuer Eintrag mit t= (der Pfad kommt danach per syncSharePath)', t.aufrufe[0]?.[0] === 'neu' && t.aufrufe[0][1] === '/#/woche?t=15957', t.aufrufe)
t = umgebung('/t/15957/', '#/woche', { panel: true, tief: true })
navigiere(route(15957), { title: undefined }, route(), t.umg, () => void gesetzt++)
pruefe('Panel schließen (geteilter Link): Adresse wird ersetzt, ohne Titel', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/#/woche', t.aufrufe)
t = umgebung('/t/15957/', '#/woche')
navigiere(route(15957), { title: undefined }, route(), t.umg, () => void gesetzt++)
pruefe('Panel schließen ohne Verlaufseintrag: der Pfad wird auf / zurückgesetzt', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/#/woche', t.aufrufe)
t = umgebung('/t/15957/', '#/woche', { panel: true })
navigiere(route(15957), { title: undefined }, route(), t.umg, () => void gesetzt++)
pruefe('Panel schließen mit eigenem Verlaufseintrag: ein Schritt zurück', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'zurueck', t.aufrufe)
gesetzt = 0
t = umgebung('/', '#/woche')
navigiere(route(), {}, route(), t.umg, () => void gesetzt++)
pruefe('Gleicher Hash: die Route wird gesetzt, der Hash nicht angefasst', gesetzt === 1 && t.umg.ort.hash === '#/woche', gesetzt)
t = umgebung('/t/15957/', '#/datenbank')
const sortiert = { ...route(15957), view: 'datenbank', sort: 'titel' } as AppRoute
ersetzeAdresse(sortiert, t.umg, () => void gesetzt++)
pruefe('Schalter umlegen: ersetzt die Adresse ohne t=', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/t/15957/#/datenbank?sort=titel', t.aufrufe)
t = umgebung('/', '#/datenbank')
ersetzeAdresse(sortiert, t.umg, () => void gesetzt++)
pruefe('… an der Wurzel (Titel nicht im Pfad) bleibt t=', t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/#/datenbank?t=15957&sort=titel', t.aufrufe)

console.log('\nuseRoute verdrahtet die Schreibwege (schreiber):')
const neueRoute: AppRoute[] = []
t = umgebung('/t/15957/', '#/datenbank')
schreiber(route(15957), (r) => void neueRoute.push(r), () => t.umg).ersetze({ view: 'datenbank', sort: 'titel' })
pruefe('ersetze legt die Adresse um und setzt die Route', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/t/15957/#/datenbank?sort=titel' && neueRoute.length === 1, [t.aufrufe, neueRoute.length])
pruefe('ersetze behält den offenen Titel (Schalter schließen das Panel nicht)', neueRoute[0]?.title === 15957, neueRoute[0]?.title)
t = umgebung('/', '#/datenbank?t=15957')
schreiber(route(15957), (r) => void neueRoute.push(r), () => t.umg).ersetze({ view: 'datenbank', sort: 'titel' })
pruefe('… an der Wurzel steht der Titel weiter im Hash', t.aufrufe[0]![1] === '/#/datenbank?t=15957&sort=titel', t.aufrufe)
t = umgebung('/t/15957/', '#/woche')
schreiber(route(15957), (r) => void neueRoute.push(r), () => t.umg).navigate({ view: 'datenbank' })
pruefe('navigate setzt den Hash ohne t=', t.umg.ort.hash === '#/datenbank', t.umg.ort.hash)
neueRoute.length = 0
t = umgebung('/', '#/woche?t=15957')
schreiber(route(15957), (r) => void neueRoute.push(r), () => t.umg).navigate({})
pruefe('navigate behält den offenen Titel', neueRoute.length === 1 && neueRoute[0]!.title === 15957, neueRoute.map((r) => r.title))
t = umgebung('/t/15957/', '#/woche', { panel: true })
schreiber(route(15957), (r) => void neueRoute.push(r), () => t.umg).navigate({ title: undefined })
pruefe('navigate kennt das offene Panel: Schließen geht einen Schritt zurück', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'zurueck', t.aufrufe)

console.log('\nReiter mit eigener Seite: Verpasst steht unter /verpasst/ und dort nicht noch einmal in der Raute (16.12.2026):')
const verpasst = (titel?: number, datum?: string): AppRoute => ({ ...route(titel), view: 'verpasst', ...(datum ? { date: datum } : {}) }) as AppRoute
const letzteAdresse = (x: { aufrufe: Aufruf[] }) => x.aufrufe.at(-1)?.[1]
t = umgebung('/', '#/verpasst')
syncSharePath(undefined, t.umg, 'verpasst')
pruefe('Wurzel mit #/verpasst → /verpasst/ (ohne Raute)', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/verpasst/', t.aufrufe)
t = umgebung('/verpasst/', '')
syncSharePath(undefined, t.umg, 'verpasst')
pruefe('… schon richtig: nichts geschrieben', t.aufrufe.length === 0, t.aufrufe)

console.log('  Laden:')
t = umgebung('/verpasst/', '')
let geladen: AppRoute | undefined
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('/verpasst/ ohne Raute öffnet Verpasst, ohne die Adresse anzufassen', geladen?.view === 'verpasst' && t.aufrufe.length === 0, [geladen?.view, t.aufrufe])
t = umgebung('/verpasst/', '#?d=2026-12-01')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('/verpasst/#?d=… öffnet Verpasst mit dem Datum', geladen?.view === 'verpasst' && geladen.date === '2026-12-01' && t.aufrufe.length === 0, [geladen?.view, geladen?.date, t.aufrufe])
t = umgebung('/verpasst/', '#/verpasst')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Alte Doppeladresse /verpasst/#/verpasst wird auf /verpasst/ gekürzt', geladen?.view === 'verpasst' && t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'ersetzt' && t.aufrufe[0]![1] === '/verpasst/', [geladen?.view, t.aufrufe])
t = umgebung('/verpasst/', '#/verpasst?d=2026-12-01')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('… mit Parametern: /verpasst/#?d=…', geladen?.date === '2026-12-01' && t.aufrufe.length === 1 && t.aufrufe[0]![1] === '/verpasst/#?d=2026-12-01', t.aufrufe)
t = umgebung('/', '#/verpasst')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Wurzel-Link /#/verpasst öffnet Verpasst (die Leiste kürzt danach syncSharePath)', geladen?.view === 'verpasst' && t.aufrufe.length === 0, [geladen?.view, t.aufrufe])
t = umgebung('/verpasst/', '#/woche')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Nennt die Raute eine andere Ansicht, gilt sie, nicht der Pfad (und die Adresse bleibt)', geladen?.view === 'woche' && t.aufrufe.length === 0, [geladen?.view, t.aufrufe])
pruefe('ansichtAusPfad: mit und ohne Schrägstrich, mit Basis, sonst nichts', ansichtAusPfad('/verpasst/', '') === 'verpasst' && ansichtAusPfad('/verpasst', '') === 'verpasst' && ansichtAusPfad('/sub/verpasst/', '/sub') === 'verpasst' && ansichtAusPfad('/verpasst/', '/sub') === undefined && ansichtAusPfad('/', '') === undefined && ansichtAusPfad('/t/15957/', '') === undefined)
t = umgebung('/sub/verpasst/', '')
liesAdresse({ ...t.umg, base: '/sub' }, (r) => (geladen = r))
pruefe('Läuft die App unter einer Basis (/sub), gilt /sub/verpasst/ als Verpasst', geladen?.view === 'verpasst' && t.aufrufe.length === 0, [geladen?.view, t.aufrufe])
t = umgebung('/verpasst/', '#/unbekannt')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Eine unbekannte Ansicht in der Raute ist keine leere: Woche, nicht der Pfad', geladen?.view === 'woche', geladen?.view)
t = umgebung('/', '')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Ohne eigene Seite bleibt die Woche der Standard', geladen?.view === 'woche' && t.aufrufe.length === 0, [geladen?.view, t.aufrufe])
t = umgebung('/t/15957/', '#/verpasst')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Titel offen: Der Pfad nennt den Reiter nicht, die Raute #/verpasst bleibt', geladen?.view === 'verpasst' && geladen.title === 15957 && t.aufrufe.length === 0, [geladen?.view, geladen?.title, t.aufrufe])
t = umgebung('/verpasst/', '#/verpasst?r=1')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Ein anderer Aufräumgrund (r=) behält den Reiter im Pfad, nicht in der Raute', t.aufrufe.length === 1 && t.aufrufe[0]![1] === '/verpasst/', t.aufrufe)
t = umgebung('/', '#/verpasst?r=1')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('… auch von der Wurzel aus: der Reiter geht nicht verloren', t.aufrufe.length === 1 && t.aufrufe[0]![1] === '/verpasst/', t.aufrufe)

console.log('  Reiterwechsel:')
t = umgebung('/', '#/woche')
let wechsel = 0
schreiber(route(), () => void wechsel++, () => t.umg).navigate({ view: 'verpasst' })
pruefe('Woche → Verpasst: Pfad /verpasst/, Raute leer', t.umg.ort.pathname === '/verpasst/' && t.umg.ort.hash === '' && letzteAdresse(t) === '/verpasst/' && wechsel === 1, [t.aufrufe, t.umg.ort, wechsel])
t = umgebung('/verpasst/', '')
schreiber(verpasst(), () => {}, () => t.umg).navigate({ view: 'woche' })
pruefe('Verpasst → Woche: Pfad wieder /, Raute #/woche', t.umg.ort.pathname === '/' && t.umg.ort.hash === '#/woche', [t.aufrufe, t.umg.ort])
t = umgebung('/verpasst/', '')
schreiber(verpasst(), () => {}, () => t.umg).navigate({ view: 'datenbank' })
pruefe('… zur Datenbank: ebenfalls eigener Pfad /datenbank/, Raute leer (16.12.2026)', t.umg.ort.pathname === '/datenbank/' && t.umg.ort.hash === '', [t.aufrufe, t.umg.ort])
t = umgebung('/', '#/woche?d=2026-12-01')
schreiber(route(), () => {}, () => t.umg).navigate({ view: 'verpasst', date: '2026-12-01' })
pruefe('Woche → Verpasst mit Datum: /verpasst/#?d=…', t.umg.ort.pathname === '/verpasst/' && t.umg.ort.hash === '#?d=2026-12-01', t.umg.ort)
t = umgebung('/verpasst/', '')
schreiber(verpasst(undefined, '2026-12-01'), () => {}, () => t.umg).ersetze({ date: '2026-12-02' })
pruefe('Schalter in Verpasst ersetzen die Adresse: /verpasst/#?d=…', letzteAdresse(t) === '/verpasst/#?d=2026-12-02', t.aufrufe)
t = umgebung('/', '#/verpasst')
schreiber(verpasst(undefined, '2026-12-01'), () => {}, () => t.umg).ersetze({ date: '2026-12-02' })
pruefe('… auch vor dem ersten Abgleich des Pfads (Leiste noch auf /): der Reiter geht nicht verloren', letzteAdresse(t) === '/verpasst/#?d=2026-12-02', t.aufrufe)
t = umgebung('/', '#/woche')
schreiber(route(), () => {}, () => t.umg).ersetze({ date: '2026-12-02' })
pruefe('Andere Reiter unverändert: Woche schreibt /#/woche?d=…', letzteAdresse(t) === '/#/woche?d=2026-12-02', t.aufrufe)
pruefe('Reiter ohne eigene Seite: adressHash(Woche) nennt den Reiter, Datenbank und Monat (eigene Seite) nicht', adressHash(route(), '/') === '#/woche' && adressHash({ ...route(), view: 'datenbank' } as AppRoute, '/') === '' && adressHash({ ...route(), view: 'monat' } as AppRoute, '/') === '')
/* Seite außerhalb von `base` (die Bühne: base „.“ unter /buehne.html, Zug-Halt 16.12.2026): der Pfad wird nie umgeschrieben, also muss die Raute den Reiter nennen. */
const datenbank = { ...route(), view: 'datenbank' } as AppRoute
pruefe('Seite außerhalb der Basis: adressHash nennt den Reiter in der Raute', adressHash(datenbank, '/buehne.html', '.') === '#/datenbank', adressHash(datenbank, '/buehne.html', '.'))
t = umgebung('/buehne.html', '#/datenbank?q=x&y=2003')
t.umg.base = '.'
ersetzeAdresse({ ...datenbank, filters: { ...EMPTY_FILTERS, search: 'x' } }, t.umg, () => {})
pruefe('Seite außerhalb der Basis: Schalter umlegen behält Pfad und Reiter in der Raute', t.aufrufe.length === 1 && t.aufrufe[0]![1] === '/buehne.html#/datenbank?q=x', t.aufrufe)
pruefe('Navigationslink Verpasst: /verpasst/ ohne Raute', reiterHref(verpasst(), '/') === '/verpasst/', reiterHref(verpasst(), '/'))
pruefe('Navigationslink Verpasst mit Datum: /verpasst/#?d=…', reiterHref(verpasst(undefined, '2026-12-01'), '/') === '/verpasst/#?d=2026-12-01', reiterHref(verpasst(undefined, '2026-12-01'), '/'))
pruefe('Navigationslink Woche wie bisher: /#/woche', reiterHref(route(), '/') === '/#/woche', reiterHref(route(), '/'))
pruefe('Navigationslink aus offenem Titel: ohne Titel, Reiter im Pfad', reiterHref(verpasst(15957), '/') === '/verpasst/', reiterHref(verpasst(15957), '/'))

console.log('  Titel in Verpasst öffnen und schließen, Zurück:')
t = umgebung('/verpasst/', '')
navigiere(verpasst(), { title: 15957 }, verpasst(15957), t.umg, () => {})
pruefe('Panel öffnen: Eintrag unter /verpasst/, die Raute nennt den Reiter (der Titel-Pfad trägt ihn nicht)', t.aufrufe[0]?.[0] === 'neu' && t.aufrufe[0][1] === '/verpasst/#/verpasst?t=15957', t.aufrufe)
t = umgebung('/verpasst/', '#/verpasst?t=15957')
syncSharePath('15957', t.umg)
pruefe('… das Panel schreibt dann /t/15957/#/verpasst (Reiter bleibt in der Raute)', t.aufrufe[0]?.[1] === '/t/15957/#/verpasst', t.aufrufe)
t = umgebung('/verpasst/', '#?d=2026-12-01&t=15957')
syncSharePath('15957', t.umg)
pruefe('… mit Datum: /t/15957/#/verpasst?d=…', t.aufrufe[0]?.[1] === '/t/15957/#/verpasst?d=2026-12-01', t.aufrufe)
t = umgebung('/verpasst/', '#/woche?t=15957')
syncSharePath('15957', t.umg)
pruefe('Nennt die Raute eine andere Ansicht, bleibt sie beim Titel-Pfad (nicht der Reiter des alten Pfads)', t.aufrufe[0]?.[1] === '/t/15957/#/woche', t.aufrufe)
t = umgebung('/verpasst/', '#?t=15957')
syncSharePath('15957', t.umg)
pruefe('Lesezeichen /verpasst/#?t=… verliert den Reiter nicht, wenn der Titel-Pfad entsteht', t.aufrufe[0]?.[1] === '/t/15957/#/verpasst', t.aufrufe)
t = umgebung('/t/15957/', '#/verpasst', { panel: true, tief: true })
navigiere(verpasst(15957), { title: undefined }, verpasst(), t.umg, () => {})
pruefe('Panel schließen (geteilter Titel-Link in Verpasst): zurück auf /verpasst/ ohne Raute', t.aufrufe.length === 1 && t.aufrufe[0]![1] === '/verpasst/', t.aufrufe)
t = umgebung('/t/15957/', '#/verpasst')
let reiterGesetzt = 0
navigiere(verpasst(15957), { title: undefined }, verpasst(), t.umg, () => void reiterGesetzt++)
pruefe('Panel schließen ohne Verlaufseintrag: Pfad /verpasst/ ohne Raute, Route einmal gesetzt', t.aufrufe.length === 1 && t.aufrufe[0]![1] === '/verpasst/' && reiterGesetzt === 1, [t.aufrufe, reiterGesetzt])
t = umgebung('/t/15957/', '#/verpasst')
schreiber(verpasst(15957), () => {}, () => t.umg).ersetze({ date: '2026-12-02' })
pruefe('Schalter bei offenem Titel in Verpasst: Pfad bleibt /t/…/, die Raute nennt den Reiter', letzteAdresse(t) === '/t/15957/#/verpasst?d=2026-12-02', t.aufrufe)
t = umgebung('/t/15957/', '#/verpasst', { panel: true })
navigiere(verpasst(15957), { title: undefined }, verpasst(), t.umg, () => {})
pruefe('Panel schließen mit eigenem Eintrag: Zurück-Taste (history.back)', t.aufrufe.length === 1 && t.aufrufe[0]![0] === 'zurueck', t.aufrufe)
t = umgebung('/verpasst/', '')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('… nach Zurück liest die Leiste /verpasst/ wieder als Verpasst, ohne zu schreiben', geladen?.view === 'verpasst' && !geladen.title && t.aufrufe.length === 0, [geladen?.view, geladen?.title, t.aufrufe])
t = umgebung('/', '#/woche')
liesAdresse(t.umg, (r) => (geladen = r))
pruefe('Zurück von Verpasst zur Woche: / mit #/woche liest die Woche', geladen?.view === 'woche' && t.aufrufe.length === 0, [geladen?.view, t.aufrufe])
t = umgebung('/', '#/verpasst?t=15957')
syncSharePath('15957', t.umg, 'verpasst')
pruefe('Offener Titel gewinnt vor dem Reiter-Pfad', t.aufrufe[0]?.[1] === '/t/15957/#/verpasst', t.aufrufe)
t = umgebung('/t/15957/', '#/verpasst')
panelUnterlegen(verpasst(15957), t.umg)
pruefe('Geteilter Titel-Link in Verpasst: darunter liegt /verpasst/, darüber der Link', t.aufrufe.length === 2 && t.aufrufe[0]![1] === '/verpasst/' && t.aufrufe[1]![0] === 'neu' && t.aufrufe[1]![1] === '/t/15957/#/verpasst', t.aufrufe)
t = umgebung('/t/15957/', '#/woche')
panelUnterlegen(route(15957), t.umg)
pruefe('… in der Woche liegt / darunter', t.aufrufe[0]?.[1] === '/#/woche', t.aufrufe)
t = umgebung('/t/15957/', '#/verpasst', { panel: true })
panelUnterlegen(verpasst(15957), t.umg)
pruefe('… mit eigenem Panel-Eintrag nichts unterlegen', t.aufrufe.length === 0, t.aufrufe)
pruefe('useRoute unterlegt beim Laden', aufrufeIn('useRoute', 'panelUnterlegen').length === 1)
const effekt = aufrufeIn('useRoute', 'syncSharePath')
pruefe('useRoute gibt die Ansicht an syncSharePath (Laden, Zurück)', effekt.length === 1 && effekt[0]!.arguments.at(-1)?.getText() === 'route.view', effekt.map((a) => a.getText()))
/* Der Effekt muss auch beim reinen Reiterwechsel (Zurück per popstate) laufen: route.view gehört ins Abhängigkeitsfeld. */
const syncEffekt = aufrufeIn('useRoute', 'useEffect').find((e) => e.arguments[0]?.getText().includes('syncSharePath('))
const felder = syncEffekt?.arguments[1] && ts.isArrayLiteralExpression(syncEffekt.arguments[1]) ? syncEffekt.arguments[1].elements.map((e) => e.getText()) : []
pruefe('… und läuft bei Wechsel von Titel oder Ansicht', felder.includes('route.title') && felder.includes('route.view'), felder)

/** Genau ein Schreibzugriff dieser Art mit dieser Adresse. */
const nurNeu = (x: { aufrufe: Aufruf[] }, art: 'neu' | 'ersetzt', adresse: string) => x.aufrufe.length === 1 && x.aufrufe[0]![0] === art && x.aufrufe[0]![1] === adresse
console.log('\nFilter und Suche legen keinen Verlaufseintrag an:')
const dbRoute = (filters = EMPTY_FILTERS, titel?: number): AppRoute => ({ ...route(titel), view: 'datenbank', filters }) as AppRoute
const mitKw = (kw: string[]): typeof EMPTY_FILTERS => ({ ...EMPTY_FILTERS, keywords: kw })
/* Zwei Chip-Arten (Liste, Schalter), je zwei Klicks nacheinander; nur die Datenbank schreibt ihre Filter in die Adresse. */
const schnell = (n: number): typeof EMPTY_FILTERS => ({ ...EMPTY_FILTERS, minConfidence: n >= 2 ? 'high' : 'normal' })
for (const [ansicht, f1, f2] of [['Liste', mitKw(['Cartoon']), mitKw(['Cartoon', 'Magie'])], ['Schalter', schnell(1), schnell(2)]] as const) {
  const start = '#/datenbank'
  const r0 = dbRoute()
  const gesetzteRouten: AppRoute[] = []
  t = umgebung('/', start, { filter: 1 }, false)
  schreiber(r0, (r) => void gesetzteRouten.push(r), () => t.umg).navigate({ filters: f1 })
  schreiber({ ...r0, filters: f1 }, (r) => void gesetzteRouten.push(r), () => t.umg).navigate({ filters: f2 })
  pruefe(`${ansicht}: zwei Chip-Klicks bei offenem Fenster → kein neuer Eintrag`, t.umg.ort.hash === start && t.aufrufe.length === 2 && t.aufrufe.every((a) => a[0] === 'ersetzt'), [t.aufrufe, t.umg.ort.hash])
  pruefe(`${ansicht}: die Route wird bei jedem Klick gesetzt`, gesetzteRouten.length === 2 && JSON.stringify(gesetzteRouten[1]!.filters) === JSON.stringify(f2), gesetzteRouten.length)
  pruefe(`${ansicht}: die Adresse trägt den Chip`, /[?&](kw|sicher|conf|frei|wo)=/.test(String(t.aufrufe[1]?.[1])), t.aufrufe)
}
t = umgebung('/datenbank/', '', null)
schreiber(dbRoute(), () => {}, () => t.umg).navigate({ filters: mitKw(['Cartoon']) })
pruefe('ohne offenes Fenster ebenso: ein Chip über der Liste ersetzt die Adresse', nurNeu(t, 'ersetzt', '/datenbank/#?kw=Cartoon'), t.aufrufe)
t = umgebung('/datenbank/', '', null)
let getippt = dbRoute()
for (const search of ['o', 'on', 'one']) schreiber(getippt, (r) => void (getippt = r), () => t.umg).navigate({ filters: { ...getippt.filters, search } })
pruefe('Suche: drei getippte Buchstaben → drei Mal ersetzt, kein Eintrag, die Route trägt das Wort', t.aufrufe.length === 3 && t.aufrufe.every((a) => a[0] === 'ersetzt') && letzteAdresse(t) === '/datenbank/#?q=one' && getippt.filters.search === 'one', [t.aufrufe, getippt.filters.search])
t = umgebung('/', '#/datenbank', { filter: 1 })
schreiber(dbRoute(), () => {}, () => t.umg).navigate({ view: 'woche' })
pruefe('echter Seitenwechsel bei offenem Fenster bleibt ein eigener Eintrag', nurNeu(t, 'neu', '/#/woche'), t.aufrufe)
t = umgebung('/', '#/datenbank', { filter: 1 })
schreiber(dbRoute(), () => {}, () => t.umg).navigate({ title: 15957 })
pruefe('Titel-Panel öffnen bei offenem Fenster: eigener Eintrag', t.aufrufe[0]?.[0] === 'neu', t.aufrufe)
t = umgebung('/', '#/datenbank', { filter: 1 })
schreiber(dbRoute(), () => {}, () => t.umg).navigate({ filters: mitKw(['Cartoon']), view: 'woche' })
pruefe('Filter und Seitenwechsel zugleich: eigener Eintrag', nurNeu(t, 'neu', '/#/woche'), t.aufrufe)

console.log('\nJeder Reiterwechsel ist genau ein neuer Eintrag, der alte bleibt, wie er war (27.12.2026):')
for (const [name, pfad, raute, von, nach, soll] of [
  ['Datenbank → News (beide ohne Raute)', '/datenbank/', '', dbRoute(), 'news', '/news/'],
  ['News → Datenbank', '/news/', '', { ...route(), view: 'news' }, 'datenbank', '/datenbank/'],
  ['Datenbank mit Filter → Kalender', '/datenbank/', '#?kw=Cartoon', dbRoute(mitKw(['Cartoon'])), 'woche', '/#/woche'],
  ['Kalender → Monat', '/', '#/woche', route(), 'monat', '/monat/'],
  ['Startseite ohne Raute → Datenbank', '/', '', route(), 'datenbank', '/datenbank/'],
] as [string, string, string, AppRoute, AppRoute['view'], string][]) {
  const gewechselt: AppRoute[] = []
  t = umgebung(pfad, raute)
  schreiber(von, (r) => void gewechselt.push(r), () => t.umg).navigate({ view: nach, title: undefined, disc: undefined })
  pruefe(name, nurNeu(t, 'neu', soll) && gewechselt.length === 1 && gewechselt[0]!.view === nach, [t.aufrufe, gewechselt.map((r) => r.view)])
}
t = umgebung('/t/15957/', '#/datenbank', { panel: true })
schreiber(dbRoute(EMPTY_FILTERS, 15957), () => {}, () => t.umg).navigate({ view: 'news', title: undefined, disc: undefined })
pruefe('bei offenem Titel: News ist ein neuer Eintrag, Zurück führt wieder auf den Titel', nurNeu(t, 'neu', '/news/'), t.aufrufe)
t = umgebung('/news/', '')
schreiber({ ...route(), view: 'news' } as AppRoute, () => {}, () => t.umg).navigate({ view: 'news', title: undefined, disc: undefined })
pruefe('derselbe Reiter noch einmal: kein Eintrag', t.aufrufe.length === 0, t.aufrufe)
t = umgebung('/sub/datenbank/', '')
t.umg.base = '/sub'
schreiber(dbRoute(), () => {}, () => t.umg).navigate({ view: 'news' })
pruefe('unter einer Basis: der neue Pfad liegt auch darunter', nurNeu(t, 'neu', '/sub/news/'), t.aufrufe)
t = umgebung('/buehne.html', '#/datenbank')
t.umg.base = '.'
schreiber(dbRoute(), () => {}, () => t.umg).navigate({ view: 'news' })
pruefe('Seite außerhalb der Basis: Der Pfad bleibt, die Raute wechselt', t.aufrufe.length === 0 && t.umg.ort.pathname === '/buehne.html' && t.umg.ort.hash === '#/news', [t.aufrufe, t.umg.ort])

/*
  Der Hook selbst läuft nicht ohne React und Vite; seine Zeilen reichen nur durch. Geprüft wird der Syntaxbaum von `useRoute`
  (kein Regex): `schreiber(route, setRoute, browser)` bekommt die Route unverändert, `onChange` ruft `liesAdresse` unmittelbar.
*/
function aufrufeIn(funktion: string, name: string): ts.CallExpression[] {
  const quelle = ts.createSourceFile('router.ts', readFileSync('web/src/lib/router.ts', 'utf8'), ts.ScriptTarget.Latest, true)
  const treffer: ts.CallExpression[] = []
  const suche = (n: ts.Node, innen: boolean): void => {
    const jetzt = innen || (ts.isFunctionDeclaration(n) && n.name?.text === funktion)
    if (jetzt && ts.isCallExpression(n) && n.expression.getText() === name) treffer.push(n)
    n.forEachChild((k) => suche(k, jetzt))
  }
  suche(quelle, false)
  return treffer
}
const schreiberAufrufe = aufrufeIn('useRoute', 'schreiber')
pruefe('useRoute reicht die Route unverändert an schreiber', schreiberAufrufe.length === 1 && schreiberAufrufe[0]!.arguments.map((a) => a.getText()).join('|') === 'route|setRoute|browser', schreiberAufrufe.map((a) => a.getText()))
function bezeichnerIn(funktion: string, name: string): ts.Identifier[] {
  const quelle = ts.createSourceFile('router.ts', readFileSync('web/src/lib/router.ts', 'utf8'), ts.ScriptTarget.Latest, true)
  const treffer: ts.Identifier[] = []
  const suche = (n: ts.Node, innen: boolean): void => {
    const jetzt = innen || (ts.isFunctionDeclaration(n) && n.name?.text === funktion)
    if (jetzt && ts.isIdentifier(n) && n.text === name) treffer.push(n)
    n.forEachChild((k) => suche(k, jetzt))
  }
  suche(quelle, false)
  return treffer
}
function rueckgabenIn(funktion: string): string[] {
  const quelle = ts.createSourceFile('router.ts', readFileSync('web/src/lib/router.ts', 'utf8'), ts.ScriptTarget.Latest, true)
  const treffer: string[] = []
  const suche = (n: ts.Node): void => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === funktion) {
      const sammle = (k: ts.Node): void => {
        if (ts.isReturnStatement(k) && k.expression) treffer.push(k.expression.getText())
        if (!ts.isFunctionLike(k) || k === n) k.forEachChild(sammle)
      }
      sammle(n)
    }
    n.forEachChild(suche)
  }
  suche(quelle)
  return treffer
}
/* Das Ergebnis jenes einen Aufrufs ist der Initialisierer von `{ navigate, ersetze }` (ohne Umbenennung), und `useRoute` gibt sie in dieser Reihenfolge zurück. */
const deklaration = schreiberAufrufe[0]?.parent
const bindung = deklaration && ts.isVariableDeclaration(deklaration) && deklaration.initializer === schreiberAufrufe[0] ? deklaration.name : undefined
const namen = bindung && ts.isObjectBindingPattern(bindung) ? bindung.elements.map((e) => (e.propertyName ? '!' : '') + e.name.getText()).join('|') : undefined
pruefe('schreiber-Ergebnis wird als { navigate, ersetze } gebunden', namen === 'navigate|ersetze', namen)
pruefe('schreiber kommt in useRoute nur einmal vor', bezeichnerIn('useRoute', 'schreiber').length === 1)
const rueckgaben = rueckgabenIn('useRoute')
pruefe('useRoute gibt [route, navigate, ersetze] zurück', rueckgaben.length === 1 && rueckgaben[0] === '[route, navigate, ersetze]', rueckgaben)
/* Bindung (dieselbe Deklaration wie oben, Vergleich über die Stelle) und Rückgabe sind die letzten beiden direkten Anweisungen,
   die Bindung `const`: dazwischen kann nichts vertauschen oder verdecken. */
function schlussVon(funktion: string): ts.Statement[] {
  const quelle = ts.createSourceFile('router.ts', readFileSync('web/src/lib/router.ts', 'utf8'), ts.ScriptTarget.Latest, true)
  const rumpf = quelle.statements.find((s): s is ts.FunctionDeclaration => ts.isFunctionDeclaration(s) && s.name?.text === funktion)?.body
  return rumpf ? rumpf.statements.slice(-2) : []
}
const [vorletzte, letzte] = schlussVon('useRoute')
const liste = vorletzte && ts.isVariableStatement(vorletzte) ? vorletzte.declarationList : undefined
pruefe('die Bindung ist const und die vorletzte Anweisung von useRoute', liste !== undefined && (liste.flags & ts.NodeFlags.Const) !== 0 && liste.declarations.length === 1 && liste.declarations[0]!.pos === deklaration?.pos, vorletzte?.getText())
pruefe('die Rückgabe ist die letzte Anweisung von useRoute', letzte !== undefined && ts.isReturnStatement(letzte) && letzte.expression?.getText() === '[route, navigate, ersetze]', letzte?.getText())
const liesAufrufe = aufrufeIn('useRoute', 'liesAdresse')
pruefe('onChange ruft liesAdresse als ganzen Rumpf auf', liesAufrufe.length === 1 && ts.isArrowFunction(liesAufrufe[0]!.parent) && liesAufrufe[0]!.arguments.map((a) => a.getText()).join('|') === 'browser()|setRoute', liesAufrufe.map((a) => a.parent.getText()))
/* Verdecken: jede Deklaration gleichen Namens in useRoute (auch im useEffect-Rumpf) erhöht die Zählung und macht sie rot. */
const browserZahl = bezeichnerIn('useRoute', 'browser').length
const liesZahl = bezeichnerIn('useRoute', 'liesAdresse').length
pruefe('browser kommt in useRoute genau zweimal vor (Argument, onChange), nie deklariert', browserZahl === 2, browserZahl)
pruefe('liesAdresse kommt in useRoute genau einmal vor (Aufruf), nie deklariert', liesZahl === 1, liesZahl)

console.log('\nvorliebenNachfuehren (über navigate):')
const speicher = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v) },
})
t = umgebung('/', '#/woche')
schreiber(route(), () => undefined, () => t.umg).navigate({ filters: { ...EMPTY_FILTERS, favoritesOnly: true } })
pruefe('ein umgelegter Schnellfilter wird zur Vorliebe', [...speicher.values()].some((v) => v.includes('"favoritesOnly":true')), [...speicher.values()])

const mitSuche = { ...route(), view: 'datenbank', filters: { ...EMPTY_FILTERS, search: 'naruto' } } as AppRoute
t = umgebung('/', '#/woche')
const gesetzteRoute: AppRoute[] = []
schreiber(mitSuche, (r) => void gesetzteRoute.push(r), () => t.umg).navigate({ view: 'woche' })
pruefe('navigate in den Kalender lässt die Datenbank-Suche zurück', gesetzteRoute.length === 1 && gesetzteRoute[0]!.filters.search === '', gesetzteRoute.map((r) => r.filters.search))

console.log('\nhashAufraeumen schreibt unter /t/<id>/ kein t= zurück:')
const gelesen: AppRoute[] = []
const aufraeumen = (pathname: string, hash: string) => {
  const u = umgebung(pathname, hash)
  liesAdresse(u.umg, (r) => void gelesen.push(r))
  return u.aufrufe
}
pruefe('alte Ansicht #/agenda?t=15957 unter /t/15957/ → #/woche', JSON.stringify(aufraeumen('/t/15957/', '#/agenda?t=15957')) === '[["ersetzt","/t/15957/#/woche"]]', aufraeumen('/t/15957/', '#/agenda?t=15957'))
pruefe('veraltetes r= → ohne t=', JSON.stringify(aufraeumen('/t/15957/', '#/woche?r=abc&t=15957')) === '[["ersetzt","/t/15957/#/woche"]]', aufraeumen('/t/15957/', '#/woche?r=abc&t=15957'))
pruefe('Kalenderfilter in der Woche fällt weg, t= bleibt weg', JSON.stringify(aufraeumen('/t/15957/', '#/woche?q=x&t=15957')) === '[["ersetzt","/t/15957/#/woche"]]', aufraeumen('/t/15957/', '#/woche?q=x&t=15957'))
pruefe('an der Wurzel bleibt t= (der Pfad trägt den Titel nicht)', JSON.stringify(aufraeumen('/', '#/agenda?t=15957')) === '[["ersetzt","/#/woche?t=15957"]]', aufraeumen('/', '#/agenda?t=15957'))
pruefe('Datenbank-Filter in der Datenbank bleiben stehen', aufraeumen('/t/15957/', '#/datenbank?q=x&t=15957').length === 0)
pruefe('saubere Adresse: nichts wird geschrieben', aufraeumen('/t/15957/', '#/woche').length === 0)
gelesen.length = 0
liesAdresse(umgebung('/t/15957/', '#/woche').umg, (r) => void gelesen.push(r))
pruefe('liesAdresse setzt die Route mit dem Titel aus dem Pfad', gelesen.length === 1 && gelesen[0]!.title === 15957, gelesen.map((r) => r.title))

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAdresse schreiben: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
