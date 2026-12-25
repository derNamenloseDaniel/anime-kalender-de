/**
 * Arbeitskopie der Zeitprobe (`tools/zeitprobe.mjs`): ein eigener Klon mit Ersatz-Cache. Der echte AniList-Cache liegt nur in Actions;
 * wo er fehlt, entsteht er aus dem ausgelieferten Bestand: die Titel wie bei `tools/bau-vergleich.mjs`, dazu ein Katalog aus
 * `ohne-synchro.json`. Ohne Katalog schriebe der Bau die Titel hinter dem Toggle nicht neu, und gerade dort warten die Termine,
 * die erst an ihrem Tag kippen (Abbruch am 01.01. und 01.02.2027, Titel 21731 und 18939).
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { saisonVon } from '../shared/saison.ts'
import { ANISEARCH_ID_BASIS, ersatzCacheInhalt, schreibeErsatzCache } from './bau-vergleich-daten.mjs'

const COVER_BASIS = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/'

/** AniLists Katalog führt nur eigene Kennungen: keine aniSearch-Zeilen, keine Cartoons (negativ). */
const vonAniList = (id) => id > 0 && id < ANISEARCH_ID_BASIS

/** Ein Katalogeintrag (`KatalogEintrag`, pipeline/lib/anilist.ts) aus einem ausgelieferten Titel. */
function eintragAus(t, start) {
  return {
    id: t.id,
    ...(t.malId ? { mal: t.malId } : {}),
    t: [t.titleRomaji ?? null, t.titleEn ?? null, t.titleNative ?? null],
    format: t.format ?? null,
    jahr: t.jpYear ?? null,
    folgen: t.episodes ?? null,
    start: start ?? null,
    status: t.jpStatus ?? (t.jpEnd ? 'FINISHED' : null),
    ...(t.land ? { land: t.land } : {}),
    genres: t.genres ?? [],
    score: t.score ?? null,
    cover: t.coverImage?.startsWith(COVER_BASIS) ? t.coverImage.slice(COVER_BASIS.length) : null,
  }
}

/** Der Ersatz-Katalog; `starts` nennt den japanischen Start der Titel aus dem Hauptbestand (`franchises.json`). */
export function ersatzKatalog({ ohneSynchro, titel, starts, geholtAm }) {
  const eintraege = [...ohneSynchro.map((t) => eintragAus(t, t.jpStart)), ...titel.map((t) => eintragAus(t, starts.get(t.id)))]
  return { geholtAm, eintraege: eintraege.filter((e) => vonAniList(e.id)).sort((a, b) => a.id - b.id) }
}

/**
 * AniList-Einträge der Titel hinter dem Toggle, die der echte Cache trotzdem führt, weil `pipeline/fetch.ts` sie abruft: aniSearch-Marke `d`, `p` oder `c`.
 * Ohne sie stünde ein Titel an seinem Starttag ohne Saison im Bestand, und die Probe meldete eine Lücke, die es im echten Bau nicht gibt.
 */
export function ersatzAbgerufene(ohneSynchro, marken) {
  const titel = ohneSynchro.filter((t) => vonAniList(t.id) && 'dpc'.includes(marken[t.id] ?? '-'))
  const { byId } = ersatzCacheInhalt({ titel, franchises: {}, entfernte: [], mitKatalog: true })
  for (const t of titel) {
    const [jahr, monat = null, tag = null] = (t.jpStart ?? '').split('-').map((x) => Number(x) || null)
    Object.assign(byId[t.id], { status: t.jpStatus ?? null, startDate: { year: jahr ?? t.jpYear ?? null, month: monat, day: tag }, season: monat ? saisonVon(t.jpStart).saison : null })
  }
  return byId
}

function schreibeErsatzKatalog(klon) {
  const cache = (datei) => join(klon, 'data/cache', datei)
  const lies = (pfad) => JSON.parse(readFileSync(join(klon, pfad)))
  const ohneSynchro = lies('public/data/ohne-synchro.json')
  const starts = new Map(Object.values(lies('public/data/franchises.json')).flat().map((g) => [g.id, g.jpStart]))
  const katalog = ersatzKatalog({ ohneSynchro, titel: lies('public/data/titles.json'), starts, geholtAm: lies('public/data/meta.json').generatedAt })
  writeFileSync(cache('anilist-katalog.json'), JSON.stringify(katalog))
  const abgerufene = ersatzAbgerufene(ohneSynchro, lies('data/anisearch-dubs.json'))
  writeFileSync(cache('anilist-by-id.json'), JSON.stringify({ ...abgerufene, ...lies('data/cache/anilist-by-id.json') }))
}

const gitIn = (ordner) => (...args) => execFileSync('git', ['-C', ordner, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })

/** Legt den Klon mit dem Stand `ref` von `wurzel` an und verlinkt `node_modules`; der Klon teilt nur die Git-Objekte. */
export function legeKlonAn(wurzel, klon, ref) {
  const sha = gitIn(wurzel)('rev-parse', ref).trim()
  gitIn(wurzel)('clone', '--quiet', '--shared', '--no-tags', '--no-checkout', wurzel, klon)
  gitIn(klon)('checkout', '--quiet', '--detach', sha)
  symlinkSync(join(wurzel, 'node_modules'), join(klon, 'node_modules'), 'junction')
  return sha
}

/** Setzt den Klon auf seinen Commit zurück und legt den Cache frisch hin: den echten aus `cache`, sonst den Ersatz. */
export function setzeZurueck(klon, cache) {
  const git = gitIn(klon)
  git('reset', '--hard', '--quiet')
  git('clean', '-fdxq', '-e', '/node_modules')
  const ziel = join(klon, 'data/cache')
  if (cache && existsSync(cache)) return cpSync(cache, ziel, { recursive: true })
  mkdirSync(ziel, { recursive: true })
  schreibeErsatzCache(ziel, git, 'HEAD', null)
  schreibeErsatzKatalog(klon)
}
