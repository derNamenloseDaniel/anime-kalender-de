/**
 * Zusicherung (Daniel, 22.12.2026: „warum kann ich hier kein gesehen bis markieren?“, Bright: Samurai Soul): Was der Antwortkasten als verfügbar nennt,
 * lässt sich bei Favoriten als gesehen eintragen, auch ohne Kalendertermin. Aufruf: `npm run check:logic`.
 */
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Antwort } from '../web/src/components/detail/antwort-typ.ts'
import { verfuegbareFolgen } from '../web/src/components/detail/verfuegbare-folgen.ts'

const speicher = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) } })
const { Fortschritt } = await import('../web/src/components/detail/fortschritt.tsx')

const film = (hatSynchro: boolean): Antwort => ({ art: 'film', hatSynchro, raus: 0, gesamt: 1, ohneWeg: false, imKino: false })
const filmDe = (kino?: boolean, stream?: boolean): Antwort => ({
  art: 'filmDe',
  kino: kino === undefined ? undefined : { datum: '2026-12-01', raus: kino },
  stream: stream === undefined ? undefined : { datum: '2026-12-20', raus: stream, anbieter: 'Netflix' },
})
assert.equal(verfuegbareFolgen(undefined), 0)
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 24, gesamt: 25 }), 24, 'fertig: was da ist')
assert.equal(verfuegbareFolgen({ art: 'fertig', gesamt: 12 }), 12, 'fertig ohne Zählung: Gesamtzahl')
assert.equal(verfuegbareFolgen({ art: 'teilweise', raus: 30, gesamt: 52, gesamtBelegt: true, restBelegt: false }), 30, 'teilweise: nur die deutschen')
assert.equal(verfuegbareFolgen({ art: 'teilweise', gesamt: 52, gesamtBelegt: true, restBelegt: false }), 0, 'teilweise ohne Zahl: nichts erfinden')
assert.equal(verfuegbareFolgen(film(true)), 1)
assert.equal(verfuegbareFolgen(film(false)), 0, 'Film ohne deutsche Fassung')
assert.equal(verfuegbareFolgen(filmDe(true, false)), 1, 'im Kino gelaufen')
assert.equal(verfuegbareFolgen(filmDe(undefined, true)), 1, 'im Stream')
assert.equal(verfuegbareFolgen(filmDe(false, false)), 0, 'erst angekündigt')
assert.equal(verfuegbareFolgen({ art: 'ohne', gesamt: 12 }), 0)

const zeige = (titel: { format: string; episodes?: number }, antwort: Antwort | undefined, events: unknown[] = []) =>
  renderToStaticMarkup(h(Fortschritt, { data: { events } as never, title: { id: 900201, ...titel } as never, antwort }))
const folge = (n: number) => ({ titleId: 900201, date: '2026-01-01', platform: 'crunchyroll', releaseType: 'weekly', episode: n })

const bright = zeige({ format: 'MOVIE', episodes: 1 }, film(true))
assert.ok(bright.includes('type="checkbox"') && bright.includes('Gesehen') && !bright.includes('checked'), `Film ohne Termin: Häkchen: ${bright}`)
assert.ok(zeige({ format: 'OVA', episodes: 1 }, { art: 'fertig', gesamt: 1 }).includes('type="checkbox"'), 'Einzelfolge: Häkchen')
assert.equal(zeige({ format: 'MOVIE', episodes: 1 }, film(false)), '', 'ohne deutsche Fassung kein Feld')
const serie = zeige({ format: 'TV', episodes: 24 }, { art: 'fertig', raus: 24, gesamt: 24 })
assert.ok(serie.includes('type="number"') && serie.includes('max="24"') && serie.includes('/ 24'), `fertige Serie ohne Termin: Zahlenfeld bis 24: ${serie}`)
assert.ok(zeige({ format: 'TV', episodes: 12 }, { art: 'fertig', raus: 1, gesamt: 12 }).includes('type="number"'), 'erste Folge einer Serie: Zahlenfeld, kein Häkchen')
assert.ok(zeige({ format: 'TV', episodes: 12 }, undefined, [folge(3)]).includes('/ 3'), 'Kalender allein genügt weiter')
speicher.set('gesehenBis', '{"900201":2}')
assert.ok(!zeige({ format: 'TV', episodes: 24 }, { art: 'fertig', raus: 24, gesamt: 24 }).includes(' neu'), 'Katalogtitel: 22 alte Folgen sind nicht „neu“')
assert.ok(zeige({ format: 'TV', episodes: 12 }, undefined, [folge(5)]).includes('3 neu'), 'Kalendertermine zählen weiter als neu')
speicher.set('gesehenBis', '{"900201":1}')
assert.ok(zeige({ format: 'MOVIE', episodes: 1 }, film(true)).includes('checked'), 'eingetragen: Häkchen gesetzt')
console.log('check-gesehen-feld: ok')
