/**
 * Die Regeln, nach denen westliche Filme auf die Prüflisten kommen (`lib/pruef-filme.ts`, `tools/pruef-bestand.mjs`): Reihenfolge, Obergrenze,
 * „laut JustWatch“, Wiedervorlage, geteilte Adresse, Rang gegen Hauptbestand und Cartoons. Feste Werte, kein Bestand; den Weg einer
 * Meldung bis zur Auslieferung fährt `check-pruefliste-filme-lauf.ts`.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { StreamLink, Title } from '../shared/types.ts'
import { FILME_HOECHSTENS, istNeuerFilm, leseFilme, ohneGeteilteAdressen, waehleFilme, type PruefFilm } from './lib/pruef-filme.ts'

process.env.PRUEFLISTE_ERWEITERT = '1'
const { ausgeblendet, eintragsInfo, rangVon } = await import('../tools/pruef-bestand.mjs')

const HEUTE = '2026-12-27'
const nf = (n: number, o: Partial<StreamLink> = {}): StreamLink => ({ platform: 'netflix', url: `https://www.netflix.com/title/${n}`, ...o })
const film = (id: number, jpStart: string | undefined, streams: StreamLink[], o: Partial<Title> = {}): PruefFilm =>
  ({ id: -100900000 - id, titleDe: `Film ${id}`, format: 'MOVIE', episodes: 1, jpStart, streams, westfilm: true, ...o }) as PruefFilm
const NIE = { erbeten: new Set<number>(), lautQuelle: () => false }
const ids = (filme: PruefFilm[]): number[] => filme.filter((t) => t.streams.length).map((t) => -100900000 - t.id)

/* Neu heißt: Start in den letzten 365 Tagen. */
assert.deepEqual([istNeuerFilm({ jpStart: '2025-12-27' }, HEUTE), istNeuerFilm({ jpStart: '2025-12-26' }, HEUTE), istNeuerFilm({}, HEUTE)], [true, false, false])

/* Neueste zuerst, der Rest wartet und ist gezählt; ein beantworteter Weg verbraucht keinen Platz. */
const reihe = [film(1, '2001-05-01', [nf(1)]), film(2, '2026-12-02', [nf(2)]), film(3, '2010-01-01', [nf(3)]), film(4, undefined, [nf(4)], { jpYear: 2005 }), film(5, '2026-12-20', [nf(5, { dub: true })])]
const zwei = waehleFilme(reihe, 'netflix', { ...NIE, hoechstens: 2 })
assert.deepEqual(ids(zwei.filme), [5, 2, 3])
assert.deepEqual(zwei.zahl, { beantwortet: 1, offen: 2, wartend: 2, lautQuelle: 0, ohneAdresse: 0 })
assert.deepEqual(ids(waehleFilme(reihe, 'netflix', { ...NIE, hoechstens: 3 }).filme), [5, 2, 3, 4], 'ein Platz mehr: der nächste rückt nach, das Jahr zählt ohne Starttag')
const viele = Array.from({ length: 152 }, (_, i) => film(i, '2020-01-01', [nf(1000 + i)]))
assert.deepEqual([FILME_HOECHSTENS, waehleFilme(viele, 'netflix', NIE).zahl.offen, waehleFilme(viele, 'netflix', NIE).zahl.wartend], [150, 150, 2])

/* Wiedervorlage: der Film kommt trotz voller Liste und trotz „laut JustWatch“. */
const erbeten = waehleFilme(reihe, 'netflix', { erbeten: new Set([-100900001]), lautQuelle: () => true, hoechstens: 0 })
assert.deepEqual(ids(erbeten.filme), [5, 1])
assert.deepEqual([erbeten.zahl.lautQuelle, erbeten.zahl.wartend], [3, 0])

/* Fremde Anbieter und Wege ohne Adresse stehen nicht auf der Liste; nur der eigene ohne Adresse zählt. */
const gemischt = waehleFilme([film(6, '2020-01-01', [nf(6, { url: '' }), { platform: 'disneyplus', url: 'https://www.disneyplus.com/browse/entity-6' }])], 'netflix', NIE)
assert.deepEqual([ids(gemischt.filme), gemischt.zahl.ohneAdresse, gemischt.zahl.offen], [[], 1, 0])

/* Eine Seite, die schon ein Titel führt (als Weg oder als gelesene Seite), gehört ihm. */
const gti = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.00000000-0000-4000-8000-000000000001'
const prime = (url: string): StreamLink => ({ platform: 'primevideo', url })
const andere = [{ streams: [nf(7)] }, { streams: [{ ...prime(gti), seite: 'https://www.amazon.de/gp/video/detail/B0GETEILT1' }] }]
const getrennt = ohneGeteilteAdressen([film(7, undefined, [nf(7), nf(8)]), film(8, undefined, [prime('https://www.amazon.de/dp/B0GETEILT1')]), film(9, undefined, [prime('')])], andere)
assert.deepEqual(getrennt.filme.map((t) => t.streams.map((s) => s.url)), [[nf(8).url], [], ['']])
assert.deepEqual(getrennt.geteilt.map((s) => s.platform), ['netflix', 'primevideo'])

/* Rang: Hauptbestand, neue Filme, Cartoons, ältere Filme. */
const rang = (t: object): number => rangVon(t, HEUTE)[0]
const [haupt, neu, cartoon, alt] = [{ id: 1, jpYear: 1990 }, film(1, '2026-01-01', []), { id: -5, cartoon: true, jpYear: 2026 }, film(2, '2020-01-01', [])].map(rang)
assert.ok(haupt! < neu! && neu! < cartoon! && cartoon! < alt!, `${haupt} ${neu} ${cartoon} ${alt}`)
assert.ok(rangVon(film(2, '2020-01-01', []), HEUTE, true)[0] < haupt!, 'ein fälliger Termin steht vor allem')

/* Quelle am Eintrag: nur der Anbieter selbst zählt, „Amazon Video“ ist der Kauf. */
const regeln = { erweitert: true, vertrauen: { 'film-justwatch': 'laut-justwatch' }, ausblenden: ['laut-justwatch'] }
const mitHinweis = (...anbieter: string[]): PruefFilm => film(1, undefined, [], { dubHinweis: { quelle: 'justwatch', anbieter } })
const angabe = (t: PruefFilm, plattform: string): unknown => eintragsInfo(t, plattform, {}, regeln)
assert.deepEqual(angabe(mitHinweis('Amazon Video', 'Prime Video'), 'primevideo'), { quelle: 'film-justwatch', vertrauen: 'laut-justwatch' })
assert.deepEqual(angabe(mitHinweis('Amazon Video'), 'primevideo'), { quelle: 'tmdb', vertrauen: 'ungeprueft' })
assert.deepEqual(angabe(mitHinweis('Disney+'), 'netflix'), { quelle: 'tmdb', vertrauen: 'ungeprueft' })
assert.equal(ausgeblendet(mitHinweis('Prime Video'), 'primevideo', {}, regeln), false, 'über Filme entscheidet `ladeFilme`, sonst fiele eine Wiedervorlage wieder heraus')

/* Fehlende und leere Datei sind ein Ausfall mit Warnung, kein stilles „keine Filme“. */
const wurzel = mkdtempSync(join(tmpdir(), 'pruef-filme-'))
const warnungen: string[] = []
const { warn } = console
console.warn = (z: string) => void warnungen.push(z)
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  assert.deepEqual(leseFilme(wurzel), [])
  writeFileSync(join(wurzel, 'public/data/animationsfilme.json'), '[]')
  assert.deepEqual(leseFilme(wurzel), [])
  assert.deepEqual(warnungen.map((z) => z.includes('⚠ WARNUNG') && z.includes('animationsfilme.json')), [true, true])
  writeFileSync(join(wurzel, 'public/data/animationsfilme.json'), JSON.stringify([{ id: -100900001, streams: [{ platform: 'youtube', url: 'https://www.youtube.com/watch?v=a' }, nf(1), { platform: 'primevideo', url: '' }] }]))
  assert.deepEqual(leseFilme(wurzel), [{ id: -100900001, streams: [nf(1), { platform: 'primevideo', url: '' }], episodes: 1, westfilm: true }], 'nur Anbieter mit Prüfliste')
  assert.equal(warnungen.length, 2)
} finally {
  console.warn = warn
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('✓ pruef-filme: Reihenfolge, Obergrenze, JustWatch, Wiedervorlage, geteilte Adresse, Rang, Ausfall')
