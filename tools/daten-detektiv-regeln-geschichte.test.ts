/**
 * DD-61 (Issue 8043): Geschichte und Bestand widersprechen sich. Fixtures nach den Titeln aus dem Issue, Stand 24.12.2026; kein Zugriff auf `public/data`.
 */
import assert from 'node:assert/strict'
import type { GeschichteEintrag, PlatformId, StreamLink, Title } from '../shared/types.ts'
import { FRISCH_TAGE, geschichteGegenBestand } from './daten-detektiv/regeln-seite-geschichte.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { regelnSeite } from './daten-detektiv/seiten-liste.ts'

const HEUTE = '2026-12-24'
const beleg = { url: 'https://www.anime2you.de/x/', name: 'anime2you.de' }
const e = (art: GeschichteEintrag['art'], am: string, platform?: PlatformId, extra: Partial<GeschichteEintrag> = {}): GeschichteEintrag => ({ art, am, platform, beleg, ...extra })
const weg = (platform: PlatformId, dub?: boolean): StreamLink => ({ platform, url: `https://example.org/${platform}`, ...(dub === undefined ? {} : { dub }) })
const titel = (id: number, streams: StreamLink[] = []): Title => ({ id, slug: `t${id}`, titleDe: `Name ${id}`, streams, genres: [], keywords: [] }) as unknown as Title

interface Welt { titles?: Title[]; ohneSynchro?: Title[]; cartoons?: Title[] }
const lauf = (geschichten: Record<number, GeschichteEintrag[]>, welt: Welt) =>
  geschichteGegenBestand({ heute: HEUTE, titles: [], ohneSynchro: [], cartoons: [], geschichten, ...welt } as unknown as Bestand)
const keys = (r: ReturnType<typeof lauf>) => r.treffer.map((t) => t.schluessel)

// ---- die Titel aus dem Issue ----
{
  const r = lauf(
    {
      112300: [e('rueckkehr', '2026-12-10', 'primevideo', { kanal: 'Aniverse' }), e('rueckkehr', '2026-03-02', 'primevideo')],
      108759: [e('rueckkehr', '2026-12-18', 'netflix'), e('abgang', '2025-12-31', 'netflix')],
      114308: [e('rueckkehr', '2026-12-18', 'netflix')],
      100182: [e('rueckkehr', '2026-12-18', 'netflix')],
      101922: [e('rueckkehr', '2026-12-22', 'crunchyroll')],
      20763: [e('rueckkehr', '2026-01-20', 'primevideo'), e('rueckkehr', '2023-11-21', 'primevideo')],
    },
    {
      titles: [
        titel(112300),
        titel(108759, [weg('crunchyroll', true)]),
        titel(114308, [weg('netflix', false)]),
        titel(100182, [weg('netflix', true)]),
        titel(101922, [weg('crunchyroll')]),
        titel(20763),
      ],
    },
  )
  assert.equal(r.id, 'DD-61')
  assert.equal(r.geprueft, 6)
  /* 100182 hat einen deutschen Weg (Teilbeleg): darüber entscheidet die Nachmessung, nicht diese Regel. */
  assert.deepEqual(keys(r), ['112300|primevideo', '108759|netflix', '114308|netflix', '101922|crunchyroll'])
  assert.equal(r.hinweis, `1 ältere Einträge (über ${FRISCH_TAGE} Tage) ohne Weg, nur gezählt`, '20763: die Rückkehr ist 338 Tage alt')
  assert.match(r.treffer[0]!.text, /am 2026-12-10 bei Prime Video \(Aniverse\) auf Deutsch/)
  assert.equal(r.treffer[0]!.ort, '/t/t112300/')
}

// ---- Altersgrenze ----
{
  const g = { 1: [e('rueckkehr', '2026-09-25', 'netflix')], 2: [e('lief', '2026-09-24', 'netflix')] }
  const r = lauf(g, { titles: [titel(1), titel(2)] })
  assert.deepEqual(keys(r), ['1|netflix'], '90 Tage melden, 91 nur zählen')
  assert.match(r.hinweis!, /^1 ältere/)
  assert.equal(lauf({ 1: g[1] }, { titles: [titel(1)] }).hinweis, undefined)
}

// ---- jüngster Eintrag je Anbieter ----
{
  const g = {
    1: [e('messung', '2026-12-23', 'netflix', { ton: 'Japanisch' }), e('abgang', '2026-11-01', 'netflix'), e('rueckkehr', '2026-12-01', 'netflix'), e('lief', '2026-12-02', 'crunchyroll'), e('disc', '2026-12-20'), e('lief', '2026-12-22')],
  }
  assert.deepEqual(keys(lauf(g, { titles: [titel(1)] })), ['1|netflix', '1|crunchyroll'], 'Reihenfolge der Liste zählt nicht, Disc und Messung sagen nichts')
  assert.deepEqual(keys(lauf(g, { titles: [titel(1, [weg('netflix', true), weg('crunchyroll', true)])] })), [], 'der ältere Abgang ist überholt')
}

// ---- widerlegt ----
{
  const g = { 1: [e('rueckkehr', '2026-12-21', 'primevideo'), e('messung', '2026-12-23', 'primevideo', { widerlegt: '2026-12-21' })] }
  assert.deepEqual(keys(lauf(g, { titles: [titel(1)] })), [])
  const anderer = { 1: [e('rueckkehr', '2026-12-21', 'primevideo'), e('messung', '2026-12-23', 'netflix', { widerlegt: '2026-12-21' })] }
  assert.deepEqual(keys(lauf(anderer, { titles: [titel(1)] })), ['1|primevideo'], 'nur die Messung desselben Anbieters widerlegt')
  const frueher = { 1: [e('rueckkehr', '2026-12-21', 'primevideo'), e('messung', '2026-12-23', 'primevideo', { widerlegt: '2026-12-01' })] }
  assert.deepEqual(keys(lauf(frueher, { titles: [titel(1)] })), ['1|primevideo'])
}

// ---- Abgang ----
{
  const g = (am: string, extra: Partial<GeschichteEintrag> = {}) => ({ 1: [e('abgang', am, 'primevideo', extra)] })
  const da = { titles: [titel(1, [weg('primevideo', true)])] }
  const r = lauf(g('2023-09-29', { etwa: true }), da)
  assert.deepEqual(keys(r), ['1|primevideo'], 'auch ein alter Abgang meldet')
  assert.match(r.treffer[0]!.text, /seit etwa 2023-09-29 weg.*weiter deutschen Ton/)
  assert.deepEqual(keys(lauf(g('2026-12-23'), da)), ['1|primevideo'])
  assert.deepEqual(keys(lauf(g(HEUTE, { etwa: true }), da)), [], 'am gerechneten Tag noch nicht')
  assert.deepEqual(keys(lauf(g('2026-12-31'), da)), [], 'angekündigter Abgang')
  assert.deepEqual(keys(lauf(g('2026-12-01'), { titles: [titel(1, [weg('primevideo', false)])] })), [], 'ohne Deutsch passt der Abgang')
  assert.deepEqual(keys(lauf(g('2026-12-01'), { titles: [titel(1, [weg('netflix', true)])] })), [], 'anderer Anbieter')
}

// ---- Rückkehr angekündigt, Titel außerhalb des Hauptbestands, unbekannter Titel ----
{
  assert.deepEqual(keys(lauf({ 1: [e('rueckkehr', '2026-12-25', 'netflix')] }, { titles: [titel(1)] })), [])
  assert.deepEqual(keys(lauf({ 1: [e('rueckkehr', HEUTE, 'netflix')] }, { titles: [titel(1)] })), ['1|netflix'])
  assert.deepEqual(keys(lauf({ 1: [e('rueckkehr', HEUTE, 'netflix')] }, { ohneSynchro: [titel(1)] })), ['1|netflix'])
  assert.deepEqual(keys(lauf({ 1: [e('rueckkehr', HEUTE, 'netflix')] }, { cartoons: [titel(1)] })), ['1|netflix'])
  assert.equal(lauf({ 9: [e('rueckkehr', HEUTE, 'netflix')] }, { titles: [titel(1)] }).geprueft, 0)
}


// ---- gleicher Tag: der zuerst geführte Eintrag zählt; Texte ----
{
  const g = { 1: [e('rueckkehr', '2026-12-01', 'netflix'), e('abgang', '2026-12-01', 'netflix')] }
  const r = lauf(g, { titles: [titel(1)] })
  assert.deepEqual(keys(r), ['1|netflix'])
  assert.match(r.treffer[0]!.text, /^Name 1.*: Die Geschichte sagt „am 2026-12-01 bei Netflix auf Deutsch“/)
  assert.equal(r.name, 'Geschichte widerspricht dem Bestand')
  assert.match(r.folge, /^Panel erzählt/)
  const weg_ = lauf({ 1: [e('abgang', '2026-12-01', 'netflix')] }, { titles: [titel(1, [weg('netflix', true)])] })
  assert.match(weg_.treffer[0]!.text, /^Name 1.*: Die Geschichte sagt „bei Netflix seit 2026-12-01 weg“/)
}

// ---- dasselbe Angebot: Kanäle ----
{
  const prime = (extra: Partial<StreamLink>): StreamLink => ({ ...weg('primevideo', true), ...extra })
  /* 8277, 13161, 16592: Abgang aus dem Prime-Abo, Deutsch heute nur über Kanäle. */
  const g = { 8277: [e('abgang', '2023-09-29', 'primevideo', { etwa: true })], 13161: [e('abgang', '2023-09-29', 'primevideo', { etwa: true })], 16592: [e('abgang', '2025-05-04', 'primevideo', { etwa: true })] }
  const titles = [titel(8277, [prime({ kanaele: ['ADN', 'aniverse'] })]), titel(13161, [prime({ kanaele: ['ADN', 'aniverse'] })]), titel(16592, [prime({ kanal: 'aniverse' })])]
  assert.deepEqual(keys(lauf(g, { titles })), [])
  assert.deepEqual(keys(lauf(g, { titles: [titel(8277, [prime({ kanaele: ['ADN'], imPrimeAbo: true })])] })), ['8277|primevideo'], 'auch im Prime-Abo selbst: Widerspruch')
  assert.deepEqual(keys(lauf(g, { titles: [titel(8277, [prime({ kanaele: [] })])] })), ['8277|primevideo'], 'ohne Kanal')

  const abgang = { 1: [e('abgang', '2026-12-01', 'primevideo', { kanal: 'Aniverse' })] }
  assert.deepEqual(keys(lauf(abgang, { titles: [titel(1, [prime({ kanal: 'aniverse' })])] })), ['1|primevideo'], 'Schreibweise egal')
  assert.deepEqual(keys(lauf(abgang, { titles: [titel(1, [prime({ kanaele: ['ANIVERSE'] })])] })), ['1|primevideo'], 'auch am Weg')
  assert.deepEqual(keys(lauf(abgang, { titles: [titel(1, [prime({ kanaele: ['ADN', 'aniverse'] })])] })), ['1|primevideo'])
  assert.deepEqual(keys(lauf(abgang, { titles: [titel(1, [prime({ kanal: 'ADN' })])] })), [], 'anderer Kanal')
  assert.deepEqual(keys(lauf(abgang, { titles: [titel(1, [prime({ imPrimeAbo: true })])] })), [], 'das Prime-Abo ist nicht der Kanal')

  /* 112300: zurück bei aniverse, ein Prime-Weg ohne diesen Kanal belegt das nicht. */
  const zurueck = { 112300: [e('rueckkehr', '2026-12-10', 'primevideo', { kanal: 'Aniverse' })] }
  assert.deepEqual(keys(lauf(zurueck, { titles: [titel(112300, [prime({})])] })), ['112300|primevideo'])
  assert.deepEqual(keys(lauf(zurueck, { titles: [titel(112300, [prime({ kanal: 'aniverse' })])] })), [])
  /* Ohne Kanal in der Geschichte genügt jeder Weg des Anbieters. */
  assert.deepEqual(keys(lauf({ 1: [e('rueckkehr', '2026-12-10', 'primevideo')] }, { titles: [titel(1, [prime({ kanal: 'aniverse' })])] })), [])
  assert.deepEqual(keys(lauf({ 1: [e('lief', '2026-12-10', 'primevideo')] }, { titles: [titel(1, [prime({ kanaele: ['ADN'] })])] })), [])
}

// ---- läuft im täglichen Lauf ----
const leer = { heute: HEUTE, titles: [], ohneSynchro: [], cartoons: [], releases: [], events: [], franchises: {}, news: [] }
assert.ok(regelnSeite(leer as unknown as Bestand).some((r) => r.id === 'DD-61'))

console.log('ok daten-detektiv-regeln-geschichte')
