/**
 * Holt aniSearch-Einträge, die bei uns noch keinen Titel haben, als kompakte Datei `data/anisearch-eintraege.json` (Kennung → Eintrag).
 *
 * Anlass (Daniel, 06.10.2026): „aniSearch-Einträge vollständig als Titel, außer Hentai." Aus der Datei legt `bau/anisearch-titel.ts` Titel mit der
 * Kennung `10.000.000 + aniSearch-Kennung` an (mit Deutsch im Hauptbestand, sonst nur im Katalog hinter dem Schalter).
 *
 * **Reihenfolge der Abrufe:** erst die Einträge, bei denen aniSearch Deutsch nennt (vertont, geplant, abgebrochen — `data/anisearch-dub-ids.json`,
 * geschrieben vom Dub-Schritt), dann der Rest in aufsteigender Kennung (`/v1/anime/titles`). Zehn Kennungen je Abruf, alle 5 Sekunden, **nur mit Token**; `--limit` begrenzt die Zahl der Kennungen je Lauf (Standard 400).
 *
 * **Musikvideos, Werbespots und Sonstiges ohne Synchro und ohne deutschen Anbieter bleiben ebenfalls draußen** (`istUnnoetig`).
 * **Hentai bleibt draußen** (`lib/hentai.ts`: aniSearch Hauptgenre oder Schlagwort „Hentai", oder AniList-Genre „Hentai" zur selben MAL-Kennung). Alles Ausgelassene steht
 * mit Grund in `data/anisearch-eintraege-ausgelassen.json`, damit es nicht wieder geholt wird. „Keine Jugendfreigabe" sperrt nicht mehr, sie setzt nur den Vermerk `a18`. Cover und Bild-Adressen übernehmen wir nicht
 * (nicht zur Weitergabe freigegeben).
 *
 * Aufruf: `npx tsx pipeline/fetch-anisearch-eintraege.ts [--limit N]`
 */
import { existsSync, readFileSync } from 'node:fs'
import { log, readJson, sleep, warn, writeJson } from './lib/util.ts'
import { recordSource } from './lib/health.ts'
import { ladeAnisearchAbruf } from './lib/anisearch-verworfen.ts'
import { ANISEARCH_ID_BASIS } from './bau/anisearch-titel.ts'
import { AUSGELASSEN, istHentaiAniList, istHentaiAniSearch, type Ausgelassen, type AuslassGrund } from './lib/hentai.ts'
import { mediaByMalIds } from './lib/anilist.ts'

const LIMIT = Number(process.argv[process.argv.indexOf('--limit') + 1]) || 400
const GEHEIM = 'C:/code/ai/ai helper files/my_secrets.md'
const KOPF = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  accept: 'application/json',
}

interface Roh {
  id: number
  title: string
  title_native?: string | null
  type: string
  year?: number | null
  episodes?: number | null
  duration?: number | null
  aired_from?: string | null
  aired_to?: string | null
  external_ids?: { myanimelist?: number | null }
  genres?: { main?: string[]; tags?: string[] }
  studios?: { name: string }[]
  cover?: { nsfw?: number | null }
  synonyms?: string[] | null
  related?: { anime?: Record<string, string> } | null
  releases?: { de?: { title?: string; dubbed?: string; published_from?: string | null; publishers?: { name: string }[] }; en?: { title?: string } }
}

function token(): string | undefined {
  if (process.env.ANISEARCH_TOKEN) return process.env.ANISEARCH_TOKEN
  if (!existsSync(GEHEIM)) return undefined
  const block = readFileSync(GEHEIM, 'utf8').split(/\n## /).find((b) => /aniSearch-API-Token/i.test(b))
  return /([A-Za-z0-9_|.-]{24,})/.exec(block?.split('\n').find((z) => /^-\s*Wert\s*:/i.test(z)) ?? '')?.[1]
}

/** Deutsch bei aniSearch laut Eintrag (`?lang=de` liefert „Ja", „Abgebrochen", „Geplant"): dieselbe Antwort wie die Dub-Liste (404 von 404 gleich, 07.10.2026). */
export function dubKennzeichen(r: Pick<Roh, 'releases'>): 'd' | 'p' | 'c' | '-' {
  const d = r.releases?.de?.dubbed
  return d === 'Ja' || d === 'Yes' ? 'd' : d === 'Abgebrochen' || d === 'Canceled' ? 'c' : d === 'Geplant' || d === 'Planned' ? 'p' : '-'
}

/**
 * **Was wir nicht brauchen** (gemessen 08.10.2026 an 10.800 Einträgen): Musikvideos (0 mit Synchro) und Werbespots (CM: 0 mit Synchro, im Mittel eine Minute) immer; „Anderes“ (Pilotfilme, Kurzclips)
 * nur, wenn weder eine Synchro noch ein deutscher Anbieter dabei ist und die Laufzeit unter 20 Minuten liegt (längere sind OVA-artig; Daniel, 08.10.2026: Bikini Warriors). OVA, Film, Web und Bonus (dort stehen Extras wie „Angel Beats! Stairway to Heaven“) bleiben; „Unbekannt“ nur mit Jahr (ohne Jahr ist es ein leerer Platzhalter).
 */
export const istUnnoetig = (r: Roh): boolean =>
  /^(Musikvideo|Music Video|CM|Commercial)$/i.test(r.type) ||
  (/^(Unbekannt|Unknown)$/i.test(r.type) && !r.year) || (/^(Anderes|Other)$/i.test(r.type) && dubKennzeichen(r) === '-' && !r.releases?.de?.publishers?.length && (r.duration ?? 0) < 20)

/** Höchstens fünf Synonyme, je höchstens 80 Zeichen, ohne den Titel selbst: Belege für den Abgleich in `bau/werk-doppelt.ts` (10.10.2026). */
export const synonyme = (r: Pick<Roh, 'synonyms' | 'title'>): string[] =>
  [...new Set((r.synonyms ?? []).map((s) => s.trim()).filter((s) => s && s.length <= 80 && s !== r.title))].slice(0, 5)

/** Nur Prequel und Sequel als `{Kennung: Art}`; die übrigen Beziehungen (Nebengeschichte, Crossover …) braucht kein Abgleich. */
export function beziehungen(r: Pick<Roh, 'related'>): Record<string, string> | undefined {
  const raus = Object.fromEntries(Object.entries(r.related?.anime ?? {}).filter(([, art]) => art === 'Prequel' || art === 'Sequel'))
  return Object.keys(raus).length ? raus : undefined
}

/** „Keine Jugendfreigabe" bzw. 18er-Kennzeichen am Cover: kein Ausschluss, aber das Bild wird erst angesehen (`lib/ab18-bild.ts`). */
export const istAb18AniSearch = (r: Pick<Roh, 'cover' | 'genres'>): boolean => r.cover?.nsfw === 18 || (r.genres?.tags ?? []).includes('Keine Jugendfreigabe')

/** Warum ein neuer Eintrag draußen bleibt; `undefined`: er wird geführt. `anilistHentai` sind die MAL-Kennungen mit AniList-Genre „Hentai". */
export function auslassGrund(r: Roh, anilistHentai: ReadonlySet<number>): AuslassGrund | undefined {
  if (istHentaiAniSearch(r)) return 'hentai'
  const mal = r.external_ids?.myanimelist
  if (mal && anilistHentai.has(mal)) return 'hentai-anilist'
  return istUnnoetig(r) ? 'unnoetig' : undefined
}

/** Was AniList zu MAL-Kennungen sagt: welche es als Hentai führt und welche als `isAdult`. */
export type AnilistUrteil = { hentai: Set<number>; ab18: Set<number> }

/** AniList zu den MAL-Kennungen der Antwort; `undefined`, wenn AniList nicht antwortet (Nichtauskunft ist kein Befund). */
export async function anilistUrteilZu(rohe: Roh[], holeMedien = mediaByMalIds): Promise<AnilistUrteil | undefined> {
  const mals = rohe.flatMap((r) => (r.external_ids?.myanimelist && !istHentaiAniSearch(r) && !istUnnoetig(r) ? [r.external_ids.myanimelist] : []))
  try {
    const medien = [...(mals.length ? await holeMedien(mals, undefined, true) : [])]
    return { hentai: new Set(medien.filter(([, m]) => istHentaiAniList(m)).map(([mal]) => mal)), ab18: new Set(medien.filter(([, m]) => m.isAdult).map(([mal]) => mal)) }
  } catch (err) {
    warn(`AniList-Gegenprüfung auf Hentai nicht möglich (${(err as Error).message}); Einträge mit MAL-Kennung warten auf den nächsten Lauf`)
    return undefined
  }
}

/**
 * Sortiert die Antworten ein: neue Einträge in `eintraege` oder mit Grund in `ausgelassen`; ein vorhandener bekommt nur Synonyme und Beziehungen.
 * Ohne AniList-Auskunft bleibt ein Eintrag mit MAL-Kennung liegen (weder geführt noch ausgelassen): der nächste Lauf fragt wieder. Gibt die Zahl der verarbeiteten Antworten zurück.
 */
export function sortiereEin(rohe: Roh[], eintraege: Record<string, Record<string, unknown>>, ausgelassen: Ausgelassen, anilist: AnilistUrteil | undefined): number {
  let neu = 0
  for (const r of rohe) {
    const alt = eintraege[String(r.id)]
    const mal = r.external_ids?.myanimelist
    const grund = alt ? undefined : auslassGrund(r, anilist?.hentai ?? new Set())
    if (!alt && !grund && !anilist && mal) continue
    if (alt) Object.assign(alt, { syn: synonyme(r), ...(beziehungen(r) ? { rel: beziehungen(r) } : {}) })
    else if (grund) ausgelassen[String(r.id)] = { g: grund, ...(mal ? { mal } : {}) }
    else eintraege[String(r.id)] = { ...kompakt(r), ...(mal && anilist?.ab18.has(mal) ? { a18: 1 } : {}) }
    neu++
  }
  return neu
}

/** „207 hentai, 5 hentai-anilist, …" für das Protokoll. */
export function gruendeText(ausgelassen: Ausgelassen): string {
  const zahl = new Map<string, number>()
  for (const e of Object.values(ausgelassen)) zahl.set(e.g, (zahl.get(e.g) ?? 0) + 1)
  return [...zahl].sort((a, b) => b[1] - a[1]).map(([g, n]) => `${n} ${g}`).join(', ')
}

export function kompakt(r: Roh): Record<string, unknown> {
  const de = r.releases?.de
  const frei = <T>(w: T | null | undefined): T | undefined => w ?? undefined
  return {
    t: r.title,
    n: frei(r.title_native),
    de: frei(de?.title),
    ty: r.type,
    y: frei(r.year),
    f: frei(r.episodes),
    min: frei(r.duration),
    von: frei(r.aired_from),
    bis: frei(r.aired_to),
    mal: frei(r.external_ids?.myanimelist),
    st: (r.studios ?? []).slice(0, 2).map((s) => s.name),
    /* Hauptgenres: der Bau macht daraus die Genres der aniSearch-Zeile (`anisearch-genres.ts`). */
    g: r.genres?.main,
    dub: dubKennzeichen(r),
    ...(istAb18AniSearch(r) ? { a18: 1 } : {}),
    en: frei(r.releases?.en?.title),
    pub: de?.publishers?.map((p) => p.name),
    dvon: frei(de?.published_from),
    syn: synonyme(r),
    rel: beziehungen(r),
  }
}

async function holen<T>(url: string, t: string | undefined): Promise<T | undefined> {
  for (let versuch = 0; versuch < 3; versuch++) {
    const antwort = await fetch(url, { headers: { ...KOPF, ...(t ? { authorization: `Bearer ${t}` } : {}) } })
    if (antwort.status === 429) {
      await sleep(((await antwort.json().catch(() => ({}))) as { retry_after?: number }).retry_after ? 12_000 : 20_000)
      continue
    }
    if (!antwort.ok) {
      warn(`aniSearch ${url.slice(0, 60)}: HTTP ${antwort.status}`)
      return undefined
    }
    return (await antwort.json()) as T
  }
  return undefined
}

/**
 * aniSearch-Kennungen, die ein AniList-Titel trägt (`data/anisearch.json`, ohne die Seiten, die von Hand als fremd gelten: Die brauchen ihren eigenen Eintrag) und die deshalb keinen eigenen Eintrag brauchen. **Nicht, wenn aniSearch Deutsch führt (d/p/c)
 * und der AniList-Titel nicht im Hauptbestand steht**: Er läge sonst nur im Katalog hinter dem Toggle, und der Eintrag, aus dem der Hauptbestand-Titel entsteht, würde nie geholt
 * (Scott Pilgrim hebt ab, 08.10.2026: aniSearch „vertont", im Hauptbestand fehlend).
 */
export function durchAnilistBekannt(zuordnung: Record<string, { anisearchId?: number }>, dubIds: Record<string, string>, hauptIds: Set<number>): string[] {
  return Object.entries(zuordnung)
    .filter(([anilist, e]) => e.anisearchId && !(dubIds[String(e.anisearchId)] && !hauptIds.has(Number(anilist))))
    .map(([, e]) => String(e.anisearchId))
}

/** Was `lastError` nennt, wenn ein Lauf nichts verarbeitet hat; ohne die zweite Ursache stünde ein Ausfall von AniList ohne Grund da. */
function ursache(fehler: number, wartend: number): string | undefined {
  if (fehler > 0) return `${fehler} Abrufe fehlgeschlagen (HTTP-Fehler, Token prüfen)`
  return wartend > 0 ? `AniList ohne Antwort, ${wartend} Einträge mit MAL-Kennung warten` : undefined
}

async function main(): Promise<void> {
  const t = token()
  /* Ohne Token antwortet `/v1/anime/<Kennungen>` mit 403 (gemessen im Lauf 37629092125, 07.10.2026) — in Actions braucht es das Secret `ANISEARCH_TOKEN`. */
  if (!t) {
    warn('aniSearch-Einträge: kein Token, kein Abruf (Secret ANISEARCH_TOKEN setzen)')
    recordSource('anisearch-eintraege', 0, 'kein Token')
    return
  }
  const pause = 5_500
  const eintraege = readJson<Record<string, Record<string, unknown>>>('data/anisearch-eintraege.json', {})
  const ausgelassen = readJson<Ausgelassen>(AUSGELASSEN, {})
  const bekannt = new Set<string>([...Object.keys(eintraege), ...Object.keys(ausgelassen)])
  const dubIds = readJson<Record<string, string>>('data/anisearch-dub-ids.json', {})
  const hauptIds = new Set(readJson<{ id: number }[]>('public/data/titles.json', []).map((x) => x.id))
  for (const id of durchAnilistBekannt(ladeAnisearchAbruf<{ anisearchId?: number }>(), dubIds, hauptIds)) bekannt.add(id)
  for (const m of readFileSync('data/anisearch-ids-hand.yaml', 'utf8').matchAll(/^(\d+):\s*(\d+)/gm)) bekannt.add(m[2]!)
  const deutsch = Object.keys(dubIds).filter((id) => !bekannt.has(id))
  const titelListe = await holen<Record<string, unknown>>('https://api.anisearch.com/v1/anime/titles', t)
  const rest = Object.keys(titelListe ?? {}).filter((id) => !bekannt.has(id) && !deutsch.includes(id)).sort((a, b) => Number(a) - Number(b))
  /* Nachtrag: Zeilen ohne Deutsch, die noch keine Synonyme und Beziehungen tragen (`syn` fehlt), jüngste Kennung zuerst — dort entstehen die Dubletten. */
  const offeneZeilen = Object.entries(eintraege).filter(([, e]) => e.dub === '-' && !e.syn).map(([id]) => id).sort((a, b) => Number(b) - Number(a))
  /* Zuerst die Zeilen auf der Prüfliste des Baus (gleicher Name, noch ohne Beleg): Ihre Synonyme und Beziehungen entscheiden, ob das Paar zusammengeführt wird. */
  const verdacht = new Set(readJson<{ paare?: { zeile: number }[] }>('data/dubletten-pruefliste.json', {}).paare?.map((p) => String(p.zeile - ANISEARCH_ID_BASIS)))
  const nachtragen = [...offeneZeilen.filter((id) => verdacht.has(id)), ...offeneZeilen.filter((id) => !verdacht.has(id))]
  const ziel = [...deutsch, ...nachtragen, ...rest].slice(0, LIMIT)
  log(`aniSearch-Einträge: ${deutsch.length} mit Deutsch offen, ${rest.length} weitere offen, ${nachtragen.length} ohne Synonyme, ${ziel.length} in diesem Lauf`)
  let neu = 0
  let fehler = 0
  let wartend = 0
  for (let k = 0; k < ziel.length; k += 10) {
    const teil = ziel.slice(k, k + 10)
    const antwort = await holen<{ results?: Roh[] }>(`https://api.anisearch.com/v1/anime/${teil.join(',')}?lang=de`, t)
    if (!antwort) {
      if (++fehler > 3) break
      continue
    }
    const rohe = antwort.results ?? []
    const verarbeitet = sortiereEin(rohe, eintraege, ausgelassen, await anilistUrteilZu(rohe.filter((r) => !eintraege[String(r.id)])))
    neu += verarbeitet
    wartend += rohe.length - verarbeitet
    writeJson('data/anisearch-eintraege.json', eintraege)
    writeJson(AUSGELASSEN, ausgelassen)
    await sleep(pause)
  }
  log(`${neu} Einträge neu, ${Object.keys(eintraege).length} insgesamt, ${Object.keys(ausgelassen).length} ausgelassen (${gruendeText(ausgelassen)})`)
  /* Nichts offen ist Erfolg; lauter Fehlschläge (403 ohne gültiges Token) sind keiner und tragen ihre Ursache in `lastError`. */
  recordSource('anisearch-eintraege', neu, ursache(fehler, wartend), undefined, ziel.length === 0)
}

if (process.argv[1]?.endsWith('fetch-anisearch-eintraege.ts')) await main()
