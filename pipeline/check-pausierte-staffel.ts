/**
 * Eine pausierte Staffel bekommt Folgenzahl und Ende aus aniSearch, wenn AniList nur die Folgen vor der Pause zählt (PSYREN, 02.01.2027: Der Kalender nannte
 * Folge 10 von 13 das Staffelfinale). Läuft durch die echte Phase `uebernehmeAnisearchUndDeutscheTitel`. Aufruf: npx tsx pipeline/check-pausierte-staffel.ts
 */
import assert from 'node:assert/strict'
import type { Title } from '../shared/types.ts'
import { uebernehmeAnisearchUndDeutscheTitel } from './bau/03-3-anisearch-und-titel.ts'

type Eingabe = Parameters<typeof uebernehmeAnisearchUndDeutscheTitel>[0]
const PSYREN = { status: 'Pausiert', released: '05.10.2026 - 28.03.2027', episodes: 13 }

/** Zweite Staffel daneben: Nur der Titel mit der Pause darf sich ändern. */
function lauf(aniSearch: Partial<typeof PSYREN> | undefined, aniList: Partial<Title> = {}): [number | undefined, string | undefined] {
  const title = { id: 1, titleDe: 'Psyren', episodes: 10, jpEnd: '2026-12-28', streams: [], ...aniList } as unknown as Title
  const daneben = { id: 2, titleDe: 'Daneben', episodes: 12, jpEnd: '2026-12-26', streams: [] } as unknown as Title
  const eintrag = (e: Partial<typeof PSYREN>) => ({ info: { episodes: e.episodes, languages: [{ language: 'Deutsch', status: 'Laufend', released: '26.10.2026 - ?' }, { language: 'Japanisch', status: e.status, released: e.released }] } })
  const anisearch = { ...(aniSearch ? { 1: eintrag({ ...PSYREN, ...aniSearch }) } : {}), 2: eintrag({ status: 'Laufend', released: '10.10.2026 - 28.03.2027', episodes: 24 }) }
  uebernehmeAnisearchUndDeutscheTitel({ handTitel: [], titles: new Map([[1, title], [2, daneben]]), anisearch: anisearch as unknown as Eingabe['anisearch'], tmdbTitles: {}, toteAdressen: new Set() })
  assert.deepEqual([daneben.episodes, daneben.jpEnd], [12, '2026-12-26'], 'laufende Staffel daneben bleibt bei AniList')
  return [title.episodes, title.jpEnd]
}

const log = console.log
console.log = () => undefined
try {
  assert.deepEqual(lauf({}), [13, '2027-03-28'], 'pausiert, mehr Folgen, späteres Ende: aniSearch gilt')
  const bleibt: [string, Partial<typeof PSYREN> | undefined, Partial<Title>?][] = [
    ['kein Eintrag bei aniSearch', undefined],
    ['nicht pausiert', { status: 'Abgeschlossen' }],
    ['gleich viele Folgen', { episodes: 10 }],
    ['weniger Folgen', { episodes: 9 }],
    ['Folgenzahl offen', { episodes: undefined }],
    ['Ende offen', { released: '05.10.2026 - ?' }],
    ['Ende am selben Tag', { released: '05.10.2026 - 28.12.2026' }],
    ['früheres Ende', { released: '05.10.2026 - 21.12.2026' }],
  ]
  for (const [name, aniSearch] of bleibt) assert.deepEqual(lauf(aniSearch), [10, '2026-12-28'], name)
  assert.deepEqual(lauf({}, { episodes: undefined }), [undefined, '2026-12-28'], 'AniList ohne Folgenzahl: bleibt offen, aniSearchs Schätzung zählt an anderer Stelle')
  assert.deepEqual(lauf({}, { jpEnd: undefined }), [10, undefined], 'AniList ohne Ende: bleibt')
} finally {
  console.log = log
}
console.log('check-pausierte-staffel: ok')
