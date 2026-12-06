// Verhalten: gekürzte Kartentitel zeigen beim Darüberfahren den ganzen Namen als `title` (Daniel, 06.12.2026).
// Ohne DOM: das Element ist ein Attrappe mit den Maßen, die der Helfer liest; die Karte läuft mit einem kleinen Hook-Verteiler.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as React from 'react'
import ts from 'typescript'
import type { ReleaseEvent } from '../shared/types.ts'
import { kuerzungsHover, istGekuerzt, type KuerzbaresElement } from '../web/src/lib/titel-bei-kuerzung.ts'
import { PosterKarte } from '../web/src/components/kalender/PosterKarte.tsx'

const NAME = 'Rascal Does Not Dream of Bunny Girl Senpai'

/** Ein Element mit setzbaren Maßen und einem `title`, das nur über set-/removeAttribute entsteht. */
function element(m: { sh: number; ch: number; sw: number; cw: number }) {
  const attr = new Map<string, string>()
  const el = {
    scrollHeight: m.sh,
    clientHeight: m.ch,
    scrollWidth: m.sw,
    clientWidth: m.cw,
    setAttribute: (n: string, w: string) => void attr.set(n, w),
    removeAttribute: (n: string) => void attr.delete(n),
  }
  return { el: el as KuerzbaresElement & typeof el, titel: () => attr.get('title') }
}
const hover = (name: string, e: { el: KuerzbaresElement }) => kuerzungsHover(name).onMouseEnter({ currentTarget: e.el })

// gekürzt in der Höhe (line-clamp) → voller Name
const hoch = element({ sh: 80, ch: 40, sw: 100, cw: 100 })
hover(NAME, hoch)
assert.equal(hoch.titel(), NAME, 'in der Höhe gekürzt: title = voller Name')

// gekürzt in der Breite (truncate) → voller Name
const breit = element({ sh: 20, ch: 20, sw: 300, cw: 100 })
hover(NAME, breit)
assert.equal(breit.titel(), NAME, 'in der Breite gekürzt: title = voller Name')

// nicht gekürzt → kein title
const ganz = element({ sh: 40, ch: 40, sw: 100, cw: 100 })
hover(NAME, ganz)
assert.equal(ganz.titel(), undefined, 'nicht gekürzt: kein title')

// Rundung: genau 1 px Überhang gilt noch nicht als gekürzt, 2 px schon
assert.equal(istGekuerzt(element({ sh: 41, ch: 40, sw: 100, cw: 100 }).el), false, '1 px Überhang ist Rundung')
assert.equal(istGekuerzt(element({ sh: 42, ch: 40, sw: 100, cw: 100 }).el), true, '2 px Überhang ist gekürzt')
assert.equal(istGekuerzt(element({ sh: 20, ch: 20, sw: 101, cw: 100 }).el), false, '1 px Breite ist Rundung')
assert.equal(istGekuerzt(element({ sh: 20, ch: 20, sw: 102, cw: 100 }).el), true, '2 px Breite ist gekürzt')

// erst gekürzt, dann (breiteres Fenster) nicht mehr → title wieder weg
const wechsel = element({ sh: 80, ch: 40, sw: 100, cw: 100 })
hover(NAME, wechsel)
assert.equal(wechsel.titel(), NAME)
wechsel.el.scrollHeight = 40
hover(NAME, wechsel)
assert.equal(wechsel.titel(), undefined, 'nicht mehr gekürzt: title wieder weg')

// Komponente: der Handler hängt am Titel der Poster-Karte (und an der ausgeblendeten Karte)
type Knoten = { props?: { children?: unknown; [k: string]: unknown } }
const INTERN = (React as unknown as Record<string, { H: unknown }>).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE
function alle(baum: unknown, fund: Knoten[] = []): Knoten[] {
  if (Array.isArray(baum)) baum.forEach((k) => alle(k, fund))
  else if (baum && typeof baum === 'object') {
    fund.push(baum as Knoten)
    alle((baum as Knoten).props?.children, fund)
  }
  return fund
}
function zeichne(p: Record<string, unknown>): unknown {
  let platz = 0
  INTERN.H = {
    useState: (s: unknown) => [typeof s === 'function' ? (s as () => unknown)() : s, () => {}],
    useRef: (s: unknown) => ({ current: s }),
    useEffect: () => void platz++,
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
const event = {
  name: NAME,
  titleId: 1,
  platform: 'netflix',
  releaseSlug: 's',
  date: '2026-12-06',
  sources: [],
} as unknown as ReleaseEvent
const mitHandler = (baum: unknown) => alle(baum).filter((k) => typeof k.props?.onMouseEnter === 'function' && String(k.props.className).includes('line-clamp'))

for (const hidden of [false, true]) {
  const treffer = mitHandler(zeichne({ event, favorite: false, hidden, onOpen: () => {} }))
  assert.equal(treffer.length, 1, `PosterKarte (hidden=${hidden}): genau ein gekürzter Titel mit Handler`)
  const e = element({ sh: 80, ch: 40, sw: 100, cw: 100 })
  const beiHover = treffer[0].props!.onMouseEnter as (x: unknown) => void
  beiHover({ currentTarget: e.el })
  assert.equal(e.titel(), NAME, `PosterKarte (hidden=${hidden}): Handler setzt den vollen Namen`)
}

// Verdrahtung aller übrigen Stellen: jedes Element mit `line-clamp` trägt `{...kuerzungsHover(…)}` (Syntaxbaum, ohne Rendern).
const STELLEN: Record<string, number> = {
  'kalender/PosterKarte.tsx': 2,
  'db-karte-teile.tsx': 1,
  'db-karte.tsx': 1,
  'MonthView.tsx': 1,
  'SaisonKarte.tsx': 1,
  'SaisonAusblick.tsx': 1,
  'kino-karte.tsx': 1,
  'detail/weitere.tsx': 1,
  'empfehlung/Vorschlaege.tsx': 1,
  'empfehlung/Fortsetzen.tsx': 1,
}
const wurzel = new URL('../web/src/components/', import.meta.url)
for (const [datei, erwartet] of Object.entries(STELLEN)) {
  const text = readFileSync(new URL(datei, wurzel), 'utf8')
  const quelle = ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let geklemmt = 0
  let verdrahtet = 0
  const gehe = (n: ts.Node): void => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const klasse = n.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText() === 'className')
      if (klasse?.getText().includes('line-clamp')) {
        geklemmt++
        if (n.attributes.properties.some((a) => ts.isJsxSpreadAttribute(a) && a.expression.getText().startsWith('kuerzungsHover('))) verdrahtet++
      }
    }
    ts.forEachChild(n, gehe)
  }
  gehe(quelle)
  assert.equal(geklemmt, erwartet, `${datei}: ${erwartet} gekürzte Elemente erwartet, ${geklemmt} gefunden`)
  assert.equal(verdrahtet, geklemmt, `${datei}: jedes gekürzte Element braucht kuerzungsHover`)
}

console.log('titel-bei-kuerzung: ok')
