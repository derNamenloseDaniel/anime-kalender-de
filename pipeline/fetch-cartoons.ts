/**
 * **Westliche Animationsserien — der zweite Bestand.**
 *
 * Daniel am 12.09.2026, nach der Analyse in `docs/analyse-cartoons.md`: „also
 * cartoon analyse ergebnis? ist kein technisches problem es auf die seite zu
 * bringen nur ne fachliche frage? dann auf die seite."
 *
 * Die Analyse hatte drei Wege genannt; gebaut ist **B**: ein eigener Bestand
 * hinter einem eigenen Schalter, wie heute schon „Anime ohne deutsche
 * Synchro". Damit bleibt der Name der Seite richtig, und die Trennlinie, um
 * die es diesem Projekt geht, bleibt sichtbar.
 *
 * **Warum TMDB und nicht AniList.** AniList und aniSearch führen diese Titel
 * bewusst nicht: Ihre Grenze ist die Produktion, nicht das Aussehen — „RWBY:
 * Ice Queendom" (Studio Shaft) steht dort, „Avatar" nicht. TMDB kennt alle,
 * mit deutschem Titel, deutscher Beschreibung und den Anbietern für
 * Deutschland.
 *
 * **Der Genre-Filter ist kein Beiwerk, er ist der Riegel.** TMDB führt unter
 * „Avatar – Der Herr der Elemente" zwei Serien: die Zeichentrickserie von 2005
 * (ID 246, Genre Animation) und Netflix' Realverfilmung von 2024 (ID 82452,
 * ohne Animation). Ohne `with_genres=16` stünde die Realverfilmung im Bestand
 * einer Seite über Animation.
 *
 * **Kennungen sind negativ.** Unsere Titel tragen AniList-Kennungen; eine
 * TMDB-Kennung könnte mit einer davon zusammenfallen. `-tmdbId` kann das nie,
 * und man sieht einem Eintrag sofort an, aus welcher Welt er stammt.
 *
 * Aufruf: `tsx pipeline/fetch-cartoons.ts [--limit N] [--ab JAHR]`
 * Ergebnis: `data/cartoons.json`
 */
import { ROOT, log, readJson, sleep, warn, writeJson } from './lib/util.ts'
import { recordSource } from './lib/health.ts'
import { ANBIETERARTEN, ANIMATION, kandidatenLaeufe, mitDatumslosen, sammleKandidaten, zaehleGruende, type DiscoverSeite } from './lib/cartoon-kandidaten.ts'
import { hatAufnahmeBeleg } from './lib/cartoon-aufnahme.ts'
import { meldeLuecken, type LueckenTreffer } from './lib/cartoon-luecke.ts'
import { braucheNamen, tmdbNamen, type Uebersetzung } from './lib/cartoon-namen.ts'
import { titelSchluessel } from './lib/zuordnung.ts'
import type { Title } from '../shared/types.ts'
import { bestesBild, type Bild } from './lib/cartoons.ts'
import { adnKennungGeaendert, handlisteLaden, loeseHandliste, mitAdnKennung, mitHandliste, type TmdbSuchtreffer } from './lib/cartoon-handliste.ts'
import { tmdbStaffeln, type TmdbStaffelRoh } from './lib/cartoon-staffeln.ts'
import type { CartoonStaffel } from '../shared/cartoon-staffeln-typ.ts'
import { todayIso } from '../shared/time.ts'
import { pruefeTote, zaehlzeileTote, zusatzzeileTote, type TmdbStatus } from './lib/cartoon-tote.ts'

const TMDB = 'https://api.themoviedb.org/3'
const UA = 'anime-kalender.de/1.0 (+https://anime-kalender.de)'
const GRENZE = Number(/--limit[= ](\d+)/.exec(process.argv.join(' '))?.[1] ?? 0)
/* Ohne `--ab` alle Jahre: Daniels „alle“ (25.12.2026) hebt die frühere Grenze 2000 auf. */
const AB_JAHR = Number(/--ab[= ](\d{4})/.exec(process.argv.join(' '))?.[1] ?? 0) || undefined

export interface CartoonEintrag {
  /** Negativ — siehe Kopf. */
  id: number
  tmdbId: number
  titleDe?: string
  titleEn: string
  /** Originalname in fremder Schrift (`lib/cartoon-namen.ts`). */
  titleNative?: string
  jahr?: number
  /** Erstausstrahlung laut TMDB, so genau wie dort angegeben. */
  start?: string
  episodes?: number
  genres: string[]
  cover?: string
  /** Die Anbieter, bei denen es in Deutschland zu sehen ist. */
  anbieterDe: string[]
  /** Der Sender oder Dienst, für den es produziert wurde — „Paramount+", „Netflix". */
  netzwerk?: string
  beschreibungDe?: string
  land: string[]
  /** Produktionsfirmen — das Studio. `netzwerk` ist der Sender („Prime Video"), kein Studio. */
  studios?: string[]
  /** TMDB-Wertung 0–10 und Zahl der Stimmen. */
  bewertung?: number
  stimmen?: number
  /** Hintergrundbild für den Kopf des Panels. */
  banner?: string
  /** TMDB-Schlagwörter — daraus rechnet das Panel ähnliche Titel. */
  keywords?: string[]
  /** Staffeln laut TMDB ohne Staffel 0 (Extras), seit Stand 3. */
  staffeln?: CartoonStaffel[]
  /** ADN-Serienkennung, wenn der Titel aus der Handliste stammt (`data/cartoon-handliste.yaml`); der ADN-Bau ordnet darüber zu. */
  adnId?: number
  /** Stand des Abrufs; ältere Einträge werden neu geholt (siehe `STAND`). */
  stand?: number
  /** Letzte Ausstrahlung laut TMDB, nur bei Titeln ohne Startdatum. */
  gesendet?: string
  /** Siehe `lib/cartoon-tote.ts`. */
  tmdbTot?: string
  geholtAm: string
}

/**
 * **Stand 2 (16.09.2026)**: Studios, Wertung, Schlagwörter, Hintergrund und das
 * bestbewertete Poster. Daniel an „The Mighty Nein": Beschreibung, Wertung,
 * ähnliche Titel fehlten, das Studio hieß „Prime Video", und das Poster war
 * TMDBs schwarzer Platzhalter. Einträge mit älterem Stand sind sofort fällig.
 *
 * **Stand 3 (11.10.2026)**: Staffeln mit Folgenzahl (`seasons[]` aus demselben Abruf, bisher verworfen).
 *
 * **Stand 4 (25.12.2026)**: Anbieter auch aus kostenlosen und werbefinanzierten Angeboten und aus der Leihe (`ANBIETERARTEN`).
 */
const STAND = 4

async function holeJson(url: string): Promise<unknown> {
  const antwort = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!antwort.ok) return null
  return antwort.json()
}

/** Nur 404 heißt „tot“; 429, 5xx und Netzfehler sind keine Auskunft. */
async function tmdbStatus(tmdbId: number, schluessel: string): Promise<TmdbStatus> {
  await sleep(60)
  try {
    const antwort = await fetch(`${TMDB}/tv/${tmdbId}?api_key=${schluessel}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20_000) })
    if (antwort.ok) return 'ok'
    return antwort.status === 404 ? 'tot' : 'unklar'
  } catch {
    return 'unklar'
  }
}

/** Bestandseinträge, die der Abruf heute nicht neu geholt hat, gegen TMDB prüfen (siehe `lib/cartoon-tote.ts`). */
async function pruefeBestandsKennungen(bestand: Record<string, CartoonEintrag>, schluessel: string): Promise<void> {
  const zuPruefen = Object.entries(bestand).filter(([, e]) => e.geholtAm !== todayIso()).map(([k]) => k)
  const suche = async (begriff: string) => {
    await sleep(60)
    try {
      const j = (await holeJson(`${TMDB}/search/tv?api_key=${schluessel}&language=de-DE&query=${encodeURIComponent(begriff)}`)) as { results?: TmdbSuchtreffer[] } | null
      return j ? (j.results ?? []) : null
    } catch {
      return null
    }
  }
  /* Ein Einzelabruf ohne Eintrag heißt nur dann „kein Animationseintrag“, wenn TMDB die Kennung kennt; sonst Nichtauskunft. */
  const holen = async (id: number) => {
    try {
      return (await einzelheiten(id, schluessel)) ?? ((await tmdbStatus(id, schluessel)) === 'ok' ? null : 'unklar')
    } catch {
      return 'unklar' as const
    }
  }
  const bilanz = await pruefeTote(
    bestand,
    zuPruefen,
    { status: (id) => tmdbStatus(id, schluessel), suche, holen, pause: () => sleep(2000) },
    todayIso(),
    log,
  )
  log(zaehlzeileTote(bilanz))
  log(zusatzzeileTote(bilanz))
}

/**
 * **Wen wir überhaupt fragen.**
 *
 * Zwei Mengen, und beide werden gebraucht (die Abfragen: `lib/cartoon-kandidaten.ts`):
 *
 * - Was in Deutschland **zu sehen** ist (`watch_region=DE`) — der Bestand, den
 *   jemand heute sucht.
 * - Was noch **nicht erschienen** ist — „Avatar: Die sieben Häfen" hat am
 *   12.09.2026 keinen deutschen Anbietereintrag, aber einen Starttermin am
 *   09.10.2026. Genau solche Titel sind der Grund für einen Kalender.
 */
async function kandidaten(schluessel: string, verworfen: Map<number, string>): Promise<number[]> {
  const holeSeite = async (basis: string, seite: number) => {
    if (seite > 1) await sleep(60)
    return (await holeJson(`${TMDB}/discover/tv?api_key=${schluessel}&language=de-DE&sort_by=popularity.desc&page=${seite}&${basis}`)) as DiscoverSeite | null
  }
  return sammleKandidaten(kandidatenLaeufe(todayIso(), AB_JAHR), holeSeite, log, verworfen)
}

/** Die Einzelheiten je Titel — Name, Anbieter, Beschreibung. */
async function einzelheiten(tmdbId: number, schluessel: string): Promise<CartoonEintrag | null> {
  const j = (await holeJson(
    `${TMDB}/tv/${tmdbId}?api_key=${schluessel}&language=de-DE&append_to_response=watch/providers,images,keywords&include_image_language=de,en,null`,
  )) as
    | {
        id?: number
        name?: string
        original_name?: string
        first_air_date?: string
        last_air_date?: string
        number_of_episodes?: number
        seasons?: TmdbStaffelRoh[]
        genres?: { id?: number; name?: string }[]
        poster_path?: string
        overview?: string
        origin_country?: string[]
        networks?: { name?: string }[]
        production_companies?: { name?: string }[]
        vote_average?: number
        vote_count?: number
        backdrop_path?: string
        images?: { posters?: Bild[]; backdrops?: Bild[] }
        keywords?: { results?: { name?: string }[] }
        'watch/providers'?: { results?: Record<string, Partial<Record<(typeof ANBIETERARTEN)[number], { provider_name?: string }[]>>> }
      }
    | null
  if (!j?.id) return null

  /*
    **Der Riegel gilt auch hier, nicht nur in der Suche.** `discover` filtert
    nach Genre, aber ein Titel kann sein Genre verlieren — und dann stünde er
    beim nächsten Lauf weiter im Bestand, weil er schon drin ist.
  */
  if (!(j.genres ?? []).some((g) => g.id === ANIMATION)) return null
  const namen = await tmdbNamen(j, async () => {
    await sleep(60)
    const t = (await holeJson(`${TMDB}/tv/${j.id}/translations?api_key=${schluessel}`)) as { translations?: Uebersetzung[] } | null
    return t?.translations ?? null
  })

  const de = j['watch/providers']?.results?.DE
  const anbieter = ANBIETERARTEN.flatMap((art) => de?.[art] ?? [])
    .map((p) => p.provider_name)
    .filter((n): n is string => Boolean(n))

  return {
    id: -j.id,
    tmdbId: j.id,
    ...namen,
    jahr: j.first_air_date ? Number(j.first_air_date.slice(0, 4)) : undefined,
    start: j.first_air_date || undefined,
    gesendet: (!j.first_air_date && j.last_air_date) || undefined,
    episodes: j.number_of_episodes || undefined,
    genres: (j.genres ?? []).map((g) => g.name).filter((n): n is string => Boolean(n)),
    cover: bestesBild(j.images?.posters, j.poster_path),
    banner: bestesBild(j.images?.backdrops, j.backdrop_path),
    anbieterDe: [...new Set(anbieter)],
    netzwerk: j.networks?.[0]?.name,
    beschreibungDe: j.overview || undefined,
    land: j.origin_country ?? [],
    studios: (j.production_companies ?? []).map((c) => c.name).filter((n): n is string => Boolean(n)),
    bewertung: j.vote_average || undefined,
    stimmen: j.vote_count || undefined,
    keywords: (j.keywords?.results ?? []).map((k) => k.name).filter((n): n is string => Boolean(n)),
    staffeln: tmdbStaffeln(j.seasons),
    stand: STAND,
    geholtAm: todayIso(),
  }
}

/** TMDB-Kennung → ADN-Kennung der Handliste (`lib/cartoon-handliste.ts`); gesucht wird nur für Einträge, die der Bestand noch nicht trägt. */
async function handlisteTmdb(schluessel: string, bestand: Record<string, CartoonEintrag>): Promise<Map<number, number>> {
  const bestandsTmdb = new Map(Object.values(bestand).filter((e) => e.adnId).map((e) => [e.adnId!, e.tmdbId]))
  const suche = async (begriff: string) => {
    await sleep(60)
    const j = (await holeJson(`${TMDB}/search/tv?api_key=${schluessel}&language=de-DE&query=${encodeURIComponent(begriff)}`)) as { results?: TmdbSuchtreffer[] } | null
    if (!j) log(`  Handliste: Suche fehlgeschlagen für „${begriff}“ (keine Antwort, kein echter Nicht-Treffer)`)
    return j?.results ?? []
  }
  const folgen = async (id: number) => {
    await sleep(60)
    const j = (await holeJson(`${TMDB}/tv/${id}?api_key=${schluessel}&language=de-DE`)) as { number_of_episodes?: number } | null
    return j?.number_of_episodes
  }
  const aufgeloest = await loeseHandliste(handlisteLaden(ROOT), bestandsTmdb, suche, log, folgen)
  return new Map([...aufgeloest].map(([adn, tmdb]) => [tmdb, adn]))
}

/** Die tägliche Gegenprobe (`lib/cartoon-luecke.ts`): Was TMDB kennt und bei uns in keiner Bestandsdatei steht. */
async function pruefeLuecken(bestand: Record<string, CartoonEintrag>, schluessel: string): Promise<void> {
  const anime = [...readJson<Title[]>('public/data/titles.json', []), ...readJson<Title[]>('public/data/ohne-synchro.json', [])]
  const zugeordnet = Object.values(readJson<Record<string, { tmdbId?: number; kind?: string }>>('data/tmdb-titles.json', {})).filter((e) => e.kind === 'tv')
  const bekannt = {
    tmdbIds: new Set([...Object.values(bestand), ...zugeordnet].flatMap((e) => (e.tmdbId ? [e.tmdbId] : []))),
    namen: new Set(anime.flatMap((t) => [t.titleDe, t.titleEn, t.titleRomaji]).map((n) => titelSchluessel(n ?? ''))),
  }
  await meldeLuecken(
    async (basis, seite) => {
      await sleep(60)
      return (await holeJson(`${TMDB}/discover/tv?api_key=${schluessel}&language=de-DE&sort_by=popularity.desc&page=${seite}&${basis}`)) as { results?: LueckenTreffer[]; total_pages?: number } | null
    },
    bekannt,
    todayIso(),
    { log, warn },
  )
}

async function main(): Promise<void> {
  const schluessel = process.env.TMDB_API_KEY
  if (!schluessel) {
    warn('Kein TMDB_API_KEY — der Lauf kann nichts holen.')
    recordSource('cartoons', 0, 'kein TMDB_API_KEY')
    return
  }

  const bestand = readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {})
  log(`Bestand: ${Object.keys(bestand).length} Titel · suche Kandidaten ab ${AB_JAHR ?? 'ohne Jahresgrenze'}`)

  const adnJeTmdb = await handlisteTmdb(schluessel, bestand)
  const nichtGefragt = new Map<number, string>()
  const ids = mitHandliste(await kandidaten(schluessel, nichtGefragt), adnJeTmdb)
  log(`${ids.length} Kandidaten`)
  const faelligeListe = mitDatumslosen(ids, Object.values(bestand))
  for (const zeile of zaehleGruende(nichtGefragt)) log(`  nicht genommen, ${zeile}`)

  /*
    **Wiedervorlage nach Alter, nicht nach „schon geholt".** Anbieter wechseln,
    Folgenzahlen wachsen, und ein angekündigter Titel bekommt irgendwann einen
    Anbieter — ein Bestand, der nur wächst, behauptet alte Stände für immer.
  */
  const grenze = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10)
  const faellig = faelligeListe.filter((id) => {
    const e = bestand[String(-id)]
    return !e || (e.stand ?? 1) < STAND || e.geholtAm < grenze || braucheNamen(e) || adnKennungGeaendert(e, adnJeTmdb.get(id))
  })
  const dran = GRENZE > 0 ? faellig.slice(0, GRENZE) : faellig
  log(`${dran.length} fällig (älter als 21 Tage oder neu)`)

  let neu = 0
  let verworfen = 0
  for (const tmdbId of dran) {
    const e = await einzelheiten(tmdbId, schluessel)
    await sleep(60)
    if (!e) {
      verworfen++
      continue
    }
    if (!bestand[String(e.id)]) neu++
    bestand[String(e.id)] = mitAdnKennung(e, adnJeTmdb.get(tmdbId))
  }

  await pruefeBestandsKennungen(bestand, schluessel)

  writeJson('data/cartoons.json', bestand)
  const ohneBeleg = Object.values(bestand).filter((e) => !hatAufnahmeBeleg(e)).length
  log(`${ohneBeleg} Titel ohne Aufnahme-Beleg (kein Anbieter, Sender oder Studio; bleiben gespeichert, erscheinen nicht)`)
  const mitAnbieter = Object.values(bestand).filter((e) => e.anbieterDe.length).length
  recordSource('cartoons', dran.length - verworfen, undefined, dran.length, true)
  log(
    `${neu} neu, ${verworfen} ohne Animations-Genre verworfen · ` +
      `${Object.keys(bestand).length} Titel, davon ${mitAnbieter} mit Anbieter in Deutschland`,
  )
  await pruefeLuecken(bestand, schluessel)
}

await main()
