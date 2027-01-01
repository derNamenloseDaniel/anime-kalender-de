/**
 * Zusicherung (Daniel, 22.12.2026: „warum kann ich hier kein gesehen bis markieren?“, Bright: Samurai Soul): Was der Antwortkasten als verfügbar nennt,
 * lässt sich bei Favoriten als gesehen eintragen, auch ohne Kalendertermin. Aufruf: `npm run check:logic`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { act, createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Antwort } from '../web/src/components/detail/antwort-typ.ts'
import { ignoriereCss, installiereMiniDom, klicke, type MiniKnoten } from '../tools/mini-dom.ts'
ignoriereCss()
const { verfuegbareFolgen: folgen } = await import('../web/src/components/detail/verfuegbare-folgen.ts')
type Belege = Parameters<typeof folgen>[1]
const verfuegbareFolgen = (a: Antwort | undefined, belege: Partial<Record<'title' | 'releases', unknown>> = {}) => folgen(a, { heute: '2026-12-22', ...belege } as Belege)

const speicher = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) } })
const { Fortschritt } = await import('../web/src/components/detail/fortschritt.tsx')
const { UnterDerAntwort } = await import('../web/src/components/detail/unter-der-antwort.tsx')

const film = (hatSynchro: boolean): Antwort => ({ art: 'film', hatSynchro, raus: 0, gesamt: 1, ohneWeg: false, imKino: false })
const filmDe = (kino?: boolean, stream?: boolean): Antwort => ({
  art: 'filmDe',
  kino: kino === undefined ? undefined : { datum: '2026-12-01', raus: kino },
  stream: stream === undefined ? undefined : { datum: '2026-12-20', raus: stream, anbieter: 'Netflix' },
})
assert.equal(verfuegbareFolgen(undefined), 0)
/* „fertig“: `raus` ist die Zahl der Termine, nicht der Folgen (Prüfer, 22.12.2026). */
const wege = (...bereiche: [number, number, boolean?][]) => ({ title: { streams: [{ dub: true, dubRanges: bereiche.map(([from, to, dub = true]) => ({ from, to, dub })) }] } })
const release = (mehr: object, plan: object) => ({ releases: [{ releaseType: 'batch', ...mehr, schedule: { firstEpisodeDate: '2026-08-05', ...plan } }] })
const abwurf = { art: 'fertig', raus: 1, gesamt: 12 } as const
assert.equal(verfuegbareFolgen(abwurf), 12, 'ein Abwurf ohne Folgenzahl ist nicht „/ 1“ (Angel Beats!)')
assert.equal(verfuegbareFolgen(abwurf, release({}, { episodeCount: 1 })), 12, 'Abwurf mit Folgenzahl 1 (Death Parade)')
assert.equal(verfuegbareFolgen({ ...abwurf, raus: 3 }, release({ releaseType: 'disc' }, { episodeCount: 3 })), 12, 'Discbände sind keine Folgen (Bocchi)')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 57, gesamt: 220 }, release({}, { episodeCount: 57 })), 57, 'belegter Teilbestand bleibt (Naruto)')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 12, gesamt: 26 }, release({}, { episodeCount: 12, firstEpisodeNumber: 7 })), 18, 'Teilbestand ab Folge 7')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 5, gesamt: 26 }, release({}, { episodeCount: 9, episodeCountAssumed: true })), 26, 'angenommene Zahl begrenzt nicht')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 5, gesamt: 26 }, release({ sprache: 'omu' }, { episodeCount: 9 })), 26, 'Untertitel begrenzen nicht')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 5, gesamt: 26 }, release({}, { episodeCount: 9, firstEpisodeDate: '2027-01-01' })), 26, 'künftiger Start begrenzt nicht')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 51, gesamt: 170 }, { ...wege([1, 170]), ...release({}, { episodeCount: 51 }) }), 170, 'ein Weg mit allen Folgen schlägt den Abwurf (Black Clover)')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 24, gesamt: 13 }), 13, 'nie über die Gesamtzahl (Concrete Revolutio)')
assert.equal(verfuegbareFolgen({ art: 'fertig', raus: 28 }, wege([1, 100])), 100, 'ohne Gesamtzahl die höchste belegte Folge (Beyblade X)')
assert.equal(verfuegbareFolgen({ art: 'fertig', gesamt: 12 }), 12, 'fertig ohne Zählung: Gesamtzahl')
assert.equal(verfuegbareFolgen({ art: 'teilweise', raus: 30, gesamt: 52, gesamtBelegt: true, restBelegt: false }), 30, 'teilweise: nur die deutschen')
const teil = { art: 'teilweise', raus: 11, gesamt: 12, gesamtBelegt: true, restBelegt: false } as const
assert.equal(verfuegbareFolgen(teil, wege([2, 12])), 12, 'teilweise: Anzahl 11, höchste deutsche Folge 12 (Trinity Seven)')
assert.equal(verfuegbareFolgen(teil, wege([1, 11], [12, 12, false])), 11, 'ein Bereich ohne Deutsch zählt nicht')
assert.equal(verfuegbareFolgen(teil, { title: { watchLinks: [{ dubAbgeleitet: 'telekom-annahme', dubRanges: [{ from: 1, to: 12, dub: true }] }] } }), 11, 'eine Annahme ist kein Beleg')
assert.equal(verfuegbareFolgen(teil, { title: { watchLinks: [{ nurFolge: 12, dubRanges: [{ from: 12, to: 12, dub: true }] }] } }), 11, 'eine Vorschaufolge ist kein Angebot')
assert.equal(verfuegbareFolgen({ art: 'laeuft', raus: 7 } as never, wege([1, 13])), 7, 'laufend: bis zur letzten erschienenen')
assert.equal(verfuegbareFolgen({ art: 'teilweise', gesamt: 52, gesamtBelegt: true, restBelegt: false }), 0, 'teilweise ohne Zahl: nichts erfinden')
assert.equal(verfuegbareFolgen(film(true)), 1)
assert.equal(verfuegbareFolgen(film(false)), 0, 'Film ohne deutsche Fassung')
assert.equal(verfuegbareFolgen(filmDe(true, false)), 1, 'im Kino gelaufen')
assert.equal(verfuegbareFolgen(filmDe(undefined, true)), 1, 'im Stream')
assert.equal(verfuegbareFolgen(filmDe(false, false)), 0, 'erst angekündigt')
assert.equal(verfuegbareFolgen({ art: 'ohne', gesamt: 12 }), 0)

const zeige = (titel: { format: string; episodes?: number }, antwort: Antwort | undefined, events: unknown[] = []) =>
  renderToStaticMarkup(h(Fortschritt, { data: { events, releasesByTitle: new Map() } as never, title: { id: 900201, ...titel } as never, antwort }))
const folge = (n: number) => ({ titleId: 900201, date: '2026-01-01', platform: 'crunchyroll', releaseType: 'weekly', episode: n })

const bright = zeige({ format: 'MOVIE', episodes: 1 }, film(true))
assert.ok(bright.includes('type="checkbox"') && bright.includes('Gesehen') && !bright.includes('checked'), `Film ohne Termin: Häkchen: ${bright}`)
assert.ok(zeige({ format: 'OVA', episodes: 1 }, { art: 'fertig', gesamt: 1 }).includes('type="checkbox"'), 'Einzelfolge: Häkchen')
assert.equal(zeige({ format: 'MOVIE', episodes: 1 }, film(false)), '', 'ohne deutsche Fassung kein Feld')
const serie = zeige({ format: 'TV', episodes: 24 }, { art: 'fertig', raus: 24, gesamt: 24 })
assert.ok(serie.includes('type="number"') && serie.includes('max="24"') && serie.includes('/ 24'), `fertige Serie ohne Termin: Zahlenfeld bis 24: ${serie}`)
assert.ok(zeige({ format: 'TV', episodes: 12 }, { art: 'laeuft', raus: 1 } as never).includes('type="number"'), 'erste Folge einer Serie: Zahlenfeld, kein Häkchen')
assert.ok(zeige({ format: 'TV', episodes: 12 }, undefined, [folge(3)]).includes('/ 3'), 'Kalender allein genügt weiter')
speicher.set('gesehenBis', '{"900201":2}')
assert.ok(!zeige({ format: 'TV', episodes: 24 }, { art: 'fertig', raus: 24, gesamt: 24 }).includes(' neu'), 'Katalogtitel: 22 alte Folgen sind nicht „neu“')
assert.ok(zeige({ format: 'TV', episodes: 12 }, undefined, [folge(5)]).includes('3 neu'), 'Kalendertermine zählen weiter als neu')
speicher.set('gesehenBis', '{"900201":1}')
assert.ok(zeige({ format: 'MOVIE', episodes: 1 }, film(true)).includes('checked'), 'eingetragen: Häkchen gesetzt')
assert.ok(zeige({ format: 'MOVIE', episodes: 3 }, film(true)).includes('type="checkbox"'), 'Film mit abweichender Folgenzahl: trotzdem Häkchen')

/* Bedienung im Panel: Das Häkchen speichert, und beim Wechsel des Titels bleibt kein fremder Stand stehen. */
speicher.set('gesehenBis', '{"900201":7}')
const dom = installiereMiniDom({ setTimeout, clearTimeout, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as never, () => ({}))
const { createRoot } = await import('react-dom/client')
const wurzel = createRoot(dom.wurzel as unknown as Element)
const alle = (k: MiniKnoten): MiniKnoten[] => [k, ...k.childNodes.flatMap(alle)]
const eingabe = () => alle(dom.wurzel).find((k) => k.localName === 'input') as (MiniKnoten & { value?: string; checked?: boolean }) | undefined
const data = { events: [], releasesByTitle: new Map(), titleById: new Map() } as never
const oeffne = (id: number, format: string, antwort: Antwort, favoriten = [900201, 900202, 900203]) =>
  act(async () => wurzel.render(h(UnterDerAntwort, { data, title: { id, format, episodes: format === 'MOVIE' ? 1 : 24, streams: [{ platform: 'crunchyroll', dub: true }] } as never, antwort, favorites: new Set(favoriten), handlung: null, reihe: null, ruhe: 'alles' })))
const fertig24: Antwort = { art: 'fertig', raus: 24, gesamt: 24 }
await oeffne(900201, 'TV', fertig24)
assert.equal(String(eingabe()?.value), '7', 'Titel 1 zeigt seinen Stand')
/* „alle gesehen“ (Daniel, 31.12.2026): setzt auf die neueste Folge und ist danach gesperrt. */
const alleKnopf = () => alle(dom.wurzel).find((k) => k.localName === 'button' && k.textContent === 'alle gesehen')
assert.ok(alleKnopf() && !alleKnopf()!.hasAttribute('disabled'), 'bei 7 von 24 ist „alle gesehen“ klickbar')
await act(async () => klicke(dom.wurzel, alleKnopf()!))
assert.equal(JSON.parse(speicher.get('gesehenBis')!)['900201'], 24, '„alle gesehen“ speichert die neueste Folge')
assert.equal(String(eingabe()?.value), '24', 'und das Feld zeigt sie')
assert.ok(alleKnopf()!.hasAttribute('disabled'), 'bei 24 von 24 ist der Knopf gesperrt')
await oeffne(900202, 'TV', fertig24)
assert.ok(alleKnopf() && !alleKnopf()!.hasAttribute('disabled'), 'ohne Eintrag ist er klickbar')
assert.equal(String(eingabe()?.value ?? ''), '', 'Titel 2 ohne Eintrag bleibt leer')
await oeffne(900203, 'MOVIE', film(true))
assert.equal(alleKnopf(), undefined, 'neben dem Häkchen steht kein zweiter Knopf')
const haken = eingabe()!
haken.checked = true
await act(async () => klicke(dom.wurzel, haken))
assert.equal(JSON.parse(speicher.get('gesehenBis')!)['900203'], 1, 'das Häkchen wird gespeichert')
await oeffne(900203, 'MOVIE', film(true), [])
assert.equal(eingabe(), undefined, 'kein Favorit: kein Feld')
await act(async () => wurzel.unmount())
dom.entferne()
const koerper = readFileSync(new URL('../web/src/components/detail/panel-koerper.tsx', import.meta.url), 'utf8')
assert.match(koerper, /<UnterDerAntwort\s[^>]*?\bantwort=\{a\.antwort\}/, 'das Panel reicht die Antwort des Kastens weiter')
console.log('check-gesehen-feld: ok')
