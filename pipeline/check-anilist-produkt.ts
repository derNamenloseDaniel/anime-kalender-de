/**
 * Zusicherungen für Bewertung, Schlagworte und Banner nach dem Wechsel von AniList (Daniel, 11.10.2026):
 *
 * - Bewertung: ohne `scoreQuelle` ist jeder Wert der Klarwert der aniSearch-Seite des Titels; TMDB (Cartoons) und der AniList-Rückfall (`anilist`, `check-anilist-wertung.ts`) sind gekennzeichnet.
 * - Stimmen: keine Bewertung bei weniger als `MIN_STIMMEN_BEWERTUNG` Stimmen auf der aniSearch-Seite (`bau/produkt-regel.ts`).
 * - Schlagworte: keins außerhalb der festen Liste (`shared/schlagworte.ts`).
 * - Banner: nur das TMDB-Bild aus `data/tmdb-banner.json` oder, wo TMDB keins hat, das markierte Übergangs-Banner von AniList. Titel ab 18 behalten ihr
 *   angesehenes AniList-Banner, auch wenn TMDB inzwischen eins hat (`lib/ab18-bild.ts`; Daten-PR 8496 war daran rot).
 *
 * Aufruf: `npx tsx pipeline/check-anilist-produkt.ts` (Einheiten, `check:logic`) und `… --bestand` (gebauter Datensatz, `check:anilist-bestand`)
 */
import { readJson } from './lib/util.ts'
import { ladeGeprueft, type Geprueft } from './lib/ab18-bild.ts'
import { ladeBewertungen, parseKlarwert, parseSchlagworte, parseStimmen } from './lib/anisearch-bewertung.ts'
import { MIN_STIMMEN_BEWERTUNG, serienDaten } from './bau/produkt-regel.ts'
import { serienbildFremd } from './bau/banner-serienbild.ts'
import { ladeGeteilteFilme, merkeGeteilteFilme, ohneGeteilteFilme } from './lib/tmdb-eindeutig.ts'
import { BANNER_DATEI, bannerAdresse, waehleBanner, type TmdbBanner } from './lib/tmdb-banner.ts'
import { SCHLAGWORT_LISTE, SCHLAGWORT_MAX } from '../shared/schlagworte.ts'
import type { Title } from '../shared/types.ts'
import { lesekennung } from '../shared/staffel-titel.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) {
    console.log(`  ✓ ${name}`)
    return
  }
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

function einheiten(): void {
  pruefe('Klarwert wird gelesen', parseKlarwert('<td>Klarwert<b>4.00 = 80%</b></td>') === 80)
  pruefe('Klarwert 0 % heißt keine Bewertung', parseKlarwert('<td>Klarwert<b>0.00 = 0%</b></td>') === undefined)
  const balken = (zahlen: number[]): string => zahlen.map((n) => `<li><a aria-label="${n} Mitglieder haben mit :star Sternen bewertet"></a></li>`).join('')
  const bewertet = (zahlen: number[]): string => `<ul id="rating-stats">${balken(zahlen)}</ul><table id="ratingstats"></table><a aria-label="9 Mitglieder haben mit x">`
  pruefe('Stimmen: Summe der fünf Balken, nichts außerhalb des Blocks', parseStimmen(bewertet([32, 39, 17, 2, 3])) === 93)
  /* Seite 10 am 29.12.2026: aniSearch hat den Bewertungsteil umgebaut. */
  const neu = (community: string, meine: string, zahlen: number[]): string =>
    `<div class="rs-scores"><div><div class="rs-head">Community</div><p><strong>3.70</strong><span> / 5</span></p>${community}</div><div><div class="rs-head">Meine Bewertung</div>${meine}</div></div><ul class="rs-bars">${balken(zahlen)}</ul><ul class="rs-ranks"><li><a aria-label="9 Mitglieder haben mit x"></a></li></ul>`
  const seite10 = neu('<small>74 / 100</small>', '<small><span class="myrating-percent">&mdash;</span> / 100</small>', [579, 895, 380, 118, 19])
  pruefe('neue Form: Community-Wert und Stimmen', parseKlarwert(seite10) === 74 && parseStimmen(seite10) === 1991, [parseKlarwert(seite10), parseStimmen(seite10)])
  pruefe('neue Form: ohne Community-Wert zählt die eigene Bewertung nicht', parseKlarwert(neu('<small>&mdash; / 100</small>', '<small>90 / 100</small>', [])) === undefined)
  pruefe('Stimmen: ohne Block 0', parseStimmen('<td>Klarwert<b>4.00 = 80%</b></td>') === 0)
  const seite = (kennungen: string[]): string =>
    `<section id="genres-tags">${kennungen.map((k) => `<li><a href="anime/genre/tag/${k}" class="gt showpop">x</a></li>`).join('')}</section><section id="x"><a href="anime/genre/tag/school">`
  pruefe('Schlagworte: Liste durchlassen, Rest weglassen', parseSchlagworte(seite(['present', 'tragedy', 'school'])).join() === 'Gegenwart,Schule')
  pruefe('Schlagworte: nur der Abschnitt der Seite zählt', !parseSchlagworte(seite(['tragedy'])).includes('Schule'))
  pruefe('Schlagworte: höchstens SCHLAGWORT_MAX', parseSchlagworte(seite(Object.keys(SCHLAGWORT_LISTE))).length === SCHLAGWORT_MAX)
  const bild = (breite: number, hoehe: number, sprache: string | null) => ({ file_path: `/${breite}x${hoehe}${sprache}.jpg`, width: breite, height: hoehe, iso_639_1: sprache })
  pruefe('Banner: ohne Schrift vor Sprache, Querformat ab 1280 px', waehleBanner([bild(1920, 1080, 'ja'), bild(1280, 720, null), bild(2000, 3000, null)])?.file_path === '/1280x720null.jpg')
  pruefe('Banner: ohne textloses geht englisch vor dem breiteren japanischen', waehleBanner([bild(3840, 2160, 'ja'), bild(1920, 1080, 'en')])?.iso_639_1 === 'en')
  pruefe('Banner: deutsch vor englisch, japanisch zuletzt', waehleBanner([bild(1920, 1080, 'ja'), bild(1920, 1080, 'en'), bild(1280, 720, 'de')])?.iso_639_1 === 'de')
  pruefe('Banner: textlos vor dem breiteren deutschen (Hintergrund trägt sonst einen Schriftzug)', waehleBanner([bild(3840, 2160, 'de'), bild(1280, 720, null)])?.iso_639_1 === null)
  pruefe('Banner: deutsch vor dem breiteren japanischen', waehleBanner([bild(3840, 2160, 'ja'), bild(1280, 720, 'de')])?.iso_639_1 === 'de')
  pruefe('Banner: nur japanisch bleibt japanisch', waehleBanner([bild(1920, 1080, 'ja')])?.iso_639_1 === 'ja')
  pruefe('Banner: zu schmal oder Hochformat gibt keins', waehleBanner([bild(1000, 562, null), bild(1000, 1500, null)]) === undefined)
  const AL = 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/1-x.jpg'
  const tm = '/a.jpg'
  pruefe('Wächter Banner: AniList ohne TMDB-Eintrag ist Übergang', bannerErlaubt(AL, undefined, false))
  pruefe('Wächter Banner: AniList neben TMDB-Eintrag bei fremdem Serienbild ist erlaubt', bannerErlaubt(AL, tm, true))
  pruefe('Wächter Banner: AniList neben TMDB-Eintrag, Einzelstaffel mit eigenem TMDB-Bild, bleibt Verstoß', !bannerErlaubt(AL, tm, false))
  pruefe('Wächter Banner: TMDB-Bild nur das gewählte', bannerErlaubt(bannerAdresse(tm), tm, false) && !bannerErlaubt(bannerAdresse('/b.jpg'), tm, true))
  pruefe('Wächter Banner: fremder Host nie', !bannerErlaubt('https://example.com/x.jpg', undefined, true) && !bannerErlaubt('https://example.com/x.jpg', tm, false, true))
  pruefe('Wächter Banner: ab 18 bleibt das angesehene AniList-Bild neben dem TMDB-Eintrag', bannerErlaubt(AL, tm, false, true))
  const liste = new Map([[1, {}], [2, { tmdb: true }], [3, { nurCover: true }]])
  pruefe('ab 18: nur angesehene ohne `tmdb: true` behalten das eigene Bild', [1, 2, 3, 4].map((id) => nurEigenesGeprueft(id, liste)).join() === 'true,false,true,false')
}

const host = (u: string): string => {
  try {
    return new URL(u).host
  } catch {
    return ''
  }
}

/** Angesehen, aber nur das AniList-Bild (kein `tmdb: true`): dieselbe Bedingung wie `setzeAb18Sperre` im Bau. */
const nurEigenesGeprueft = (id: number, geprueft: Geprueft): boolean => geprueft.has(id) && !geprueft.get(id)!.tmdb

/** TMDB-Bild nur das gewählte; AniList-Banner nur wo TMDB keins hat oder dessen Serienbild einen anderen Teil zeigt (`serienbildFremd`, `bau/produkt-regel.ts`) oder nur das AniList-Bild angesehen ist (`eigen`). */
function bannerErlaubt(bannerImage: string, tmdb: string | undefined, fremd: boolean, eigen = false): boolean {
  if (host(bannerImage) === 'image.tmdb.org') return tmdb !== undefined && bannerImage === bannerAdresse(tmdb)
  return host(bannerImage) === 's4.anilist.co' && (tmdb === undefined || fremd || eigen)
}

function pruefeTitel(datei: string, titel: Title[], banner: TmdbBanner): void {
  const bewertungen = ladeBewertungen()
  const erlaubt = new Set(Object.values(SCHLAGWORT_LISTE))
  const geprueft = ladeGeprueft()
  const schlecht = { score: [] as number[], wenigStimmen: [] as string[], schlagwort: [] as string[], banner: [] as number[] }
  /* Cartoons (negative Kennung) tragen TMDB-Schlagworte und -Banner und laufen nicht durch die Regeln (`bau/produkt-regel.ts`). */
  for (const t of titel.filter((x) => x.id >= 0)) {
    if (t.score !== undefined && t.scoreQuelle === undefined) {
      const seite = t.anisearchId === undefined ? undefined : bewertungen.get(t.anisearchId)
      if (seite?.klarwert !== t.score) schlecht.score.push(t.id)
      else if (seite.stimmen < MIN_STIMMEN_BEWERTUNG) schlecht.wenigStimmen.push(`${t.id}:${seite.stimmen}`)
    }
    for (const k of t.keywords ?? []) if (!erlaubt.has(k)) schlecht.schlagwort.push(`${t.id}:${k}`)
    if (!t.bannerImage || t.bannerVon !== undefined) continue // übernommene Banner prüft `check-banner-franchise.ts`
    const tmdb = banner[String(lesekennung(t))]?.p /* Staffel-Titel: Banner liegt am Sammeltitel */
    const { zuordnung, folgen, geteilt } = serienDaten()
    const fremd = tmdb !== undefined && serienbildFremd({ id: lesekennung(t), episodes: t.episodes }, zuordnung, folgen, geteilt)
    if (!bannerErlaubt(t.bannerImage, tmdb, fremd, nurEigenesGeprueft(t.id, geprueft))) schlecht.banner.push(t.id)
  }
  pruefe(`${datei}: jede Bewertung ist der aniSearch-Klarwert (keine von AniList)`, schlecht.score.length === 0, schlecht.score.slice(0, 5))
  pruefe(`${datei}: keine Bewertung unter ${MIN_STIMMEN_BEWERTUNG} Stimmen (Titel:Stimmen)`, schlecht.wenigStimmen.length === 0, schlecht.wenigStimmen.slice(0, 5))
  pruefe(`${datei}: kein Schlagwort außerhalb der Liste`, schlecht.schlagwort.length === 0, schlecht.schlagwort.slice(0, 5))
  pruefe(`${datei}: Banner nur von TMDB oder als Übergang, wo TMDB keins hat`, schlecht.banner.length === 0, schlecht.banner.slice(0, 5))
}

function bestand(): void {
  /* Geteilte TMDB-Filme haben im Bau kein TMDB-Banner (dieselbe Menge wie dort, lib/tmdb-eindeutig.ts). */
  merkeGeteilteFilme(ladeGeteilteFilme(readJson('data/tmdb-titles.json', {})))
  const banner = ohneGeteilteFilme(readJson<TmdbBanner>(BANNER_DATEI, {}), 'Banner')
  for (const datei of ['titles', 'titles-core', 'ohne-synchro']) pruefeTitel(datei, readJson<Title[]>(`public/data/${datei}.json`, []), banner)
  pruefeTitel('woche', readJson<{ titles?: Title[] }>('public/data/woche.json', {}).titles ?? [], banner)
}

/* Der Bestand ist der gebaute (`check:bestand`, direkt nach dem Bau); ohne `--bestand` laufen nur die Einheiten (`check:logic`, vor dem Bau). */
if (process.argv.includes('--bestand')) bestand()
else einheiten()
if (fehler > 0) {
  console.error(`${fehler} Zusicherung(en) verletzt`)
  console.log(`VERSTÖSSE: ${fehler}`)
  process.exit(1)
}
console.log('Bewertung, Schlagworte und Banner stimmen.')
console.log('VERSTÖSSE: 0')
