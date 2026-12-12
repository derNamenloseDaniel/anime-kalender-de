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
const titel = (id: number, titleDe: string) => ({ id, titleDe }) as Title
const events = [
  t(900101, '2026-12-05', 'crunchyroll', { episode: 1 }),
  t(900102, '2026-11-30', 'crunchyroll', { episode: 7 }), t(900102, '2026-12-07', 'crunchyroll', { episode: 8, time: '17:30' }),
  t(900103, '2026-11-20', 'kino', { releaseType: 'movie' }),
  t(900104, '2026-12-03', 'tv', { episode: 2, sender: 'TOGGO plus' }),
  t(900105, '2026-12-07', 'crunchyroll', { episode: 1, time: '19:00' }),
  t(900106, '2026-12-01', 'disneyplus', { releaseType: 'movie' }),
  t(900107, '2025-11-28', 'crunchyroll', { episode: 2 }),
]
const titles = [titel(900101, 'Ein Neuer'), titel(900102, 'Zwei Termine'), titel(900103, 'Ein Kinofilm'), titel(900104, 'Im Fernsehen'), titel(900105, 'Heute Abend'), titel(900106, 'Ein Streamfilm'), titel(900107, 'Vom Vorjahr')]
const data = { events, titles, titleById: new Map(titles.map((x) => [x.id, x])) }

function zeige(favoriten: number[]): string {
  return renderToStaticMarkup(h(VerpasstView, { data: data as never, favorites: new Set(favoriten), oeffne() {} }))
}

{
  const html = zeige([900101, 900102, 900103, 900104, 900105, 900106])
  const reihenfolge = ['Verpasst?', 'Ein Termin verpasst', 'Ein Neuer', 'Mehrere Termine verpasst', 'Zwei Termine', 'Im Kino', 'Ein Kinofilm', 'Im Fernsehen und im Handel', 'Im Fernsehen']
  let ab = 0
  for (const text of reihenfolge) {
    const stelle = html.indexOf(text, ab)
    assert.ok(stelle >= 0, `„${text}“ fehlt oder steht vor dem vorigen: ${html}`)
    ab = stelle + text.length
  }
  assert.ok(html.includes('Folge 1 · am 05.12.'), 'leeres „gesehen bis“: Folge 1 steht da')
  assert.ok(html.includes('Folgen 7–8 · 2 Termine seit 30.11.'), 'zwei Termine')
  assert.ok(html.includes('Kinostart 20.11.'), 'Kino')
  assert.ok(html.includes('Film · am 01.12.') && !html.includes('Folge 1 · am 01.12.'), 'Film im Stream heißt Film, nicht Folge 1')
  assert.ok(html.includes('Folge 2 · am 03.12.') && html.includes('TOGGO plus'), 'Fernsehen mit Sender')
  assert.ok(!html.includes('Heute Abend'), 'heute 19:00 ist um 18:00 noch nicht erschienen')
  assert.equal((html.match(/als gesehen eintragen/g) ?? []).length, 5, 'je Eintrag ein Knopf „Gesehen“')
  /* Goldener Rand nur für „Zwei Termine“ (Folge 8 heute 17:30, jetzt 18:00); „Ein Neuer“ (05.12. ohne Uhrzeit) liegt über 24 h zurück. */
  const karten = html.split('<li').slice(1)
  const karte = (name: string) => karten.find((k) => k.includes(name)) ?? ''
  assert.ok(karte('Zwei Termine').startsWith(' data-frisch="1"'), `frisch: Kennzeichen am Eintrag: ${karte('Zwei Termine').slice(0, 200)}`)
  assert.ok(karte('Zwei Termine').includes('border-ak-favorit-rand ring-1 ring-ak-favorit-rand'), 'frisch: goldener Rand und Ring')
  assert.ok(karte('Zwei Termine').includes('<span class="sr-only">Neu in den letzten 24 Stunden:</span>'), 'frisch: Vorlesetext')
  assert.equal(karten.filter((k) => k.includes('data-frisch')).length, 1, 'nur eine Karte ist frisch')
  /* Reiter „Heute“ (11.12.2026): nur „Zwei Termine“, dessen jüngster Termin heute ist; „Ein Neuer“ (05.12.) bekommt keinen. */
  assert.ok(karte('Zwei Termine').includes('>Heute</span>'), 'Karte mit heutigem jüngstem Termin: Reiter „Heute“')
  assert.equal(html.split('>Heute</span>').length - 1, 1, 'genau ein Reiter')
  assert.ok(!karte('Ein Neuer').includes('>Heute<'), 'früher als heute: kein Reiter')
  assert.ok(!karte('Ein Neuer').includes('favorit-rand') && !karte('Ein Neuer').includes('sr-only'), 'nicht frisch: kein Goldrand, kein Vorlesetext')
}
{
  speicher.set('gesehenBis', JSON.stringify({ 900101: 1, 900102: 8, 900103: 1, 900104: 2 }))
  assert.ok(zeige([900101, 900102, 900103, 900104]).includes('Du hast nichts verpasst.'), 'alles gesehen: leerer Zustand')
  assert.ok(zeige([]).includes('Markiere Titel mit dem Stern'), 'ohne Favoriten: Hinweis auf den Stern')
}
{
  /* Jahreszahl: im laufenden Jahr weggelassen, sonst angezeigt (`jahr` aus dem heutigen Tag). */
  speicher.delete('gesehenBis')
  const html = zeige([900101, 900107])
  assert.ok(html.includes('Folge 1 · am 05.12.</span>'), `laufendes Jahr ohne Jahreszahl: ${html}`)
  assert.ok(html.includes('Folge 2 · am 28.11.2025</span>'), 'Vorjahr mit Jahreszahl')
}
console.log('check-verpasst-ansicht: ok')
