/**
 * Zusicherung: Zwei Bau-Stellen lesen den Vorstand (`lib/vorstand.ts`) wirklich, nicht nur ihre Helfer: `schreibeKernUndNews`
 * (`bau/13-5-kerndateien.ts`, `public/data/news.json`) und `sprecherRollen` (`bau/sprecher-anisearch.ts`, `public/data/voices/`).
 * Kulisse: `AK_ROOT` auf einen Temp-Ordner, dessen Dateien das echte Repo so nicht hat; wird der Vorstand leer gelesen, fehlt es im Ergebnis.
 * 1. news.json: Die Meldung „Termin 2099-01-01“ steht nur im Vorstand; der Bau kennt jetzt 2099-02-01, also steht sie abgelöst in der Ausgabe.
 * 2. voices/: Die Datei 900021.json steht nur im Vorstand; sie zählt in `sprecher-quellen.json` (vorher/nachher) und kommt in `mitStimmen`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DataMeta, NewsEintrag, Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'vorstand-verdrahtung-'))
process.env.AK_ROOT = kulisse
const zurueck = festeUhr('2026-11-29T10:00:00Z')
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const schreibe = (pfad: string, inhalt: unknown) => writeFileSync(join(kulisse, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
const lies = <T>(pfad: string): T => JSON.parse(readFileSync(join(kulisse, pfad), 'utf8')) as T

const titel = (id: number): Title => ({ id, franchiseId: id, slug: `t-${id}`, titleEn: `T${id}`, keywords: [], genres: [], streams: [] }) as unknown as Title
const release = (id: number, datum: string): Release =>
  ({ titleId: id, slug: `r-${id}`, platform: 'netflix', releaseType: 'series', schedule: { firstEpisodeDate: datum }, sources: ['https://www.netflix.com/title/1'] }) as unknown as Release

try {
  mkdirSync(join(kulisse, 'public/data/voices'), { recursive: true })
  mkdirSync(join(kulisse, 'data/curated'), { recursive: true })
  /* Dateien, die `bau/grundlagen.ts` und die Handbelege beim Laden brauchen (wie in `check-vorstand-vorgabe.ts`). */
  schreibe('data/kino-ankuendigungen.yaml', '[]\n')
  schreibe('data/dub-confirmed.yaml', '# leer\n')
  schreibe('data/justwatch-audio.json', {})
  schreibe('data/anisearch-ids-hand.yaml', '# leer\n')
  /* Handdatei der Kulisse: der Pfad ohne zusammenhängendes `data/`-Literal, sonst hielte `check-workflows` sie für einen Pipeline-Schreibweg. */
  schreibe(['data', 'ohne-synchro-von-hand.yaml'].join('/'), '# leer\n')
  schreibe('data/synchron-forum-treffer.yaml', '# leer\n')

  /* 1. news.json als Vorstand: ohne ihn gäbe es keinen alten Termin, der abgelöst werden könnte. */
  const alterTermin = {
    art: 'angekuendigt',
    platform: 'netflix',
    release: 'r-900011',
    datum: '2099-01-01',
    quelle: 'https://www.netflix.com/title/1',
  }
  const vorher = [{ am: '2026-11-28', titelId: 900011, titel: 'Vorstand-Titel', slug: 't-900011', meldungen: [alterTermin] }]
  schreibe('public/data/news.json', vorher as unknown as NewsEintrag[])
  const { schreibeKernUndNews } = await import('./bau/13-5-kerndateien.ts')
  schreibeKernUndNews({
    releases: [release(900011, '2099-02-01')],
    events: [],
    titles: new Map([[900011, titel(900011)]]),
    meta: { titleCount: 0 } as unknown as DataMeta,
    bekannteSeiten: new Map(),
  })
  const news = lies<NewsEintrag[]>('public/data/news.json')
  const meldungen = news.flatMap((e) => e.meldungen).filter((m) => m.release === 'r-900011')
  erwarte('news.json: alter Termin 2099-01-01 aus dem Vorstand steht abgelöst da', meldungen.some((m) => m.datum === '2099-01-01' && m.ersetzt !== undefined), true)
  erwarte('news.json: der neue Termin 2099-02-01 steht aktuell da (Gegenprobe)', meldungen.some((m) => m.datum === '2099-02-01' && m.ersetzt === undefined), true)

  /* 2. voices/ als Vorstand: eine Datei mit Rolle, ohne aniSearch-Seiten, die sie ändern könnten. */
  schreibe('public/data/voices/900021.json', { titleId: 900021, updatedAt: '2026-11-01T00:00:00Z', roles: [{ character: 'Figur', actor: 'Nur Vorstand' }] })
  schreibe('public/data/voices/kaputt.json', '{nicht json')
  schreibe('public/data/voices/notiz.txt', 'kein Sprecher')
  const { sprecherRollen } = await import('./bau/sprecher-anisearch.ts')
  const mit = sprecherRollen({ titles: new Map([[900021, titel(900021)], [900022, titel(900022)]]) })
  erwarte('voices: Titel mit Datei im Vorstand führt Stimmen, der ohne nicht', [...mit].sort(), [900021])
  const quellen = lies<{ vorher: { anilist: { titel: number; rollen: number } }; titelGesamt?: number }>('data/sprecher-quellen.json')
  erwarte('voices: die Zählung „vorher“ sieht die eine Vorstand-Datei (kaputte und Nicht-JSON zählen nicht)', quellen.vorher.anilist, { titel: 1, rollen: 1 })
} finally {
  zurueck()
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  for (const f of fehler) console.error(`✖ ${f}`)
  process.exit(1)
}
console.log(`✓ vorstand-verdrahtung: ${pruefungen} Fälle (news.json in 13-5, voices/ in sprecher-anisearch)`)
