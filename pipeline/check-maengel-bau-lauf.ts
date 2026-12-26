/**
 * Prozesstest der Bauphase `13-12-maengel.ts` gegen eine Kulisse (`AK_ROOT`, ein Git-Repo): Folgen-, Synopsen-, Termin-, Release- und Handlisten-Dateien werden
 * im echten Format gelesen, `data/maengel.json` entsteht, und die Fortschreibung geht von der **committeten** Vorfassung aus (`git show HEAD:`), nicht von der Datei im Arbeitsverzeichnis.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { todayIso } from '../shared/time.ts'
import { COVER_BEKANNT_DATEI, FOLGEN_FILM_DATEI, TV_FOLGE_OHNE_QUELLE_DATEI } from './lib/maengel-regeln.ts'
import { QUELLE_GESPERRT_DATEI } from './lib/maengel-gesperrt.ts'
import { EINGEFROREN_DATEI } from './lib/katalog-eingefroren.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

type Reg = { zaehler: Record<string, { offen: number; neu: number; behoben: number; rueckfall: number; ausnahme: number }>; zeilen: { t: number; art: string; seit: string; status: string; ereignis?: string }[]; hinweis?: string }

const phase = fileURLToPath(new URL('./bau/13-12-maengel.ts', import.meta.url))
const eindeutig = pathToFileURL(fileURLToPath(new URL('./lib/tmdb-eindeutig.ts', import.meta.url))).href
const wurzel = mkdtempSync(join(tmpdir(), 'maengel-bau-'))
const schreibe = (pfad: string, inhalt: unknown): void => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const git = (...args: string[]) => spawnSync('git', ['-C', wurzel, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' })
const titel = (id: number, ueber: Record<string, unknown> = {}) => ({
  id,
  titleDe: 'T',
  jpYear: 2020,
  coverImage: 'c',
  bannerImage: 'b',
  format: 'TV',
  episodes: 3,
  fsk: 12,
  score: 70,
  studios: ['S'],
  genres: ['G'],
  runtimeMin: 24,
  hasVoices: true,
  dubConfidence: 'high',
  jpEnd: '2020-12-01',
  streams: [{ platform: 'netflix', url: `u${id}`, dub: true }],
  watchLinks: [],
  ...ueber,
})
/* Wie im Bau setzt `ladeQuellen()` vorher die geteilten Filme (Titel 17); die Phase allein liest sie nicht. Das Argument `kulisse` füllt `process.argv[1]`, das `tools/quarantaene.mjs` (Importkette über `08-news-tv.ts`) beim Laden liest. */
const lauf = () =>
  spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', `const e = await import(${JSON.stringify(eindeutig)}); e.merkeGeteilteFilme(new Set(['17'])); await import(${JSON.stringify(pathToFileURL(phase).href)}).then((m) => m.schreibeMaengel())`, 'kulisse'], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8' })
const register = (): Reg => JSON.parse(readFileSync(join(wurzel, 'data/maengel.json'), 'utf8')) as Reg
const schluessel = (r: Reg) => r.zeilen.map((z) => `${z.art}:${z.t}:${z.status}`).sort().join(' ')
const einfach = (id: number, ueber: Record<string, unknown> = {}) => titel(id, { episodes: 1, ...ueber })
const stream = (url: string) => [{ platform: 'netflix', url, dub: true }]

/*
  Titel 1: ohne Cover, läuft noch mit Termin, vollständige Folgenliste, Release bei ADN ohne ADN-Stream.
  Titel 2: 3 Folgen mit einer leeren, ohne Synopse. Titel 33: Synopse in derselben Gruppe wie Titel 1 (33 % 32).
  Titel 4: deutsche Erstausgabe ohne Stream und Verweis, aber mit Disc-Termin (ein Weg). Titel 5: ohne Cover, auf der Handliste.
  Titel 6 und 7: dieselbe Stream-Adresse. Titel 8: läuft noch, Termin heute (Grenze der Zukunft).
  Eine fehlende Datei und ein leerer Titel sehen gleich aus, darum steht die vollständige Liste bei Titel 1 und die lückenhafte bei Titel 2.
*/
const titel1 = (ueber: Record<string, unknown> = {}) => titel(1, { jpEnd: undefined, ...ueber })
const kurz = () => einfach(33)
const erstausgabe = { von: '2022-01-01', synchro: true }
/*
  Titel 60 bis 74: fünf Netflix-Adressen (801 bis 805) mit je zwei fertigen Titeln zu einer Folge und einem dritten zu drei Folgen; die Liste kennt 1 + 1 + 1 (Staffel 3 zählt sie nur bis zum Meldetag).
  60 bis 62: der dritte läuft (Ende heute) → liste-veraltet. 63 bis 65: der dritte endete am Meldetag (Grenze von jpEnd und gemeldetAm). 66 bis 68: der dritte ohne Ende, AniList-Status beendet
  (kein „läuft“ durch eine Vorgabe ''). 69 bis 71: der dritte läuft, die Liste trägt kein gemeldetAm → Befund bleibt. 72 bis 74: der dritte ohne Ende, AniList-Status laufend → liste-veraltet (nur laeuftNoch weiß es).
*/
const heute = todayIso()
const dritte: [number, number, Record<string, unknown>][] = [[60, 801, { jpEnd: heute }], [63, 802, { jpEnd: '2026-03-05' }], [66, 803, { jpEnd: undefined, jpStatus: 'FINISHED' }], [69, 804, { jpEnd: heute }], [72, 805, { jpEnd: undefined, jpStatus: 'RELEASING' }]]
const staffelGruppen = () =>
  dritte.flatMap(([erste, adresse, ende]) =>
    [0, 1, 2].map((i) => einfach(erste + i, { franchiseId: adresse - 700, streams: stream(`https://www.netflix.com/title/${adresse}`), ...(i === 2 ? { episodes: 3, ...ende } : { jpEnd: '2020-12-01' }) })),
  )
const weitere = () => [
  einfach(4, { streams: [], deErstausgabe: erstausgabe }),
  einfach(5, { coverImage: undefined }),
  einfach(6, { streams: stream('dup') }),
  einfach(7, { streams: stream('dup') }),
  einfach(8, { jpEnd: undefined }),
  einfach(9),
  einfach(10, { franchiseId: 50, streams: stream('https://www.netflix.com/title/999') }),
  einfach(11, { franchiseId: 50, streams: stream('https://www.netflix.com/title/999') }),
  titel(12, { franchiseId: 60, streams: stream('f12') }),
  titel(13, { franchiseId: 60, streams: stream('f13') }),
  titel(14, { streams: stream('f14') }),
  einfach(15, { coverImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx15.jpg', bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/15.jpg' }),
  einfach(16, { coverImage: 'https://image.tmdb.org/t/p/w500/j16.jpg' }),
  einfach(17, { coverImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx17.jpg' }),
  einfach(18),
  einfach(19, { franchiseId: 70 }),
  einfach(20, { franchiseId: 70 }),
  ...[21, 22, 23, 24, 25].map((id) => einfach(id, { bannerImage: undefined })),
  ...[26, 27, 28].map((id) => einfach(id, { genres: [], malId: 9000 + id })),
  ...[5_000_001, 5_000_002, 5_000_003, 5_000_004].map((id) => einfach(id, { genres: [] })),
  ...staffelGruppen(),
  einfach(31),
  einfach(34, { coverImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx34.jpg', bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/34.jpg' }),
  einfach(38, { franchiseId: 39, coverImage: 'https://image.tmdb.org/t/p/w500/s38.jpg', bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/38.jpg' }),
  einfach(39),
  einfach(40, { franchiseId: 41, coverImage: 'https://image.tmdb.org/t/p/w500/s40.jpg', bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/40.jpg' }),
  einfach(41),
  einfach(42, { franchiseId: 39, bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/42.jpg' }),
  ...[43, 44, 45, 46, 47].map((id) => einfach(id, { coverImage: `https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx${id}.jpg`, bannerImage: `https://s4.anilist.co/file/anilistcdn/media/anime/banner/${id}.jpg` })),
  einfach(48, { coverImage: 'https://image.tmdb.org/t/p/w500/s48.jpg', bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/48.jpg' }),
  einfach(36, { studios: [] }),
  einfach(37, { studios: [] }),
  ...[29, 30].map((id) => einfach(id, { jpYear: 1992, jpEnd: undefined, episodes: undefined, streams: [{ platform: 'netflix', url: `u${id}` }] })),
]
schreibe('public/data/titles.json', [titel1({ coverImage: undefined }), titel(2), kurz(), ...weitere()])
schreibe('public/data/events.json', [{ titleId: 1, date: '2099-01-01' }, { titleId: 8, date: heute }])
schreibe('public/data/releases.json', [
  { titleId: 1, platform: 'adn', releaseType: 'batch', sources: [{ url: 'https://q' }], schedule: { firstEpisodeDate: '2020-01-01', episodeCount: 3 } },
  { titleId: 9, platform: 'adn', releaseType: 'batch', sprache: 'omu', sources: [{ url: 'https://q' }], schedule: { firstEpisodeDate: '2020-01-01', episodeCount: 1 } },
  ...[12, 13, 14].map((id) => ({ titleId: id, platform: 'netflix', releaseType: 'batch', sources: [{ url: 'https://q' }], schedule: { firstEpisodeDate: '2020-01-01', episodeCount: 6 } })),
  { titleId: 4, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2022-01-01' } },
  { titleId: 18, platform: 'tv', sender: 'Super RTL', releaseType: 'weekly', sources: [{ url: 'https://q' }], schedule: { firstEpisodeDate: '2020-01-01' } },
  { titleId: 19, platform: 'tv', sender: 'Super RTL', releaseType: 'weekly', sources: [{ url: 'https://q' }], schedule: { firstEpisodeDate: '2020-01-01' } },
])
/* Titel 18: eine Sichtung mit Folgentitel, den keine Folgenliste führt → tv-sichtung-ohne-folge (Verdrahtung Bau → Regel, Prüfer Runde 2). */
schreibe('data/tv-programm.json', { sendungen: { k1: { titleId: 18, titel: 'T', folge: 'Ein Lied im Nebel', sender: 'Super RTL', start: '2026-11-13T17:15:00+01:00', ende: '2026-11-13T17:45:00+01:00', gesehenAm: '2026-11-13' }, k2: { titleId: 19, titel: 'T', folge: 'Der Neuanfang der Strohhüte', sender: 'Super RTL', start: '2026-11-13T18:15:00+01:00', ende: '2026-11-13T18:45:00+01:00', gesehenAm: '2026-11-13' } } })
/* Titel 19 und 20 (ein Franchise): Titel 19 sieht einen Folgentitel, den nur die Liste von Titel 20 führt → die Sendung gehört Titel 20, kein Mangel bei 19 (Verdrahtung Titelzuordnung des Baus). */
schreibe('data/tmdb-folgen.json', { 19: { tmdbId: 9019, folgen: [{ s: 1, e: 1, titel: 'Der alte Hafen am Meer' }] }, 20: { tmdbId: 9020, folgen: [{ s: 1, e: 1, titel: 'Der Neuanfang der Strohhüte' }, { s: 1, e: 2, titel: 'Ein ganz anderes Kapitel' }] } })
schreibe('public/data/folgen/1.json', { f: [[1, 'A'], [2, 'B'], [3, 'C']] })
schreibe('public/data/folgen/2.json', { f: [[1, 'A'], [2, ''], [3, 'C']] })
schreibe('public/data/synopses/1.json', { 1: { satz: 'Satz' }, 33: { satz: 'Satz' } })
/* Cartoons (eigene Gruppendateien `c<n>`): -900064 mit Satz; -900033 nur mit Langtext, -900065 mit Reihensatz in derselben Gruppe, -900066 ohne Eintrag → offen. Ohne Cover und Banner: dafür gibt es bei Cartoons keine Zeile. */
schreibe('public/data/cartoons.json', [-900033, -900064, -900065, -900066].map((id) => ({ id, titleDe: 'C', format: 'TV' })))
schreibe('public/data/synopses/c1.json', { [-900033]: { de: 'Langer Text' }, [-900065]: { satz: 'Satz', satzReihe: true } })
schreibe('public/data/synopses/c0.json', { [-900064]: { de: 'Langer Text', satz: 'Satz' } })
for (const id of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]) schreibe(`public/data/synopses/${id}.json`, { [id]: { satz: 'Satz' } })
// Titel 60 bis 74 teilen die Gruppendateien (id % 32) mit den Titeln davor: die Datei einer Gruppe führt alle ihre Titel.
for (const id of [34, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, ...Array.from({ length: 15 }, (_, i) => 60 + i)]) {
  const datei = join(wurzel, 'public/data/synopses', `${id % 32}.json`)
  schreibe(`public/data/synopses/${id % 32}.json`, { ...(existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : {}), [id]: { satz: 'Satz' } })
}
for (const id of [62, 65, 68, 71, 74]) schreibe(`public/data/folgen/${id}.json`, { f: [[1, 'A'], [2, 'B'], [3, 'C']] })
for (const id of [12, 13, 14]) schreibe(`public/data/folgen/${id}.json`, { f: [[1, 'A'], [2, 'B'], [3, 'C']] })
/* Titel 12 und 13: ein Franchise, je 6 Folgen beim Anbieter bei 3 Folgen und einer Schwester von 3 → Ausnahme anbieter-franchise (Verdrahtung franchiseTeile); Titel 14 ohne Franchise bleibt offen. */
/* Titel 10 und 11: ein Franchise, eine Netflix-Adresse mit einer Staffel zu einer Folge, zusammen zwei: staffel-zuordnung (Verdrahtung Bau → Regel). */
const liste3 = (gemeldetAm?: string) => ({ staffeln: [{ folgen: 1 }, { folgen: 1 }, { folgen: 1 }], gemeldetAm })
schreibe('data/anbieter-staffeln.json', { 999: { staffeln: [{ folgen: 1 }], gemeldetAm: '2026-01-01' }, 801: liste3('2026-01-01'), 802: liste3('2026-03-05'), 803: liste3('2026-01-01'), 804: liste3(), 805: liste3('2026-01-01') })
schreibe(COVER_BEKANNT_DATEI, { 5: 'TMDB führt ihn nicht' })
/* Titel 31 (1 Folge, Liste 2) steht auf der Handliste „Film in der Liste“ → Ausnahme film-in-liste; Titel 14 (3 Folgen, Liste 3, ohne Eintrag) ist der offene Gegenfall (Verdrahtung Handliste → Regel). */
schreibe(FOLGEN_FILM_DATEI, { 31: 'Kulisse' })
/* Titel 36 und 37 ohne Studio: 36 steht mit ohneStudio auf der Handliste → Ausnahme ohne-studio-belegt, 37 ohne Eintrag bleibt offen (Verdrahtung Handliste → Regel, N-449). */
schreibe('data/studio-von-hand.yaml', '- id: 36\n  ohneStudio: Kulisse\n  quellen:\n    - https://example.org/36\n')
schreibe('public/data/folgen/31.json', { f: [[1, 'A'], [2, 'B']] })
/* Titel 15: AniList-Cover und -Banner, TMDB hat keins; Titel 16: japanisches Plakat mit Beleg `nurJa`; Titel 17: AniList-Cover, Plakat eines geteilten Films; Titel 34: AniList-Cover und -Banner, Handzeile `ohne: true` (kein Plakateintrag, keine Plakatsuche);
   Titel 38: AniList-Banner, keine eigene Kennung, Plakat aus der Staffelwahl der Reihenserie von Titel 39 → alle fünf Ausnahme bei bild-fremdsprachig (Verdrahtung der Bildbestände).
   Gegenfälle, die offen bleiben: Titel 40 (Reihe von Titel 41, dessen TMDB-Werk ein Film ist — Filme haben keine Staffeln) und Titel 42 (Reihenteil ohne Plakat, also ohne Beleg einer Staffel). */
schreibe('data/tmdb-poster.json', { 15: null, 16: { p: '/j16.jpg', w: 1000, h: 1500, l: 'ja', inhaltAm: '2026-12-01', nurJa: true }, 17: { p: '/g17.jpg', w: 1000, h: 1500, l: 'de' }, 38: { p: '/s38.jpg', w: 1000, h: 1500, l: 'en', inhaltAm: '2026-12-01' }, 40: { p: '/s40.jpg', w: 1000, h: 1500, l: 'en', inhaltAm: '2026-12-01' }, 43: null, 44: null, 45: null, 46: null, 48: null })
/* Titel 43 und 44: Namensabgleich ohne Treffer (`miss`, 43 mit Grund „kein Treffer“) und leere Plakatsuche, AniList-Cover und -Banner → Ausnahme (ohne Kennung kein TMDB-Banner).
   Gegenfälle, die offen bleiben: 45 (`miss` mit `suchfehler`: Abruf gescheitert), 46 (Grund „unsicher“: Kandidaten), 47 (Plakat nie gesucht), 48 (TMDB-Cover, Kennung verworfen wie bei Titel 336). */
schreibe('data/tmdb-poster-grund.json', { 43: { grund: 'kein Treffer' }, 46: { grund: 'unsicher', kandidaten: ['tv/1'] } })
schreibe('data/tmdb-banner.json', { 15: null })
/* Titel 21 bis 25 ohne AniList-Banner: 21 `miss` ohne Kennung, 22 `miss` mit Kennung, 23 kein Eintrag, 24 Handkennung auf `miss` → alle offen („kein Treffer“ ist kein Beleg); 25 `miss` plus `ohne: true` von Hand → Ausnahme (Verdrahtung Bau → Banner-Lookup). */
/* Eigentitel ohne Genre: 5000001 TMDB nur Animation → Ausnahme, 5000002 TMDB mit Komödie (die Phase `genre-aus-tmdb` läuft hier nicht) → offen, 5000003 ohne TMDB-Eintrag → offen, 5000004 TMDB-Werk ohne Kategorien → Ausnahme. */
schreibe('data/tmdb-titles.json', { 21: { miss: true }, 22: { miss: true, tmdbId: 5 }, 24: { miss: true }, 25: { miss: true }, 43: { miss: true }, 44: { miss: true }, 45: { miss: true, suchfehler: true }, 46: { miss: true }, 47: { miss: true }, 48: { miss: true }, 39: { tmdbId: 39, kind: 'tv' }, 41: { tmdbId: 41, kind: 'movie' }, 5000001: { tmdbId: 7, genreIds: [16] }, 5000002: { tmdbId: 8, genreIds: [16, 35] }, 5000004: { tmdbId: 9 } })
schreibe('data/tmdb-von-hand.yaml', '- anilistId: 24\n  tmdbId: 99\n  kind: tv\n  titel: T\n  geprueftAm: "2026-01-01"\n  grund: Kulisse\n- anilistId: 25\n  ohne: true\n  titel: T\n  geprueftAm: "2026-01-01"\n  grund: Kulisse\n- anilistId: 34\n  ohne: true\n  titel: T\n  geprueftAm: "2026-01-01"\n  grund: Kulisse\n')
/* Titel 26: AniList führt ihn selbst mit leerer Genre-Liste → Ausnahme quelle-ohne-genre; 27: AniList hat Genres, im Bestand fehlen sie → offen; 28: leer im eingefrorenen Katalog → Ausnahme (Verdrahtung Bau → Quelle). */
schreibe('data/cache/anilist-media.json', { 9026: { genres: [] }, 9027: { genres: ['Drama'] } })
/* Titel 29 und 30 (ohne dub: sprachurteil-offen ist erwartet): altes Jahr, kein Ende, keine Folgenzahl; AniList-Stand je Kennung RELEASING → Ausnahme laeuft, FINISHED → offen (Verdrahtung Bau → anilistStatus). */
schreibe('data/cache/anilist-by-id.json', { 29: { status: 'RELEASING' }, 30: { status: 'FINISHED' } })
schreibe(EINGEFROREN_DATEI, { eintraege: [{ id: 28, genres: [] }] })
/* Der Import von `luecken-titel.ts` (über `fehlendes`) liest diese Datei schon beim Laden. */
schreibe('data/kino-ankuendigungen.yaml', '[]')
/* Titel 9: Handbeleg „ohne deutschen Ton“ bei ADN → Ausnahme belegtes-nein; Titel 1 hat keinen und bleibt offen. */
schreibe('data/dub-confirmed.yaml', '- anilistId: 9\n  title: T\n  platform: adn\n  dub: false\n  checkedAt: "2026-01-01"\n  note: Kulisse\n')
git('init', '-q')
git('add', '-A')
git('commit', '-q', '-m', 'kulisse')

const l1 = lauf()
pruefe('Lauf 1 endet mit Exit 0', l1.status === 0, l1.stderr.slice(-300))
const r1 = register()
pruefe('Lauf 1: genau die erwarteten Mängel aus den echten Dateiformaten', schluessel(r1) === 'adresse-mehrfach:6:offen adresse-mehrfach:7:offen banner:21:offen banner:22:offen banner:23:offen banner:24:offen bild-fremdsprachig:40:offen bild-fremdsprachig:42:offen bild-fremdsprachig:45:offen bild-fremdsprachig:46:offen bild-fremdsprachig:47:offen bild-fremdsprachig:48:offen cover:1:offen erschienen-ohne-weg:1:offen folgentitel:2:offen folgenzahl-widerspruch:14:offen folgenzahl:30:offen genre:27:offen genre:5000002:offen genre:5000003:offen handlung-satz:-900033:offen handlung-satz:-900065:offen handlung-satz:-900066:offen handlung-satz:2:offen handlung-satz:5000001:offen handlung-satz:5000002:offen handlung-satz:5000003:offen handlung-satz:5000004:offen sprachurteil-offen:29:offen sprachurteil-offen:30:offen staffel-zuordnung:10:offen staffel-zuordnung:11:offen staffel-zuordnung:66:offen staffel-zuordnung:67:offen staffel-zuordnung:68:offen staffel-zuordnung:69:offen staffel-zuordnung:70:offen studio:37:offen termin-fehlt-laufend:62:offen termin-fehlt-laufend:68:offen termin-fehlt-laufend:71:offen termin-fehlt-laufend:74:offen tv-sichtung-ohne-folge:18:offen', schluessel(r1))
pruefe('Lauf 1: Handliste: Cover von Titel 5 ist Ausnahme (nur im Zähler)', r1.zaehler.cover!.ausnahme === 1 && !r1.zeilen.some((z) => z.art === 'cover' && z.t === 5), r1.zaehler.cover)
pruefe('Lauf 1: Handliste Film in der Liste: Titel 31 ist Ausnahme, Titel 14 ohne Eintrag bleibt offen', r1.zaehler['folgenzahl-widerspruch']?.ausnahme === 3 && r1.zeilen.some((z) => z.art === 'folgenzahl-widerspruch' && z.t === 14 && z.status === 'offen') && !r1.zeilen.some((z) => z.art === 'folgenzahl-widerspruch' && z.t === 31), r1.zaehler['folgenzahl-widerspruch'])
pruefe('Lauf 1: Disc-Termin ist ein Weg (kein kein-weg, kein erstausgabe-ohne-weg bei Titel 4)', !r1.zeilen.some((z) => z.t === 4), r1.zeilen.filter((z) => z.t === 4))
pruefe('Lauf 1: Termin am heutigen Tag zählt als künftig (kein termin-fehlt-laufend bei Titel 8)', !r1.zeilen.some((z) => z.t === 8), r1.zeilen.filter((z) => z.t === 8))
pruefe('Lauf 1: Erstlauf kennt kein „neu“', Object.values(r1.zaehler).every((z) => z.neu === 0) && r1.zeilen.every((z) => !z.ereignis), r1)
pruefe('Lauf 1: erschienen-ohne-weg: Titel 1 offen, Titel 9 (Handbeleg dub:false) Ausnahme', r1.zaehler['erschienen-ohne-weg']?.offen === 1 && r1.zaehler['erschienen-ohne-weg']?.ausnahme === 1, r1.zaehler['erschienen-ohne-weg'])
pruefe('Lauf 1: studio: Titel 36 (ohneStudio von Hand) ist Ausnahme, Titel 37 ohne Eintrag bleibt offen (N-449)', r1.zaehler.studio?.offen === 1 && r1.zaehler.studio?.ausnahme === 1 && !r1.zeilen.some((z) => z.art === 'studio' && z.t === 36), r1.zaehler.studio)
pruefe('Lauf 1: alle 28 Arten im Zähler', Object.keys(r1.zaehler).length === 28, Object.keys(r1.zaehler))
pruefe('Lauf 1: bild-fremdsprachig: Titel 15 (TMDB ohne Bild), 16 (nur japanisch), 17 (geteilter Film), 34 (Handzeile „TMDB führt ihn nicht“) und 38 (nur Staffel der Reihenserie), 43 und 44 (Namensabgleich und Plakatsuche ohne Treffer) sind Ausnahme, 45 bis 48 bleiben offen', r1.zaehler['bild-fremdsprachig']?.offen === 6 && r1.zaehler['bild-fremdsprachig']?.ausnahme === 7, r1.zaehler['bild-fremdsprachig'])

pruefe('Lauf 1: genre: Titel 26, 28 Ausnahme, 27 offen; Eigentitel 5000001 und 5000004 Ausnahme (TMDB ohne Genre), 5000002 und 5000003 offen', r1.zaehler.genre?.offen === 3 && r1.zaehler.genre?.ausnahme === 4, r1.zaehler.genre)
pruefe('Lauf 1: banner: Titel 25 (von Hand belegt „ohne TMDB“) ist Ausnahme, 21 bis 24 bleiben offen', r1.zaehler.banner?.offen === 4 && r1.zaehler.banner?.ausnahme === 1, r1.zaehler.banner)

/* Vorfassung altern lassen und committen; Titel 1 bekommt sein Cover, Titel 3 ist neu ohne Banner. */
schreibe('data/maengel.json', readFileSync(join(wurzel, 'data/maengel.json'), 'utf8').replaceAll(/"seit":"[\d-]+"/g, '"seit":"2026-01-01"'))
git('add', '-A')
git('commit', '-q', '-m', 'vorfassung')
schreibe('public/data/synopses/3.json', { 3: { satz: 'Satz' }, 67: { satz: 'Satz' } })
schreibe('public/data/synopses/c2.json', { [-900066]: { satz: 'Satz' } })
schreibe('public/data/titles.json', [titel1(), titel(2), kurz(), einfach(3, { bannerImage: undefined }), ...weitere()])
pruefe('Lauf 2 endet mit Exit 0', lauf().status === 0)
const r2 = register()
pruefe('Lauf 2: Cover behoben, Banner von Titel 3 neu, Satz des Cartoons -900066 da (behoben, nicht abwesend), Rest bleibt', schluessel(r2) === 'adresse-mehrfach:6:offen adresse-mehrfach:7:offen banner:21:offen banner:22:offen banner:23:offen banner:24:offen banner:3:offen bild-fremdsprachig:40:offen bild-fremdsprachig:42:offen bild-fremdsprachig:45:offen bild-fremdsprachig:46:offen bild-fremdsprachig:47:offen bild-fremdsprachig:48:offen cover:1:behoben erschienen-ohne-weg:1:offen folgentitel:2:offen folgenzahl-widerspruch:14:offen folgenzahl:30:offen genre:27:offen genre:5000002:offen genre:5000003:offen handlung-satz:-900033:offen handlung-satz:-900065:offen handlung-satz:-900066:behoben handlung-satz:2:offen handlung-satz:5000001:offen handlung-satz:5000002:offen handlung-satz:5000003:offen handlung-satz:5000004:offen sprachurteil-offen:29:offen sprachurteil-offen:30:offen staffel-zuordnung:10:offen staffel-zuordnung:11:offen staffel-zuordnung:66:offen staffel-zuordnung:67:offen staffel-zuordnung:68:offen staffel-zuordnung:69:offen staffel-zuordnung:70:offen studio:37:offen termin-fehlt-laufend:62:offen termin-fehlt-laufend:68:offen termin-fehlt-laufend:71:offen termin-fehlt-laufend:74:offen tv-sichtung-ohne-folge:18:offen', schluessel(r2))
pruefe('Lauf 2: `seit` der offenen Zeile bleibt aus der Vorfassung', r2.zeilen.find((z) => z.art === 'handlung-satz')!.seit === '2026-01-01', r2.zeilen)
pruefe('Lauf 2: Zähler neu 1 (banner), behoben 1 (cover)', r2.zaehler.banner!.neu === 1 && r2.zaehler.cover!.behoben === 1, r2.zaehler)
pruefe('Lauf 2: Ereignis nur an der neuen Zeile', r2.zeilen.filter((z) => z.ereignis).map((z) => `${z.art}:${z.t}:${z.ereignis}`).join() === 'banner:3:neu', r2.zeilen)

/* Neuversuch ohne Commit (commit-data.sh): die Vorfassung bleibt der committete Stand, nicht das Ergebnis von Lauf 2. */
pruefe('Lauf 3 (Neuversuch): gleiches Ergebnis, `ereignis` und neu/behoben bleiben', lauf().status === 0 && JSON.stringify(register()) === JSON.stringify(r2), register().zaehler.banner)

/* Kaputte Vorfassung: kein Abbruch, alles gilt als Bestand, der Hinweis steht im Register und im Log. */
schreibe('data/maengel.json', '{kaputt')
git('add', '-A')
git('commit', '-q', '-m', 'kaputt')
const l4 = lauf()
const r4 = register()
pruefe('Lauf 4 (kaputte Vorfassung): Exit 0, kein Abbruch', l4.status === 0, l4.stderr.slice(-300))
pruefe('Lauf 4: alles Bestand (kein neu, kein Rückfall), Hinweis gesetzt', r4.zeilen.every((z) => !z.ereignis) && Object.values(r4.zaehler).every((z) => z.neu === 0 && z.rueckfall === 0) && /nicht lesbar/.test(r4.hinweis ?? ''), r4.hinweis)
pruefe('Lauf 4: Warnung im Log', /nicht lesbar/.test(l4.stdout + l4.stderr), l4.stdout.slice(-200))
pruefe('Lauf 5: nächster Bau mit lesbarer Vorfassung hat keinen Hinweis mehr', (() => {
  schreibe('data/maengel.json', JSON.stringify(r2))
  git('add', '-A')
  git('commit', '-q', '-m', 'wieder lesbar')
  return lauf().status === 0 && register().hinweis === undefined
})())

/* Handliste „Folgentitel in keiner Quelle“ (19.12.2026): Titel 18 gelistet → Ausnahme (nur im Zähler); ein anderer Eintrag (Titel 19, dessen Sendung zu Titel 20 gehört) lässt Titel 18 offen (Verdrahtung Handliste → Regel). */
const tvArt = (r: Reg) => r.zaehler['tv-sichtung-ohne-folge']!
schreibe(TV_FOLGE_OHNE_QUELLE_DATEI, { 18: 'Kulisse' })
const l6 = lauf()
const r6 = register()
pruefe('Lauf 6: Titel 18 auf der Handliste ist Ausnahme, Zeile nicht mehr offen', l6.status === 0 && tvArt(r6).offen === 0 && tvArt(r6).ausnahme === 1 && !r6.zeilen.some((z) => z.art === 'tv-sichtung-ohne-folge' && z.t === 18 && z.status === 'offen'), tvArt(r6))
schreibe(TV_FOLGE_OHNE_QUELLE_DATEI, { 19: 'Kulisse' })
const l7 = lauf()
const r7 = register()
pruefe('Lauf 7: Titel 18 nicht auf der Handliste bleibt offen', l7.status === 0 && tvArt(r7).offen === 1 && tvArt(r7).ausnahme === 0 && r7.zeilen.some((z) => z.art === 'tv-sichtung-ohne-folge' && z.t === 18 && z.status === 'offen'), tvArt(r7))

/* Handliste der gesperrten Quellen (Prüfer-Auflage PR 7433, Befund 1): Titel 18 gelistet → Zeile `blockiert` mit Host, Grund und Beleg, nicht `offen`;
   ein ungültiger Eintrag sperrt nichts und steht als Warnung im Log; ein Eintrag für einen anderen Titel lässt Titel 18 offen (Verdrahtung Handliste → Kontext des Baus). */
const gesperrt = (je: Record<string, unknown>) => schreibe(QUELLE_GESPERRT_DATEI, { 'tv-sichtung-ohne-folge': je })
const sperre = { quelle: 'plus.rtl.de', grund: 'Kulisse: Quelle nicht lesbar', beleg: '2026-12-19 Kulisse' }
gesperrt({ 18: sperre })
const l8 = lauf()
const r8 = register()
const z8 = r8.zeilen.find((z) => z.art === 'tv-sichtung-ohne-folge' && z.t === 18)
pruefe('Lauf 8: Titel 18 auf der Handliste der gesperrten Quellen: Zeile `blockiert` mit Host, nicht `offen`', l8.status === 0 && z8?.status === 'blockiert' && (z8 as { quelle?: string }).quelle === 'plus.rtl.de', z8)
pruefe('Lauf 8: Zähler führt ihn unter `blockiert`, nicht unter `offen`', (tvArt(r8) as { blockiert?: number }).blockiert === 1 && tvArt(r8).offen === 0, tvArt(r8))
pruefe('Lauf 8: das Log nennt die Zahl der blockierten Mängel', /1 blockiert \(Quelle gesperrt\)/.test(l8.stdout + l8.stderr), (l8.stdout + l8.stderr).slice(-300))
schreibe(QUELLE_GESPERRT_DATEI, { 'tv-sichtung-ohne-folge': { 18: { quelle: 'plus.rtl.de', grund: 'Kulisse' } }, 'gibt-es-nicht': { 18: sperre } })
const l9 = lauf()
const r9 = register()
pruefe('Lauf 9: ungültiger Eintrag sperrt nichts (Titel 18 bleibt `offen`) und der Bau endet nicht', l9.status === 0 && tvArt(r9).offen === 1 && r9.zeilen.some((z) => z.art === 'tv-sichtung-ohne-folge' && z.t === 18 && z.status === 'offen'), tvArt(r9))
pruefe('Lauf 9: der Fehler der Handliste steht als Warnung im Log (Datei, Art und Kennung)', new RegExp(`${QUELLE_GESPERRT_DATEI}: tv-sichtung-ohne-folge 18: .*beleg`).test(l9.stdout + l9.stderr) && /gibt-es-nicht: unbekannte Mangelart/.test(l9.stdout + l9.stderr), (l9.stdout + l9.stderr).slice(-400))
gesperrt({ 19: sperre })
rmSync(join(wurzel, 'public/data/cartoons.json'))
const l10 = lauf()
pruefe('Lauf 10: ohne Cartoon-Datei läuft der Bau weiter, ihre offenen Zeilen gelten als abwesend', l10.status === 0 && register().zeilen.filter((z) => z.t < 0).map((z) => z.status).sort().join() === 'abwesend,abwesend,behoben', l10.stderr.slice(-300))
pruefe('Lauf 10: Eintrag für einen anderen Titel lässt Titel 18 `offen`', l10.status === 0 && register().zeilen.some((z) => z.art === 'tv-sichtung-ohne-folge' && z.t === 18 && z.status === 'offen'), tvArt(register()))

if (verletzt) {
  console.error(`${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('Mängel-Bauphase: alle Prüfungen bestanden')
