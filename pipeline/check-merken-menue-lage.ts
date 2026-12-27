/**
 * Das Kalender-Menü im Titelpanel bleibt im Fenster (Issue 7883): unter dem Knopf, unten am Rand darüber. Geprüft werden die Rechnung,
 * die Menühöhe gegen die Zeilenhöhe aus `styles.css` und der echte Knopf `MerkenKnopf` im Mini-DOM: Sein Menü trägt die errechnete Lage.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, MiniKnoten } from '../tools/mini-dom.ts'
import { MERKEN_MENUE_HOEHE, merkenKnopfBewegt, merkenMenueLage } from '../web/src/components/detail/merken-optik.ts'
ignoriereCss()
await import('../web/src/lib/i18n-spaet.ts')
const { MerkenKnopf } = await import('../web/src/components/detail/merken.tsx')

/* Unabhängig von der Konstante: zwei Zeilen mit `py-2` und der Zeilenhöhe von `text-t4`, dazu der Rand. */
const zeile = Number(/--text-t4--line-height: (\d+)px/.exec(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8'))?.[1])
assert.equal(MERKEN_MENUE_HOEHE, 2 * (16 + zeile) + 2)

const HOEHE = 844
assert.deepEqual(merkenMenueLage({ top: 100, bottom: 144 }, HOEHE), { top: 148 })
assert.deepEqual(merkenMenueLage({ top: 780, bottom: 824 }, HOEHE), { bottom: HOEHE - 780 + 4 })
/* Grenze: passt genau, ein Pixel weniger Platz klappt nach oben. */
const genau = HOEHE - 4 - MERKEN_MENUE_HOEHE
assert.deepEqual(merkenMenueLage({ top: genau - 44, bottom: genau }, HOEHE), { top: genau + 4 })
assert.ok('bottom' in merkenMenueLage({ top: genau - 43, bottom: genau + 1 }, HOEHE))
/* Weder oben noch unten Platz: am unteren Rand, im Bild. */
assert.deepEqual(merkenMenueLage({ top: 40, bottom: 84 }, 120), { bottom: 4 })

/* Bruchteile eines Pixels sind keine Bewegung, mehr als eines schon, in beiden Richtungen und Achsen. */
assert.equal(merkenKnopfBewegt({ top: 400, left: 175 }, { top: 401, left: 174 }), false)
for (const jetzt of [{ top: 401.5, left: 175 }, { top: 398.5, left: 175 }, { top: 400, left: 176.5 }, { top: 400, left: 173.5 }]) assert.equal(merkenKnopfBewegt({ top: 400, left: 175 }, jetzt), true)

/* Der echte Knopf: Lage aus Knopf und Fensterhöhe landet am Menü. */
let knopfLage = { top: 100, bottom: 144, right: 300 }
Object.assign(MiniKnoten.prototype, { getBoundingClientRect: function (this: MiniKnoten) { return this.tagName === 'BUTTON' ? knopfLage : { width: 390 } } })
const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
Object.assign(window, { innerHeight: HOEHE })
const termin = { id: 't', releaseSlug: 't', titleId: 1, date: '2099-01-01', name: 'Test', platform: 'netflix', releaseType: 'batch' }
const wurzel = createRoot(dom.wurzel as unknown as Element)
await act(async () => wurzel.render(h(MerkenKnopf, { termine: [termin as never], today: '2026-12-23' })))
const knopf = dom.wurzel.finde((k) => k.tagName === 'BUTTON')[0]!

async function menueNachKlick(lage: typeof knopfLage) {
  knopfLage = lage
  await act(async () => klicke(dom.wurzel, knopf))
  const menue = (document.body as unknown as MiniKnoten).finde((k) => /\bleft-2\b/.test(k.getAttribute('class') ?? ''))[0]!
  const stil = { top: menue.style.top, bottom: menue.style.bottom, right: menue.style.right }
  await act(async () => klicke(dom.wurzel, knopf))
  return stil
}

assert.deepEqual(await menueNachKlick({ top: 100, bottom: 144, right: 300 }), { top: '148px', bottom: undefined, right: '90px' })
assert.deepEqual(await menueNachKlick({ top: 780, bottom: 824, right: 300 }), { top: undefined, bottom: '68px', right: '90px' })

await act(async () => wurzel.unmount())
console.log('ok merken-menue-lage')
