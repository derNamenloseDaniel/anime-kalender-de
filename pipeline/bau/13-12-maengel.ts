import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { SYNOPSIS_GROUPS } from '../../shared/types.ts'
import type { Release, Title } from '../../shared/types.ts'
import { todayIso } from '../../shared/time.ts'
import { log, readJson, ROOT, warn, writeText } from '../lib/util.ts'
import { discTitelIds } from '../lib/erstausgabe-ohne-weg.ts'
import { EINGEFROREN_DATEI } from '../lib/katalog-eingefroren.ts'
import { anilistOhneGenre, anilistStatus, eigenerTitelOhneTmdbGenre, type AnilistQuellen, type AnilistEintrag } from '../lib/maengel-ausnahmen.ts'
import { adresseMehrfach, COVER_BEKANNT_DATEI, FOLGEN_FILM_DATEI, laeuftNoch, REGELN, TV_FOLGE_OHNE_QUELLE_DATEI, zaehleMaengel, type Kontext } from '../lib/maengel-regeln.ts'
import { ladeSperrliste, QUELLE_GESPERRT_DATEI, type SperrListe } from '../lib/maengel-gesperrt.ts'
import { ladeStudioVonHand, ohneStudioGruende } from '../lib/studio-von-hand.ts'
import { ladeHandbelege } from '../lib/dub-confirmed.ts'
import { ANBIETER_STAFFELN_DATEI, letzterNetflixStart, staffelZuordnung } from '../lib/maengel-staffel.ts'
import { titelMitSichtungOhneFolge } from '../lib/maengel-tv-folge.ts'
import { folgenListen } from './08-news-tv.ts'
import { genresAusTmdb } from './genre-aus-tmdb.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'
import { franchiseTeile } from '../lib/folgenzahl-erklaerung.ts'
import { baueNeinGilt } from '../lib/maengel-nein.ts'
import { MAENGEL_DATEI, schreibeFort, serialisiere, type Register } from '../lib/maengel-register.ts'
import { BANNER_DATEI } from '../lib/tmdb-banner.ts'
import { ohneGeteilteFilme } from '../lib/tmdb-eindeutig.ts'
import { alsLookup, bildOhneTmdbWerk, type BildLookup, type PlakatWahl } from '../lib/bild-sprache.ts'
import { mitHandvorrang, ohneKennungen } from '../lib/tmdb-von-hand.ts'
import { nurStaffelDerReihe, ohneTmdbTreffer, serienbildFremd } from './banner-serienbild.ts'
import { serienDaten } from './produkt-regel.ts'

const OUT = 'public/data'

/** Liest je Kennung die Folgen- bzw. Synopsen-Datei erst beim Zugriff (nur Serien brauchen die eine, 32 Gruppen die andere). */
function leser(): Pick<Kontext, 'folgen' | 'synopse'> {
  const gruppen = new Map<number, Record<number, { de?: string; en?: string }>>()
  return {
    folgen: (id) => (existsSync(`${ROOT}/${OUT}/folgen/${id}.json`) ? readJson(`${OUT}/folgen/${id}.json`, {}) : undefined),
    synopse: (id) => {
      const g = id % SYNOPSIS_GROUPS
      if (!gruppen.has(g)) gruppen.set(g, readJson(`${OUT}/synopses/${g}.json`, {}))
      return gruppen.get(g)![id]
    },
  }
}

/** Das Bild eines geteilten Films gehört keinem Titel (`ohneGeteilteFilme`), TMDB hat also keins für ihn. */
function bildBestand<T>(datei: string, was: string): BildLookup<T> {
  const roh = readJson<Record<string, T | null>>(datei, {})
  return alsLookup(roh, ohneGeteilteFilme(roh, was))
}

/** Die Bildbestände von TMDB (gewähltes Plakat mit Sprache, Banner) für `banner` und `bild-fremdsprachig`. */
function bildLeser(titel: Title[]): Pick<Kontext, 'plakat' | 'banner' | 'serienbildFremd'> {
  const bannerBestand = bildBestand<{ p: string }>(BANNER_DATEI, 'Banner (Bildsprache)')
  const plakatBestand = bildBestand<PlakatWahl>('data/tmdb-poster.json', 'Plakate (Bildsprache)')
  const ohneWerk = ohneKennungen()
  return {
    serienbildFremd: (t) => {
      const { zuordnung, folgen, geteilt } = serienDaten()
      return serienbildFremd(t, zuordnung, folgen, geteilt)
    },
    /* Die Handzeile `ohne: true` löscht den Plakateintrag (`uebernimmVonHand`) und nimmt den Titel aus jeder Plakatsuche: „nie gesucht“ wäre hier falsch. */
    plakat: bildOhneTmdbWerk(plakatBestand, ohneWerk),
    banner: bildOhneTmdbWerk(bannerBestand, new Set([...ohneWerk, ...nurStaffelDerReihe(titel, serienDaten().zuordnung, plakatBestand), ...ohneTmdbTreffer(titel, serienDaten().zuordnung, plakatBestand, readJson('data/tmdb-poster-grund.json', {}))])),
  }
}

/** Die Handbelege werden erst gelesen, wenn ein Titel sie braucht. */
function lazyNeinGilt(): Kontext['neinGilt'] {
  let gilt: Kontext['neinGilt'] | undefined
  return (id, plattform, ab) => (gilt ??= baueNeinGilt(ladeHandbelege()))(id, plattform, ab)
}

/** Die AniList-Stände werden erst gelesen, wenn eine Ausnahme sie braucht, und dann einmal. */
function lazyAnilistQuellen(): () => AnilistQuellen {
  let q: AnilistQuellen | undefined
  return () => {
    if (q) return q
    const frei = readJson<{ eintraege?: (AnilistEintrag & { id: number })[] }>(EINGEFROREN_DATEI, {}).eintraege ?? []
    return (q = {
      jeMal: readJson('data/cache/anilist-media.json', {}),
      jeAniList: readJson('data/cache/anilist-by-id.json', {}),
      eingefroren: new Map(frei.map((e): [number, AnilistEintrag] => [e.id, e])),
    })
  }
}

/** Die Folgenlisten sind dieselben wie in `08-news-tv.ts`; das Programm liest die Art ganz, nicht nur ab gestern. */
function tvOhneFolgeLesen(titel: Title[], alle: Release[]): Set<number> {
  const programm = readJson<{ sendungen?: Record<string, TvSendung> }>('data/tv-programm.json', {}).sendungen ?? {}
  const jeId = new Map(titel.map((t) => [t.id, t]))
  return titelMitSichtungOhneFolge(alle, Object.values(programm), folgenListen(jeId), jeId)
}

/** Die Handliste der gesperrten Quellen; ein ungültiger Eintrag sperrt nichts (der Mangel bleibt offen) und wird gemeldet, `check-maengel-gesperrt.ts` fällt daran. */
function gesperrteQuellen(): SperrListe {
  const { liste, fehler } = ladeSperrliste(readJson(QUELLE_GESPERRT_DATEI, {}), new Set(REGELN.map((r) => r.art)))
  for (const f of fehler) warn(`${QUELLE_GESPERRT_DATEI}: ${f}`)
  return liste
}

type Termin = { titleId?: number; date?: string; platform?: string }

/** Je Titel der jüngste Termin vor heute; Disc und Kino zählen nicht (`Kontext.letzterTermin`). */
function letzteTermine(events: Termin[], heute: string): Map<number, string> {
  const je = new Map<number, string>()
  for (const { titleId, date, platform } of events) {
    if (titleId === undefined || !date || date >= heute || platform === 'disc' || platform === 'kino') continue
    if (date > (je.get(titleId) ?? '')) je.set(titleId, date)
  }
  return je
}

/** Erzeugt den Kontext der Regeln aus den fertig geschriebenen Dateien. */
function baueKontext(titel: Title[], heute: string): Kontext {
  const events = readJson<Termin[]>(`${OUT}/events.json`, [])
  const alle = readJson<Release[]>(`${OUT}/releases.json`, [])
  const releases = new Map<number, Release[]>()
  for (const r of alle) (releases.get(r.titleId) ?? releases.set(r.titleId, []).get(r.titleId)!).push(r)
  const teile = franchiseTeile(titel)
  const anilist = lazyAnilistQuellen()
  let tmdb: Record<string, { tmdbId?: number; genreIds?: number[] }> | undefined
  const tmdbTitel = () => (tmdb ??= mitHandvorrang(readJson<Record<string, { tmdbId?: number; genreIds?: number[] }>>('data/tmdb-titles.json', {})))
  const kontext: Kontext = {
    heute,
    coverBekannt: readJson(COVER_BEKANNT_DATEI, {}),
    folgenFilm: readJson(FOLGEN_FILM_DATEI, {}),
    tvFolgeOhneQuelle: readJson(TV_FOLGE_OHNE_QUELLE_DATEI, {}),
    studioOhne: ohneStudioGruende(ladeStudioVonHand()),
    quelleGesperrt: gesperrteQuellen(),
    kuenftig: new Set(events.filter((e) => (e.date ?? '') >= heute).map((e) => e.titleId!)),
    letzterTermin: letzteTermine(events, heute),
    releases,
    discTitel: discTitelIds(alle),
    adresseMehrfach: adresseMehrfach(titel),
    staffelZuordnung: new Map(),
    tvOhneFolge: tvOhneFolgeLesen(titel, alle),
    franchiseTeile: (t) => (teile.get(t.franchiseId ?? t.id) ?? []).filter((x) => x.id !== t.id),
    neinGilt: lazyNeinGilt(),
    quelleOhneGenre: (t) => anilistOhneGenre(t, anilist()) || eigenerTitelOhneTmdbGenre(t, tmdbTitel(), genresAusTmdb),
    anilistStatus: (t) => anilistStatus(t, anilist()),
    ...bildLeser(titel),
    ...leser(),
  }
  /* „Läuft“ wie die Einzel-Ausnahme (`laeuftNoch`) oder: hatte am Meldetag der Liste noch kein Ende. Hängt am Meldetag, nicht nur an heute: nach dem Ende bleibt die Liste veraltet. */
  const laeuftBeiMeldung = (t: Title, gemeldetAm: string) => laeuftNoch(t, kontext) || (t.jpEnd ?? '') >= gemeldetAm
  kontext.staffelZuordnung = staffelZuordnung(titel, readJson(ANBIETER_STAFFELN_DATEI, {}), (id) => letzterNetflixStart(releases.get(id) ?? []), laeuftBeiMeldung)
  return kontext
}

/**
 * Die Vorfassung ist der **committete** Stand (`git show HEAD:`), nicht die Datei im Arbeitsverzeichnis: Ein Neuversuch in `commit-data.sh` baut sonst
 * mit dem Register des ersten Versuchs als Vorfassung, und `ereignis`/neu/behoben der committeten Datei fehlten. Fehlt die Datei in HEAD, ist es der Erstlauf;
 * ist sie nicht lesbar, wird ohne Vorfassung gebaut und der Hinweis geht über die Wache in die Lauf-Meldung (ein Abbruch risse den ganzen Bestandsbau mit).
 */
function ladeVorfassung(): { alt: Register | null; hinweis?: string } {
  let text: string
  try {
    text = execFileSync('git', ['show', `HEAD:${MAENGEL_DATEI}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
  } catch {
    return { alt: null }
  }
  try {
    const alt = JSON.parse(text) as Register
    if (!alt.zaehler || !Array.isArray(alt.zeilen)) throw new Error('Form')
    return { alt }
  } catch {
    return { alt: null, hinweis: `Vorfassung von ${MAENGEL_DATEI} nicht lesbar, ohne Vorfassung gebaut (alles gilt als Bestand)` }
  }
}

/**
 * Schreibt `data/maengel.json`: je Mangelart die Titel, bei denen es fehlt, schwach oder falsch ist (Regeln: `pipeline/lib/maengel-regeln.ts`), mit `seit` aus der
 * committeten Vorfassung. Nur Hauptbestand (`titles.json`); der Katalog ohne Synchro fehlt zu Recht fast überall.
 */
export function schreibeMaengel(): void {
  const heute = todayIso()
  const titel = readJson<Title[]>(`${OUT}/titles.json`, [])
  const treffer = zaehleMaengel(titel, baueKontext(titel, heute))
  const { alt, hinweis } = ladeVorfassung()
  const arten = REGELN.map((r) => ({ art: r.art, wirkung: r.wirkung, wer: r.wer }))
  const neu = { ...schreibeFort(alt, treffer, arten, heute, new Set(titel.map((t) => t.id))), ...(hinweis ? { hinweis } : {}) }
  writeText(MAENGEL_DATEI, serialisiere(neu))
  const offen = Object.values(neu.zaehler).reduce((s, z) => s + z.offen, 0)
  const blockiert = Object.values(neu.zaehler).reduce((s, z) => s + (z.blockiert ?? 0), 0)
  log(`maengel.json: ${offen} offene Mängel in ${REGELN.length} Arten (${neu.zeilen.length} Zeilen), ${blockiert} blockiert (Quelle gesperrt)`)
  if (hinweis) warn(hinweis)
}
