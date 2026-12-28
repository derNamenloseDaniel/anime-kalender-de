// Verhalten: gekürzte Kartentitel zeigen beim Darüberfahren den ganzen Namen in unserer eigenen Blase, nie als natives `title`
// (Daniel, 06.12.2026: „keine normale title tooltip erlaubt“). Ohne DOM: Elemente sind Attrappen mit den Maßen, die der Helfer
// liest; die Bauteile laufen mit einem kleinen Hook-Verteiler, der Zustand hält und neu zeichnen lässt.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as React from 'react'
import ts from 'typescript'
import type { ReleaseEvent } from '../shared/types.ts'
import { kuerzungsHinweis, istGekuerzt, type KuerzbaresElement } from '../web/src/lib/titel-bei-kuerzung.ts'
import { KuerzungsHinweisFlaeche } from '../web/src/components/hinweis-flaeche.tsx'
import { TooltipBlase } from '../web/src/components/tooltip-blase.tsx'
import { KachelName } from '../web/src/components/NameMitStaffel.tsx'
import { PosterKarte } from '../web/src/components/kalender/PosterKarte.tsx'

const NAME = 'Rascal Does Not Dream of Bunny Girl Senpai'
const MARKE = '[data-hinweis-kuerzung]'

const mass = (m: { sh: number; ch: number; sw: number; cw: number }): KuerzbaresElement => ({ scrollHeight: m.sh, clientHeight: m.ch, scrollWidth: m.sw, clientWidth: m.cw })

// Rundung: genau 1 px Überhang gilt noch nicht als gekürzt, 2 px schon
assert.equal(istGekuerzt(mass({ sh: 41, ch: 40, sw: 100, cw: 100 })), false, '1 px Überhang ist Rundung')
assert.equal(istGekuerzt(mass({ sh: 42, ch: 40, sw: 100, cw: 100 })), true, '2 px Überhang ist gekürzt')
assert.equal(istGekuerzt(mass({ sh: 20, ch: 20, sw: 101, cw: 100 })), false, '1 px Breite ist Rundung')
assert.equal(istGekuerzt(mass({ sh: 20, ch: 20, sw: 102, cw: 100 })), true, '2 px Breite ist gekürzt')

// Die Attribute: voller Name als data-hinweis, dazu die Marke; nie ein natives title.
const attribute = kuerzungsHinweis(NAME)
assert.deepEqual(attribute, { 'data-hinweis': NAME, 'data-hinweis-kuerzung': '' })
assert.equal('title' in attribute, false, 'kein natives title')

// Ein Verteiler für Hooks: Zustand je Aufruf-Reihenfolge, Neuzeichnen nach jeder Zustandsänderung.
const INTERN = (React as unknown as Record<string, { H: unknown }>).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE
type Knoten = { type?: unknown; props?: { children?: unknown; [k: string]: unknown } }
function alle(baum: unknown, fund: Knoten[] = []): Knoten[] {
  if (Array.isArray(baum)) baum.forEach((k) => alle(k, fund))
  else if (baum && typeof baum === 'object') {
    fund.push(baum as Knoten)
    alle((baum as Knoten).props?.children, fund)
  }
  return fund
}
function laufe<P>(komponente: (p: P) => unknown, props: P) {
  const zellen: unknown[] = []
  let stelle = 0
  const dispatcher = {
    useState: (s: unknown) => {
      const i = stelle++
      if (!(i in zellen)) zellen[i] = typeof s === 'function' ? (s as () => unknown)() : s
      return [zellen[i], (n: unknown) => void (zellen[i] = typeof n === 'function' ? (n as (v: unknown) => unknown)(zellen[i]) : n)]
    },
    useRef: (s: unknown) => {
      const i = stelle++
      if (!(i in zellen)) zellen[i] = { current: s }
      return zellen[i]
    },
    useId: () => 'id',
    /* Effekte laufen bei jedem Zeichnen (die Fläche setzt ihre Zuhörer so neu); Aufräumen entfällt, die letzte Anmeldung gilt. */
    useEffect: (f: () => unknown) => void f(),
    useLayoutEffect: () => {},
    useContext: (c: { _currentValue: unknown }) => c._currentValue,
    useMemo: (f: () => unknown) => f(),
    useCallback: (f: unknown) => f,
    useSyncExternalStore: (_: unknown, g: () => unknown) => g(),
  }
  return () => {
    stelle = 0
    INTERN.H = dispatcher
    try {
      return komponente(props)
    } finally {
      INTERN.H = null
    }
  }
}

// Die gemeinsame Fläche: gekürzt → eigene Blase mit vollem Namen; nicht gekürzt → keine Blase; Wegfahren → Blase weg.
const anker = (m: KuerzbaresElement) =>
  ({ ...m, hasAttribute: (n: string) => n === 'data-hinweis-kuerzung', dataset: { hinweis: NAME }, contains: () => false }) as unknown
const ereignis = (el: unknown, gesehen: string[] = []) =>
  ({ target: { closest: (sel: string) => (gesehen.push(sel), sel === MARKE ? el : null) }, currentTarget: { contains: () => true }, relatedTarget: null }) as never
const blasen = (baum: unknown) => alle(baum).filter((k) => k.type === TooltipBlase)

/** Die Fläche lauscht am Dokument: ein Attrappe-Dokument sammelt die jüngste Anmeldung je Ereignisart. */
Object.assign(globalThis, { window: { addEventListener: () => {}, removeEventListener: () => {}, clearTimeout: () => {}, setTimeout: () => 0 } })

function fahre(m: KuerzbaresElement) {
  const zuhoerer: Record<string, (e: never) => unknown> = {}
  const dok = { addEventListener: (typ: string, f: (e: never) => unknown) => void (zuhoerer[typ] = f), removeEventListener: () => {} }
  const zeichne0 = laufe(KuerzungsHinweisFlaeche as unknown as (p: unknown) => unknown, {})
  const zeichne = () => (Object.assign(globalThis, { document: dok }), zeichne0())
  const gesehen: string[] = []
  zeichne()
  zuhoerer.mouseover(ereignis(anker(m), gesehen))
  const danach = zeichne()
  return { gesehen, danach, wurzel: zeichne, zuhoerer }
}

const gekuerzt = fahre(mass({ sh: 80, ch: 40, sw: 100, cw: 100 }))
assert.ok(gekuerzt.gesehen.includes(MARKE), 'die Fläche sucht nur Anker mit der Kürzungs-Marke')
assert.equal(blasen(gekuerzt.danach).length, 1, 'in der Höhe gekürzt: eigene Blase')
assert.equal(blasen(gekuerzt.danach)[0].props!.text, NAME, 'die Blase zeigt den vollen Namen')

const schmal = fahre(mass({ sh: 20, ch: 20, sw: 300, cw: 100 }))
assert.equal(blasen(schmal.danach)[0]?.props!.text, NAME, 'in der Breite gekürzt: eigene Blase')

const ganz = fahre(mass({ sh: 40, ch: 40, sw: 100, cw: 100 }))
assert.equal(blasen(ganz.danach).length, 0, 'nicht gekürzt: keine Blase')

// Klick mit der Maus (die Karte öffnet sich) schließt die Blase; Klick nach einer Berührung nicht (dort schließt der Zeitgeber).
const mitMaus = fahre(mass({ sh: 80, ch: 40, sw: 100, cw: 100 }))
assert.equal(blasen(mitMaus.danach).length, 1)
mitMaus.zuhoerer.click({} as never)
assert.equal(blasen(mitMaus.wurzel()).length, 0, 'Mausklick: Blase weg')

const mitTouch = (() => {
  const zuhoerer: Record<string, (e: never) => unknown> = {}
  const dok = { addEventListener: (typ: string, f: (e: never) => unknown) => void (zuhoerer[typ] = f), removeEventListener: () => {} }
  const z0 = laufe(KuerzungsHinweisFlaeche as unknown as (p: unknown) => unknown, {})
  const zeichne = () => (Object.assign(globalThis, { document: dok }), z0())
  zeichne()
  zuhoerer.touchstart(ereignis(anker(mass({ sh: 80, ch: 40, sw: 100, cw: 100 }))))
  return { zuhoerer, zeichne }
})()
assert.equal(blasen(mitTouch.zeichne()).length, 1, 'Antippen eines gekürzten Titels: Blase')
mitTouch.zuhoerer.click({} as never)
assert.equal(blasen(mitTouch.zeichne()).length, 1, 'Klick nach Antippen schließt die Blase nicht')

// Antippen ohne Kürzung zeigt nichts.
const touchGanz = (() => {
  const zuhoerer: Record<string, (e: never) => unknown> = {}
  const dok = { addEventListener: (typ: string, f: (e: never) => unknown) => void (zuhoerer[typ] = f), removeEventListener: () => {} }
  const z0 = laufe(KuerzungsHinweisFlaeche as unknown as (p: unknown) => unknown, {})
  const zeichne = () => (Object.assign(globalThis, { document: dok }), z0())
  zeichne()
  zuhoerer.touchstart(ereignis(anker(mass({ sh: 40, ch: 40, sw: 100, cw: 100 }))))
  return zeichne()
})()
assert.equal(blasen(touchGanz).length, 0, 'Antippen ohne Kürzung: keine Blase')

// Wegfahren schließt die Blase.
gekuerzt.zuhoerer.mouseout(ereignis(null))
assert.equal(blasen(gekuerzt.wurzel()).length, 0, 'Maus weg: Blase weg')

// Komponente: der Titel der Poster-Karte trägt die Attribute, kein title (auch die ausgeblendete Karte).
function zeichnePoster(p: Record<string, unknown>): unknown {
  INTERN.H = {
    useState: (s: unknown) => [typeof s === 'function' ? (s as () => unknown)() : s, () => {}],
    useRef: (s: unknown) => ({ current: s }),
    useEffect: () => {},
    useContext: (c: { _currentValue: unknown }) => c._currentValue,
    useMemo: (f: () => unknown) => f(),
    useCallback: (f: unknown) => f,
    useSyncExternalStore: (_: unknown, g: () => unknown) => g(),
  }
  try {
    const wurzel = PosterKarte(p as never) as { type: unknown; props: unknown }
    /* Die ausgeblendete Karte ist ein Kindbauteil: ausführen, damit ihr Baum sichtbar wird. */
    return typeof wurzel.type === 'function' ? (wurzel.type as (x: unknown) => unknown)(wurzel.props) : wurzel
  } finally {
    INTERN.H = null
  }
}
const event = { name: NAME, titleId: 1, platform: 'netflix', releaseSlug: 's', date: '2026-12-06', sources: [] } as unknown as ReleaseEvent
for (const hidden of [false, true]) {
  const baum = zeichnePoster({ event, favorite: false, hidden, onOpen: () => {} })
  /* Der Name steht im Kindbauteil `KachelName`: ausführen, wie oben die ausgeblendete Karte. */
  const knoten = alle(baum).flatMap((k) => (k.type === KachelName ? alle(KachelName(k.props as { name: string })) : [k]))
  const geklemmt = knoten.filter((k) => String(k.props?.className).includes('line-clamp'))
  assert.equal(geklemmt.length, 1, `PosterKarte (hidden=${hidden}): genau ein gekürzter Titel`)
  assert.equal(geklemmt[0].props!['data-hinweis'], NAME, `PosterKarte (hidden=${hidden}): voller Name als data-hinweis`)
  assert.equal(geklemmt[0].props!['data-hinweis-kuerzung'], '', `PosterKarte (hidden=${hidden}): Kürzungs-Marke`)
  assert.equal('title' in geklemmt[0].props!, false, `PosterKarte (hidden=${hidden}): kein natives title`)
}

// Verdrahtung aller übrigen Stellen: jedes Element mit `line-clamp` trägt `{...kuerzungsHinweis(…)}` (Syntaxbaum, ohne Rendern).
const STELLEN: Record<string, number> = {
  'NameMitStaffel.tsx': 2,
  'kalender/PosterKarte.tsx': 1,
  'db-karte.tsx': 1,
  'kino-karte.tsx': 1,
  'detail/weitere.tsx': 1,
  'empfehlung/Vorschlaege.tsx': 1,
  'empfehlung/Fortsetzen.tsx': 1,
}
const wurzelPfad = new URL('../web/src/components/', import.meta.url)
for (const [datei, erwartet] of Object.entries(STELLEN)) {
  const text = readFileSync(new URL(datei, wurzelPfad), 'utf8')
  const quelle = ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let geklemmt = 0
  let verdrahtet = 0
  const gehe = (n: ts.Node): void => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const klasse = n.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText() === 'className')
      if (klasse?.getText().includes('line-clamp')) {
        geklemmt++
        if (n.attributes.properties.some((a) => ts.isJsxSpreadAttribute(a) && a.expression.getText().startsWith('kuerzungsHinweis('))) verdrahtet++
      }
    }
    ts.forEachChild(n, gehe)
  }
  gehe(quelle)
  assert.equal(geklemmt, erwartet, `${datei}: ${erwartet} gekürzte Elemente erwartet, ${geklemmt} gefunden`)
  assert.equal(verdrahtet, geklemmt, `${datei}: jedes gekürzte Element braucht kuerzungsHinweis`)
}

// Wer den Namen über das gemeinsame Bauteil zeigt, klemmt ihn nicht noch einmal selbst.
for (const [datei, bauteil] of [['kalender/PosterKarte.tsx', 'KachelName'], ['db-karte-teile.tsx', 'KachelName'], ['MonthView.tsx', 'KachelName'], ['SaisonKarte.tsx', 'NameMitStaffel']] as const)
  assert.match(readFileSync(new URL(datei, wurzelPfad), 'utf8'), new RegExp(`<${bauteil} name=`), `${datei}: der Name läuft über ${bauteil}`)

// Die Fläche muss in der App stehen, sonst bleibt jeder Hinweis stumm; die Wurzel bleibt ein `div` (Issue 4072: eine
// Komponentengrenze an der Wurzel nahm dem Suchfeld den Fokus, Check „PR-Aussehen – Ansichten“ 06.12.2026).
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')
assert.match(app, /<KuerzungsHinweisFlaeche \/>/, 'App.tsx: Fläche eingebaut')
assert.doesNotMatch(app, /<KuerzungsHinweisFlaeche[^/>]*>[^<]/, 'App.tsx: Fläche ist ein Blatt, kein Wrapper')
assert.match(app, /return \(\n\s+<div className=\{`flex min-h-full flex-col/, 'App.tsx: Wurzel bleibt ein div')

console.log('titel-bei-kuerzung: ok')
