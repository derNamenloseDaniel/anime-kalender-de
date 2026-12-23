/**
 * Der Reiter „Verpasst?“, gerendert: Bereiche in Daniels Reihenfolge, leerer Zustand, leeres „gesehen bis“. `SeitenAnsicht` lädt unter Node nicht
 * (`import.meta.env` in Nachbaransichten); dass `#/verpasst` dort ankommt, zeigt der Lauf im Browser (`tools/ansicht-bild.mjs`).
 */
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { PlatformId, ReleaseEvent, ReleaseType, Title } from '../shared/types.ts'

festeUhr('2026-12-07T17:00:00Z') // 18:00 in Berlin
const speicher = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.window = { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} }
g.localStorage = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) }

await import('../web/src/lib/i18n-spaet.ts')
const { VerpasstView } = await import('../web/src/components/verpasst/VerpasstView.tsx')

let n = 0
const t = (titleId: number, date: string, platform: PlatformId, extra: Partial<ReleaseEvent> = {}): ReleaseEvent => ({
  id: `a${++n}`,
  releaseSlug: `r${titleId}`,
  titleId,
  date,
  platform,
  releaseType: (extra.releaseType ?? 'weekly') as ReleaseType,
  name: `Titel ${titleId}`,
  ...extra,
})
const titel = (id: number, titleDe: string, episodes?: number) => ({ id, titleDe, episodes }) as Title
const events = [
  t(900101, '2026-12-05', 'crunchyroll', { episode: 1 }),
  t(900102, '2026-11-30', 'crunchyroll', { episode: 7 }), t(900102, '2026-12-07', 'crunchyroll', { episode: 8, time: '17:30' }),
  t(900103, '2026-11-20', 'kino', { releaseType: 'movie' }),
  t(900104, '2026-12-03', 'tv', { episode: 2, sender: 'TOGGO plus' }),
  t(900105, '2026-12-07', 'crunchyroll', { episode: 1, time: '19:00' }),
  t(900106, '2026-12-01', 'disneyplus', { releaseType: 'movie' }),
  t(900107, '2025-11-28', 'crunchyroll', { episode: 2 }),
  t(900108, '2026-12-06', 'crunchyroll', { episode: 1, time: '23:30' }),
]
const titles = [titel(900101, 'Ein Neuer', 12), titel(900102, 'Zwei Termine', 8), titel(900103, 'Ein Kinofilm'), titel(900104, 'Im Fernsehen'), titel(900105, 'Heute Abend'), titel(900106, 'Ein Streamfilm'), titel(900107, 'Vom Vorjahr'), titel(900108, 'Von Gestern')]
const data = { events, titles, titleById: new Map(titles.map((x) => [x.id, x])), releasesByTitle: new Map() }

function zeige(favoriten: number[]): string {
  return renderToStaticMarkup(h(VerpasstView, { data: data as never, favorites: new Set(favoriten), oeffne() {} }))
}

{
  const html = zeige([900101, 900102, 900103, 900104, 900105, 900106, 900108])
  const reihenfolge = ['Folge verpasst?', 'Favoriten', 'Ein Termin verpasst', 'Ein Neuer', 'Mehrere Termine verpasst', 'Zwei Termine', 'Im Kino', 'Ein Kinofilm', 'Nur auf Disc oder im TV', 'Im Fernsehen']
  let ab = 0
  for (const text of reihenfolge) {
    const stelle = html.indexOf(text, ab)
    assert.ok(stelle >= 0, `„${text}“ fehlt oder steht vor dem vorigen: ${html}`)
    ab = stelle + text.length
  }
  assert.ok(html.includes('Folge 1 · am 05.12.'), 'leeres „gesehen bis“: Folge 1 steht da')
  assert.ok(html.includes('Folgen 7–8 · seit 30.11.'), 'zwei Termine')
  assert.ok(html.includes('Kinostart 20.11.'), 'Kino')
  /* Marke (15.12.2026): Anzahl groß, „verpasst“ im Wort, Bezug mit Vorlesetext; Film, Kino und Fernsehen ohne Zahl. */
  const marke = (name: string) => html.split('<li').slice(1).find((k) => k.includes(name)) ?? ''
  assert.ok(marke('Ein Neuer').includes('>Folge verpasst<') && marke('Ein Neuer').includes('1 von 1 bisher erschienenen Folgen verpasst') && marke('Ein Neuer').includes('>von 1 erschienenen<') && !marke('Ein Neuer').includes('von 12') && marke('Ein Neuer').includes('data-stufe="4"'), 'laufende Staffel, 12 geplant, 1 erschienen: Bezug = erschienene, nie die geplante Zahl')
  assert.ok(marke('Zwei Termine').includes('>2<') && marke('Zwei Termine').includes('>Folgen verpasst<') && marke('Zwei Termine').includes('2 von 8 Folgen verpasst') && marke('Zwei Termine').includes('>von 8<'), 'komplett erschienen (8 von 8): Bezug = Gesamtzahl des Titels')
  assert.ok(marke('Zwei Termine').includes('data-stufe="2"') && marke('Zwei Termine').includes('bg-ak-anteil-2'), '2 von 8 = 25 %: Stufe 2')
  for (const name of ['Ein Kinofilm', 'Ein Streamfilm', 'Im Fernsehen']) assert.ok(!marke(name).includes('data-stufe'), `${name}: keine Marke`)
  assert.ok(html.includes('Film · am 01.12.') && !html.includes('Folge 1 · am 01.12.'), 'Film im Stream heißt Film, nicht Folge 1')
  assert.ok(html.includes('Folge 2 · am 03.12.') && html.includes('TOGGO plus'), 'Fernsehen mit Sender')
  assert.ok(!html.includes('Heute Abend'), 'heute 19:00 ist um 18:00 noch nicht erschienen')
  assert.equal((html.match(/als gesehen eintragen/g) ?? []).length, 6, 'je Eintrag ein Knopf „Gesehen“')
  /* Kalendertag statt 24-h-Fenster (14.12.2026; jetzt 07.12. 18:00): „Zwei Termine“ (heute 17:30) trägt „Heute“, „Von Gestern“ (06.12. 23:30, über 18 h her) „Gestern“,
     „Ein Neuer“ (05.12.) bekommt nichts. */
  const karten = html.split('<li').slice(1)
  const karte = (name: string) => karten.find((k) => k.includes(name)) ?? ''
  const heuteKarte = karte('Zwei Termine')
  const gesternKarte = karte('Von Gestern')
  const alteKarte = karte('Ein Neuer')
  assert.ok(heuteKarte.startsWith(' data-tag="heute"'), `heute: Kennzeichen am Eintrag: ${heuteKarte.slice(0, 200)}`)
  assert.ok(heuteKarte.includes('border-ak-verpasst-heute ring-2 ring-ak-verpasst-heute'), 'heute: kräftiger Rand und Ring 2 px')
  assert.ok(heuteKarte.includes('bg-ak-verpasst-heute text-ak-auf-verpasst-heute') && heuteKarte.includes('>Heute</span>'), 'heute: gefüllter Reiter „Heute“')
  assert.ok(gesternKarte.startsWith(' data-tag="gestern"'), `gestern: Kennzeichen am Eintrag: ${gesternKarte.slice(0, 200)}`)
  assert.ok(gesternKarte.includes('border-ak-verpasst-gestern') && !gesternKarte.includes('ring-'), 'gestern: zurückgenommener Rand ohne Ring')
  assert.ok(gesternKarte.includes('text-ak-verpasst-gestern-text') && gesternKarte.includes('>Gestern</span>'), 'gestern: umrandeter Reiter „Gestern“')
  assert.ok(!gesternKarte.includes('>Heute<') && !heuteKarte.includes('>Gestern<'), 'jede Karte nur ihren eigenen Reiter')
  assert.ok(heuteKarte.includes('<span class="sr-only">Kürzlich verpasst:</span>') && gesternKarte.includes('<span class="sr-only">Kürzlich verpasst:</span>'), 'Vorlesetext ohne Stundenangabe')
  assert.ok(!html.includes('24 Stunden'), 'kein 24-h-Fenster mehr im Text')
  assert.equal(karten.filter((k) => k.includes('data-tag')).length, 2, 'nur diese zwei Karten tragen einen Tag')
  assert.equal(html.split('>Heute</span>').length - 1, 1, 'genau ein Reiter „Heute“')
  assert.equal(html.split('>Gestern</span>').length - 1, 1, 'genau ein Reiter „Gestern“')
  assert.ok(!alteKarte.includes('data-tag') && !alteKarte.includes('verpasst-heute') && !alteKarte.includes('verpasst-gestern') && !alteKarte.includes('Kürzlich verpasst'), 'vorgestern: kein Rand, kein Reiter, kein „Kürzlich verpasst“')
  assert.ok(html.includes('pt-3'), 'Platz für die Reiter oberhalb der Liste')
}
{
  speicher.set('gesehenBis', JSON.stringify({ 900101: 1, 900102: 8, 900103: 1, 900104: 2 }))
  assert.ok(zeige([900101, 900102, 900103, 900104]).includes('Du hast nichts verpasst.'), 'alles gesehen: leerer Zustand')
  assert.ok(zeige([]).includes('Markiere Titel mit dem Stern'), 'ohne Favoriten: Hinweis auf den Stern')
}
{
  /* „Schon im Katalog“ (23.12.2026): Black Clover, 170 Folgen bei Crunchyroll, einziger Termin eine Disc. Die Ansicht fragt das Panel, die Karte nennt kein Datum. */
  speicher.delete('gesehenBis')
  const clover = { ...titel(900110, 'Schwarzer Klee', 170), format: 'TV', streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/X', dub: true, dubRanges: [{ from: 1, to: 170, dub: true }] }] } as Title
  const mitDisc = [...events, t(900110, '2026-08-07', 'disc', { releaseType: 'disc' })]
  const alle = [...titles, clover]
  const katalog = { events: mitDisc, titles: alle, titleById: new Map(alle.map((x) => [x.id, x])), releasesByTitle: new Map() }
  const karte = () => renderToStaticMarkup(h(VerpasstView, { data: katalog as never, favorites: new Set([900110]), oeffne() {} }))
  const beiNull = karte()
  assert.ok(beiNull.includes('Schon im Katalog') && !beiNull.includes('Nur auf Disc oder im TV'), `eigener Bereich, nicht Handel: ${beiNull}`)
  assert.ok(beiNull.includes('>Folgen 1–170<') && beiNull.includes('Crunchyroll') && !beiNull.includes('07.08.'), 'Spanne und Anbieter, kein Disc-Datum')
  speicher.set('gesehenBis', JSON.stringify({ 900110: 1 }))
  assert.ok(karte().includes('>Folgen 2–170<') && karte().includes('>169<'), 'bei 1 bleibt er stehen')
  speicher.set('gesehenBis', JSON.stringify({ 900110: 170 }))
  assert.ok(karte().includes('Du hast nichts verpasst.'), 'bei 170 ist er weg')
  speicher.delete('gesehenBis')

  /* Anbieter: Kauf nur, wenn es sonst keinen gibt; ein Weg ohne deutschen Ton oder ohne weitere Folgen zählt nicht. */
  const weg = (platform: string, extra: object) => ({ platform, url: 'https://x.de/', dub: true, dubRanges: [{ from: 1, to: 12, dub: true }], ...extra })
  const zeigeWege = (id: number, format: string, streams: object[], bis = 0, entfernteStreams: object[] = []) => {
    speicher.set('gesehenBis', JSON.stringify(bis ? { [id]: bis } : {}))
    const werk = { ...titel(id, `Werk ${id}`, format === 'MOVIE' ? 1 : 12), format, streams, entfernteStreams } as unknown as Title
    const data2 = { events: [t(id, '2026-08-07', 'disc', { releaseType: 'disc' })], titles: [werk], titleById: new Map([[id, werk]]), releasesByTitle: new Map() }
    return renderToStaticMarkup(h(VerpasstView, { data: data2 as never, favorites: new Set([id]), oeffne() {} }))
  }
  const beide = zeigeWege(900111, 'TV', [weg('netflix', { zugang: 'abo' }), weg('primevideo', { zugang: 'kauf' }), weg('adn', { dub: false, dubRanges: undefined })])
  assert.ok(beide.includes('Netflix') && !beide.includes('Prime Video') && !beide.includes('ADN'), `Abo vor Kauf, nur deutscher Ton: ${beide}`)
  assert.ok(zeigeWege(900112, 'TV', [weg('primevideo', { zugang: 'kauf' })]).includes('Prime Video'), 'nur Kauf: dann steht er da')
  const teil = zeigeWege(900113, 'TV', [weg('netflix', { dubRanges: [{ from: 1, to: 6, dub: true }] }), weg('crunchyroll', {})], 6)
  assert.ok(teil.includes('>Folgen 7–12<') && teil.includes('Crunchyroll') && !teil.includes('Netflix'), `nur Anbieter mit weiteren Folgen: ${teil}`)
  /* „Nur auf Disc oder im TV“: weg, sobald es einen deutschen Stream gibt oder gab. */
  const nurDisc = zeigeWege(900115, 'TV', [weg('netflix', { dub: false, dubRanges: undefined })])
  assert.ok(nurDisc.includes('Nur auf Disc oder im TV'), `Stream ohne deutschen Ton zählt nicht: ${nurDisc}`)
  assert.ok(zeigeWege(900116, 'TV', [], 0, [weg('joyn', { entferntAm: '2026-01-01' })]).includes('Du hast nichts verpasst.'), 'früher im Stream: nicht mehr hier')
  assert.ok(zeigeWege(900117, 'TV', [], 0, [weg('joyn', { dub: false, dubRanges: undefined, entferntAm: '2026-01-01' })]).includes('Nur auf Disc oder im TV'), 'früherer Stream ohne Deutsch zählt nicht')
  const film = zeigeWege(900114, 'MOVIE', [weg('netflix', { dubRanges: undefined })])
  assert.ok(film.includes('Schon im Katalog') && film.includes('>Film<') && !film.includes('data-stufe'), `Film ohne Zahl: ${film}`)
  speicher.delete('gesehenBis')
}
{
  /* Jahreszahl: im laufenden Jahr weggelassen, sonst angezeigt (`jahr` aus dem heutigen Tag). */
  speicher.delete('gesehenBis')
  const html = zeige([900101, 900107])
  assert.ok(html.includes('Folge 1 · am 05.12.</span>'), `laufendes Jahr ohne Jahreszahl: ${html}`)
  assert.ok(html.includes('Folge 2 · am 28.11.2025</span>'), 'Vorjahr mit Jahreszahl')
}
{
  /* Marke einzeln (15.12.2026): Stufe, Balkenbreite in Prozent (mindestens 6, damit ein Rest sichtbar bleibt), Bezug im Vorlesetext, ohne Bezug kein Balken. */
  const { VerpasstMarke } = await import('../web/src/components/verpasst/VerpasstMarke.tsx')
  const marke = (anzahl: number, gesamt: number | undefined, erschienen: number) => renderToStaticMarkup(h(VerpasstMarke, { anzahl, gesamt, erschienen }))
  const faelle: [string, string, number | undefined, number, number, string, number][] = [
    ['Stufe 1 (8 %)', '1', 12, 12, 1, 'bg-ak-anteil-1', 8],
    ['Stufe 2 (25 %)', '2', 12, 12, 3, 'bg-ak-anteil-2', 25],
    ['Stufe 3 (50 %)', '3', 12, 12, 6, 'bg-ak-anteil-3', 50],
    ['Stufe 4 (75 %)', '4', 12, 12, 9, 'bg-ak-anteil-4', 75],
    ['Mindestbreite 6 %', '1', 100, 100, 1, 'bg-ak-anteil-1', 6],
    ['mehr offen als Bezug: Balken voll', '4', undefined, 5, 7, 'bg-ak-anteil-4', 100],
  ]
  for (const [name, stufe, gesamt, erschienen, anzahl, klasse, prozent] of faelle) {
    const html = marke(anzahl, gesamt, erschienen)
    assert.ok(html.includes(`data-stufe="${stufe}"`) && html.includes(klasse) && html.includes(`text-ak-anteil-${stufe}`), `${name}: Stufe und Farbklassen: ${html}`)
    assert.ok(html.includes(`data-anteil="${prozent}"`) && html.includes(`width:${prozent}%`), `${name}: Balkenbreite ${prozent} %: ${html}`)
  }
  assert.ok(marke(11, 24, 24).includes('11 von 24 Folgen verpasst') && marke(11, 24, 24).includes('von 24<'), 'komplett erschienen: Gesamtzahl im Vorlesetext und sichtbar')
  assert.ok(marke(1, 13, 7).includes('1 von 7 bisher erschienenen Folgen verpasst') && marke(1, 13, 7).includes('von 7 erschienenen<') && marke(1, 13, 7).includes('data-anteil="14"'), 'laufend, 13 geplant: 7 erschienene, Balken 1/7')
  assert.ok(marke(3, undefined, 5).includes('3 von 5 bisher erschienenen Folgen verpasst') && marke(3, undefined, 5).includes('von 5 erschienenen<'), 'Bezug erschienene Folgen')
  const ohne = marke(3, undefined, 0)
  assert.ok(!ohne.includes('data-stufe') && !ohne.includes('data-anteil') && !ohne.includes('bg-ak-anteil') && ohne.includes('text-ak-text') && ohne.includes('3 Folgen verpasst'), `ohne Bezug: Zahl, keine Stufe, kein Balken: ${ohne}`)
  assert.ok(marke(1, undefined, 0).includes('1 Folge verpasst') && !marke(1, undefined, 0).includes('Folgen verpasst'), 'Singular ohne Bezug')
}
console.log('check-verpasst-ansicht: ok')
