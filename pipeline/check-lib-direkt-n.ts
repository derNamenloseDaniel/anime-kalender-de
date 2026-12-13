/**
 * Direkte Tests für zwölf Funktionen aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, `modulGetestet`):
 * `titelAnAdresse`, `reihennummer` (anbieter-zuschnitt), `artikelNummer`, `bestandsTreffer` (anime2you-entwurf), `ergebnisseZu`, `releasesLaden` (aussagen-abgleich),
 * `crunchyrollZeilen`, `artikelDaten` (aussagen-crunchyroll), `ladeAnisearchMal`, `ladeAnisearchKatalog` (anisearch-verworfen), `holeAnisearchCover`, `anisearchCoverAusCache` (anisearch-cover).
 *
 * Kein Netz: der AniList-Abruf läuft über eine gefälschte `globalThis.fetch`, die Dateien liegen in einer Wegwerf-Wurzel unter dem Temp-Ordner (`AK_ROOT`), die Ladefunktionen
 * bekommen eine eingespeiste `lies`-Funktion. Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder.
 * Aufruf: `npx tsx pipeline/check-lib-direkt-n.ts`.
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Die Wurzel muss stehen, bevor `util.ts` (und mit ihm jede Lib-Datei) geladen wird: `ROOT` liest `AK_ROOT` beim Import. */
const wurzel = mkdtempSync(join(tmpdir(), 'ak-lib-direkt-n-'))
process.env.AK_ROOT = wurzel

const { titelAnAdresse, reihennummer } = await import('./lib/anbieter-zuschnitt.ts')
const { artikelNummer, bestandsTreffer } = await import('./lib/anime2you-entwurf.ts')
const { ergebnisseZu, releasesLaden } = await import('./lib/aussagen-abgleich.ts')
const { artikelDaten, crunchyrollZeilen } = await import('./lib/aussagen-crunchyroll.ts')
const { ladeAnisearchKatalog, ladeAnisearchMal } = await import('./lib/anisearch-verworfen.ts')
const { anisearchCoverAusCache, holeAnisearchCover } = await import('./lib/anisearch-cover.ts')
const { Katalog } = await import('./lib/aussagen-zuordnung.ts')
type Aussage = import('./lib/aussagen.ts').Aussage
type AusgabeTitel = import('./lib/aussagen-abgleich.ts').AusgabeTitel
type BestandRelease = import('./lib/aussagen-abgleich.ts').BestandRelease
type ZuschnittTitel = import('./lib/anbieter-zuschnitt.ts').ZuschnittTitel
type FranchiseMember = import('../shared/franchise-typ.ts').FranchiseMember
type GespeicherterVorschlag = import('./lib/anime2you-bestand.ts').GespeicherterVorschlag
type AniListMedia = import('./lib/anilist.ts').AniListMedia

const echtesFetch = globalThis.fetch
const datei = (...teile: string[]): string => join(wurzel, ...teile)
const schreibe = (teile: string[], inhalt: unknown): void => {
  mkdirSync(datei(...teile.slice(0, -1)), { recursive: true })
  writeFileSync(datei(...teile), JSON.stringify(inhalt))
}

// ---------------------------------------------------------------------------------------------------------
// titelAnAdresse: Titel einer Netflix-Adresse in Ausstrahlungsreihenfolge, ohne Filme und Musik
// ---------------------------------------------------------------------------------------------------------
const netflix = (kennung: number, sprache = ''): { platform: 'netflix'; url: string } => ({ platform: 'netflix', url: `https://www.netflix.com/${sprache}title/${kennung}` })
const zt = (id: number, rest: Partial<ZuschnittTitel>): ZuschnittTitel => ({ id, episodes: 12, format: 'TV', streams: [], ...rest })
const eingabe: ZuschnittTitel[] = [
  zt(9, { jpStart: '2024-03-03', streams: [netflix(111)] }),
  zt(20, { jpStart: '2022-01-01', streams: [netflix(111)] }),
  zt(40, { format: 'MOVIE', jpStart: '2021-01-01', streams: [netflix(111)] }),
  zt(41, { format: 'MUSIC', jpStart: '2021-02-01', streams: [netflix(111)] }),
  zt(50, { jpStart: '2020-01-01', streams: [netflix(222)] }),
  zt(60, { jpStart: '2019-01-01', streams: undefined as never }), // der Bestand darf das Feld auslassen
  zt(61, { jpStart: '2018-01-01' }), // streams leer
  zt(10, { jpStart: '2012-01-01', streams: [netflix(111, 'de/')] }),
  zt(30, { format: 'ONA', jpStart: '2023-01-01', streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0X/', seite: 'https://www.netflix.com/title/111' }] }),
  zt(8, { jpStart: '2024-03-03', streams: [netflix(111)] }),
  zt(70, { format: 'OVA', jpYear: 2022, streams: [netflix(111)] }),
]
assert.deepEqual(
  titelAnAdresse('111', eingabe).map((t) => t.id),
  [10, 70, 20, 30, 8, 9],
  'titelAnAdresse: Filme (40), Musik (41), andere Adresse (50) und fehlende oder leere Streams (60, 61) fallen weg; Sprachpfad (10) und Netflix in `seite` (30) zählen; Jahr ohne Tag (70) steht vor dem Starttag 2022-01-01 (20); gleicher Start nach Kennung (8 vor 9)',
)
assert.deepEqual(titelAnAdresse('222', eingabe).map((t) => t.id), [50], 'titelAnAdresse: andere Kennung, anderer Titel')
assert.deepEqual(titelAnAdresse('333', eingabe), [], 'titelAnAdresse: Adresse ohne Titel')
assert.deepEqual(eingabe.map((t) => t.id), [9, 20, 40, 41, 50, 60, 61, 10, 30, 8, 70], 'titelAnAdresse: die Eingabeliste bleibt unsortiert')

// ---------------------------------------------------------------------------------------------------------
// reihennummer: Staffelnummer der Reihe; Text, wenn sie fehlt oder die Glieder verschieden zählen
// ---------------------------------------------------------------------------------------------------------
const glied = (id: number, name: string, jpStart: string): FranchiseMember => ({ id, name, format: 'TV', episodes: 12, jpStart })
const reihe: FranchiseMember[] = [
  glied(1, 'Serie', '2012-01-01'),
  glied(2, 'Serie Staffel 2', '2022-01-01'),
  glied(3, 'Serie Staffel 3', '2023-01-01'),
  glied(4, 'Serie Staffel 2 - Teil 2', '2022-07-01'),
]
assert.equal(reihennummer(reihe, [2]), 2, 'reihennummer: ein Glied, Staffel 2')
assert.equal(reihennummer(reihe, [3]), 3, 'reihennummer: ein Glied, Staffel 3')
assert.equal(reihennummer(reihe, [2, 4]), 2, 'reihennummer: zwei Glieder derselben Staffel (Teil 1 und Teil 2) geben eine Zahl')
assert.equal(reihennummer(reihe, [3, 2]), 'unsere Zählung nennt die Glieder Staffel 3 und 2', 'reihennummer: verschiedene Staffeln, Reihenfolge der Glieder')
assert.equal(reihennummer(reihe, [2, 3]), 'unsere Zählung nennt die Glieder Staffel 2 und 3', 'reihennummer: verschiedene Staffeln, andere Reihenfolge')
assert.equal(reihennummer(reihe, [99]), 'keine Staffelnummer der Reihe für die Glieder', 'reihennummer: Kennung nicht in der Reihe')
assert.equal(reihennummer(reihe, [99, 98]), 'keine Staffelnummer der Reihe für die Glieder', 'reihennummer: keine der Kennungen in der Reihe')
assert.equal(reihennummer(reihe, [99, 3]), 3, 'reihennummer: eine unbekannte Kennung neben einer bekannten zählt nicht mit')
assert.equal(reihennummer([glied(1, 'Einzeln', '2020-01-01'), { ...glied(2, 'Einzeln Film', '2021-01-01'), format: 'MOVIE' }], [1]), 'keine Staffelnummer der Reihe für die Glieder', 'reihennummer: eine Reihe mit nur einer Staffel hat keine Nummer')
assert.equal(reihennummer([], [1, 2]), 'keine Staffelnummer der Reihe für die Glieder', 'reihennummer: leere Reihe')

// ---------------------------------------------------------------------------------------------------------
// artikelNummer, bestandsTreffer
// ---------------------------------------------------------------------------------------------------------
assert.equal(artikelNummer('https://www.anime2you.de/news/1059480/yaiba-samurai-legend/'), '1059480', 'artikelNummer: Adresse mit Slug')
assert.equal(artikelNummer('/news/77'), '77', 'artikelNummer: nur der Pfad, Nummer am Ende')
assert.equal(artikelNummer('https://www.anime2you.de/news/12/zu/news/34/'), '12', 'artikelNummer: die erste Nummer gilt')
assert.equal(artikelNummer('https://www.anime2you.de/news/abc/x/'), undefined, 'artikelNummer: keine Ziffern nach /news/')
assert.equal(artikelNummer('https://www.anime2you.de/kategorie/1059480/'), undefined, 'artikelNummer: Ziffern, aber kein /news/')
assert.equal(artikelNummer(''), undefined, 'artikelNummer: leere Adresse')

const yaiba: GespeicherterVorschlag = {
  titel: 'YAIBA: Samurai Legend',
  art: 'start',
  plattform: 'tv',
  anbieter: null,
  sender: 'ProSieben MAXX',
  datum: '2026-11-05',
  uhrzeit: '18:25',
  wochentage: null,
  sprache: 'deutsch',
  folgen: null,
  zitat: 'Zitat',
  unsicher: null,
  wochentag: 'Donnerstag',
  warnungen: [],
  artikelId: '1059480',
  artikel: 'YAIBA startet',
  quelle: 'https://www.anime2you.de/news/1059480/x/',
  veroeffentlicht: '2026-10-09',
  gelesenAm: '2026-10-11',
}
type Eintrag = Parameters<typeof bestandsTreffer>[1][number]
const eintrag = (slug: string, rest: Partial<Eintrag>): Eintrag => ({ slug, titel: ['YAIBA: Samurai Legend'], platform: 'tv', sender: 'ProSieben MAXX', datum: '2026-11-05', artikel: [], ...rest })
const andererTag = eintrag('yaiba-anderer-tag', { datum: '2026-12-01' })
const andererSender = eintrag('yaiba-anderer-sender', { sender: 'RTL ZWEI' })
const anderesWerk = eintrag('anderes-werk', { titel: ['Dororo'] })
const richtig = eintrag('yaiba-richtig', {})
const nochmal = eintrag('yaiba-nochmal', {})
assert.equal(bestandsTreffer(yaiba, [andererTag, andererSender, anderesWerk, richtig, nochmal]), richtig, 'bestandsTreffer: der erste Eintrag mit Titel, Weg, Sender und Tag, nicht der erste Titeltreffer')
assert.equal(bestandsTreffer(yaiba, [andererTag, andererSender, anderesWerk]), undefined, 'bestandsTreffer: je Eintrag fehlt genau eine der drei Bedingungen')
assert.equal(bestandsTreffer(yaiba, []), undefined, 'bestandsTreffer: leerer Bestand')
assert.equal(bestandsTreffer(yaiba, [eintrag('x', { platform: 'netflix' })]), undefined, 'bestandsTreffer: anderer Weg')
const zweiter = eintrag('titel-in-zweiter-schreibweise', { titel: ['Yaiba', 'yaiba samurai-legend'] })
assert.equal(bestandsTreffer(yaiba, [anderesWerk, zweiter]), zweiter, 'bestandsTreffer: der Titel darf der zweite von `search`/`titleDe` sein, Groß- und Satzzeichen zählen nicht')
assert.equal(bestandsTreffer(yaiba, [eintrag('sender-klein', { sender: 'prosieben  maxx' })])?.slug, 'sender-klein', 'bestandsTreffer: Sender ohne Rücksicht auf Schreibweise gleich')
assert.equal(bestandsTreffer(yaiba, [eintrag('ohne-sender', { sender: undefined })]), undefined, 'bestandsTreffer: Fernsehen verlangt den Sender, fehlt er im Bestand, ist es kein Treffer')
const netflixVorschlag: GespeicherterVorschlag = { ...yaiba, plattform: 'netflix', sender: null }
const streamEintrag = eintrag('stream', { platform: 'netflix', sender: 'Egal' })
assert.equal(bestandsTreffer(netflixVorschlag, [eintrag('tv-gleicher-titel', {}), streamEintrag]), streamEintrag, 'bestandsTreffer: außerhalb von Fernsehen zählt der Sender nicht')
assert.equal(bestandsTreffer({ ...yaiba, datum: null }, [eintrag('ohne-tag', { datum: undefined })]), undefined, 'bestandsTreffer: ohne Tag kein Treffer, auch nicht gegen einen Eintrag ohne Tag')

// ---------------------------------------------------------------------------------------------------------
// ergebnisseZu: Zuordnung oder Grund fürs Offenbleiben, dazu der Abgleich mit dem Bestand, je Aussage in Reihenfolge
// ---------------------------------------------------------------------------------------------------------
const aussage = (titel: string, rest: Partial<Aussage>): Aussage => ({
  quelle: { url: 'https://www.anime2you.de/news/1/x/', veroeffentlicht: '2026-10-02', leser: 'anime2you-sammel' },
  titel,
  art: 'start',
  plattformen: ['netflix'],
  deutsch: 'ja',
  konfidenz: 0.9,
  gruende: [],
  zitat: `»${titel}«`,
  ...rest,
})
const katalogTitel: AusgabeTitel[] = [
  { id: 1, titleEn: 'Alpha Hero', jpStart: '2026-10-04', format: 'TV' },
  { id: 2, titleEn: 'Beta Quest', jpStart: '2026-09-30', format: 'TV', ohneSynchro: true, ankuendigung: { omuAb: '2026-10-01', synchro: '2026-11-01' } },
  { id: 3, titleEn: 'Gamma Tale', jpStart: '2026-10-10', format: 'TV' },
]
const titelKarte = new Map<number, AusgabeTitel>(katalogTitel.map((t) => [t.id, t]))
const release = (slug: string, titleId: number, platform: string, tag: string): BestandRelease[number] => ({ slug, titleId, platform, schedule: { firstEpisodeDate: tag } })
const bestandReleases: BestandRelease = [
  release('beta-cr', 2, 'crunchyroll', '2026-10-09'),
  release('beta-nf-a', 2, 'netflix', '2026-10-01'),
  release('beta-nf-b', 2, 'netflix', '2026-10-02'),
  release('alpha-nf', 1, 'netflix', '2026-10-05'),
]
const ergebnisse = ergebnisseZu(
  [
    aussage('Alpha Hero', { datum: '2026-10-05' }),
    aussage('Zzz Unbekannt', { datum: '2026-10-05' }),
    aussage('Beta Quest', { datum: '2026-10-09' }),
    aussage('Gamma Tale', { datum: '2026-10-10' }),
  ],
  new Katalog(katalogTitel),
  titelKarte,
  bestandReleases,
  [],
)
assert.deepEqual(ergebnisse.map((e) => e.titel), ['Alpha Hero', 'Zzz Unbekannt', 'Beta Quest', 'Gamma Tale'], 'ergebnisseZu: eine Zeile je Aussage in der Reihenfolge der Eingabe')
assert.deepEqual(
  ergebnisse[0]!.zuordnung,
  { anilistId: 1, name: 'Alpha Hero', wie: 'name-genau', abstandTage: 1 },
  'ergebnisseZu: Zuordnung mit Tagesabstand zum Japan-Start',
)
assert.equal('offen' in ergebnisse[0]!, false, 'ergebnisseZu: eine Zuordnung hat kein Feld `offen`')
assert.deepEqual(
  ergebnisse[0]!.bestand,
  { status: 'bekannt', release: { slug: 'alpha-nf', firstEpisodeDate: '2026-10-05' }, hatSynchroBelege: true },
  'ergebnisseZu: Release am selben Tag beim selben Anbieter ist bekannt',
)
assert.equal('zuordnung' in ergebnisse[1]!, false, 'ergebnisseZu: ohne Treffer kein Feld `zuordnung`')
assert.deepEqual(ergebnisse[1]!.offen, { grund: 'kein Titel mit diesem Namen', kandidaten: [] }, 'ergebnisseZu: Grund fürs Offenbleiben')
assert.deepEqual(ergebnisse[1]!.bestand, { status: 'ohne-zuordnung' }, 'ergebnisseZu: ohne Zuordnung kein Bestandsvergleich')
assert.equal(ergebnisse[2]!.zuordnung?.anilistId, 2, 'ergebnisseZu: zweite Aussage mit Zuordnung')
assert.deepEqual(
  ergebnisse[2]!.bestand,
  {
    status: 'abweichend',
    release: { slug: 'beta-nf-a', firstEpisodeDate: '2026-10-01' },
    ankuendigung: { omuAb: '2026-10-01', synchro: '2026-11-01' },
    hatSynchroBelege: false,
  },
  'ergebnisseZu: anderer Tag beim selben Anbieter ist abweichend, das erste Release des Anbieters zählt (nicht das von Crunchyroll), Ankündigung und fehlende Synchro-Belege kommen aus der Titelkarte',
)
assert.deepEqual(ergebnisse[3]!.bestand, { status: 'neu', hatSynchroBelege: true }, 'ergebnisseZu: ohne Release des Titels ist der Start neu und trägt kein `release`')
assert.equal(ergebnisse[3]!.zitat, '»Gamma Tale«', 'ergebnisseZu: die Felder der Aussage bleiben erhalten')
assert.deepEqual(ergebnisseZu([], new Katalog(katalogTitel), titelKarte, bestandReleases, []), [], 'ergebnisseZu: keine Aussagen, keine Ergebnisse')

// ---------------------------------------------------------------------------------------------------------
// releasesLaden: die Releases aus dem Bestand der Wurzel, ohne Datei eine leere Liste
// ---------------------------------------------------------------------------------------------------------
const releaseDatei = ['public', 'data', 'releases.json']
assert.deepEqual(releasesLaden(), [], 'releasesLaden: ohne Datei eine leere Liste')
const zweiReleases = [release('r-eins', 1, 'netflix', '2026-10-05'), release('r-zwei', 2, 'crunchyroll', '2026-10-09')]
schreibe(releaseDatei, zweiReleases)
assert.deepEqual(releasesLaden(), zweiReleases, 'releasesLaden: beide Releases unverändert und in Reihenfolge')
rmSync(datei(...releaseDatei))
assert.deepEqual(releasesLaden(), [], 'releasesLaden: nach dem Entfernen wieder leer (kein Zwischenspeicher)')

// ---------------------------------------------------------------------------------------------------------
// crunchyrollZeilen, artikelDaten
// ---------------------------------------------------------------------------------------------------------
const lineupSeite =
  'VORSPANN<script>a()</script><div id="app"><nav>Menü Start</nav><h1 class="t">Lineup Herbst</h1><p>Einleitung   mit  Lücke</p>' +
  '<h2>Magic Knight Rayearth</h2><h6>Sechs</h6><p>OmU: 7. Oktober<br>DE: TBA</p><style>.x{}</style><ul><li>Fisch &amp; Chips</li>' +
  '<li>&quot;zitiert&quot; &#39;a&#x27;</li></ul><p>Pfeil&#8211;Strich&nbsp;Ende</p><div>Eins</div><div>Zwei</div><footer>Fuß</footer><script>var x=1</script></div>'
assert.deepEqual(
  crunchyrollZeilen(lineupSeite),
  ['## Lineup Herbst', 'Einleitung mit Lücke', '## Magic Knight Rayearth', '## Sechs', 'OmU: 7. Oktober', 'DE: TBA', 'Fisch & Chips', '"zitiert" \'a’', 'Pfeil–Strich Ende', 'Eins', 'Zwei'],
  'crunchyrollZeilen: ab #app, ohne Skript, Menü und Fuß, Überschriften als „## “, Zeilenumbruch an Absatz und <br>, Entitäten gelesen, Leerraum zusammengefasst',
)
assert.deepEqual(crunchyrollZeilen('<h2>Alpha</h2>erste<hr>zweite'), ['## Alpha', 'erste', 'zweite'], 'crunchyrollZeilen: ohne #app zählt die ganze Seite, <hr> trennt')
assert.deepEqual(crunchyrollZeilen(''), [], 'crunchyrollZeilen: leere Seite')
assert.deepEqual(crunchyrollZeilen('<div id="app"><p> </p><p>&nbsp;</p></div>'), [], 'crunchyrollZeilen: leere Zeilen fallen weg')

const jsonLd = (pub: string, mod: string | undefined, ueberschrift: string): string =>
  `<script type="application/ld+json">{"@type":"NewsArticle","headline":"${ueberschrift}","datePublished":"${pub}"${mod ? `,"dateModified":"${mod}"` : ''}}</script>`
assert.deepEqual(
  artikelDaten(jsonLd('2026-10-02T08:00:00.000Z', '2026-10-05T10:30:00.000Z', 'Crunchyroll Anime-Lineup der Herbst-Season 2026')),
  { veroeffentlicht: '2026-10-02', aktualisiert: '2026-10-05', ueberschrift: 'Crunchyroll Anime-Lineup der Herbst-Season 2026' },
  'artikelDaten: Tage auf zehn Zeichen gekürzt, Überschrift unverändert',
)
assert.deepEqual(
  artikelDaten(jsonLd('2026-09-18T07:15:00Z', undefined, 'Synchros für Herbst 2026')),
  { veroeffentlicht: '2026-09-18', ueberschrift: 'Synchros für Herbst 2026' },
  'artikelDaten: ohne Änderungsdatum fehlt das Feld ganz (kein undefined-Wert)',
)
assert.deepEqual(artikelDaten('<html></html>'), { veroeffentlicht: '', ueberschrift: '' }, 'artikelDaten: Seite ohne JSON-LD')
assert.deepEqual(
  artikelDaten('{"dateModified":"2026-10-05T10:30:00Z","headline":"Nur Änderung"}'),
  { veroeffentlicht: '', aktualisiert: '2026-10-05', ueberschrift: 'Nur Änderung' },
  'artikelDaten: Änderungsdatum ohne Veröffentlichungsdatum',
)

// ---------------------------------------------------------------------------------------------------------
// ladeAnisearchMal, ladeAnisearchKatalog: mit eingespeister `lies`-Funktion und über den Standard (Wegwerf-Wurzel)
// ---------------------------------------------------------------------------------------------------------
const MAL_DATEI = 'data/anisearch-mal.json'
const KATALOG_DATEI = 'data/anisearch-ids-katalog.json'
const VERWORFEN_DATEI = 'data/anisearch-mal-verworfen.json'
const lieferant = (daten: Record<string, unknown>, gelesen: string[] = []) =>
  (<T>(pfad: string, fallback: T): T => {
    gelesen.push(pfad)
    return (daten[pfad] as T | undefined) ?? fallback
  }) as typeof import('./lib/util.ts').readJson

const malVerworfen = {
  '100': { anisearch: 5000, grund: 'falsches Paar' },
  '200': { anisearch: 9999, grund: 'anderes Paar zur selben MAL-Kennung' },
  '400': { anisearch: 8000, anilist: 44, grund: 'Paar mit AniList-Titel' },
}
const gelesenMal: string[] = []
assert.deepEqual(
  ladeAnisearchMal(lieferant({ [MAL_DATEI]: { '100': 5000, '200': 6000, '300': 7000, '400': 8000 }, [VERWORFEN_DATEI]: malVerworfen }, gelesenMal)),
  { '200': 6000, '300': 7000 },
  'ladeAnisearchMal: verworfene Paare (100, 400) fallen weg; 200 bleibt, weil verworfen ist ein anderes Paar; 300 ist unberührt',
)
assert.deepEqual([...gelesenMal].sort(), [VERWORFEN_DATEI, MAL_DATEI], 'ladeAnisearchMal: liest die Brücke und die Verworfenen, sonst nichts')
assert.deepEqual(ladeAnisearchMal(lieferant({ [MAL_DATEI]: { '1': 10, '2': 20 } })), { '1': 10, '2': 20 }, 'ladeAnisearchMal: ohne Verworfene bleibt alles')
assert.deepEqual(ladeAnisearchMal(lieferant({ [VERWORFEN_DATEI]: malVerworfen })), {}, 'ladeAnisearchMal: ohne Brücke leer')
assert.deepEqual(ladeAnisearchMal(lieferant({})), {}, 'ladeAnisearchMal: nichts da, leer')

const katalogVerworfen = {
  a: { anisearch: 500, anilist: 11, grund: 'Seite gehört nicht zu 11' },
  b: { anisearch: 700, anilist: 99, grund: 'anderer AniList-Titel' },
  c: { anisearch: 600, grund: 'ohne AniList-Kennung, wirkt nur auf die MAL-Brücke' },
}
const gelesenKatalog: string[] = []
assert.deepEqual(
  ladeAnisearchKatalog(lieferant({ [KATALOG_DATEI]: { '11': 500, '12': 600, '13': 700, '14': 500 }, [VERWORFEN_DATEI]: katalogVerworfen }, gelesenKatalog)),
  { '12': 600, '13': 700, '14': 500 },
  'ladeAnisearchKatalog: nur das Paar 11/500 fällt weg; dieselbe Seite bei Titel 14, ein Paar ohne AniList-Kennung (c) und ein Paar eines anderen Titels (b) lassen die Einträge stehen',
)
assert.deepEqual([...gelesenKatalog].sort(), [KATALOG_DATEI, VERWORFEN_DATEI].sort(), 'ladeAnisearchKatalog: liest den Katalog und die Verworfenen, sonst nichts')
assert.deepEqual(ladeAnisearchKatalog(lieferant({ [KATALOG_DATEI]: { '1': 10, '2': 20 } })), { '1': 10, '2': 20 }, 'ladeAnisearchKatalog: ohne Verworfene bleibt alles')
assert.deepEqual(ladeAnisearchKatalog(lieferant({})), {}, 'ladeAnisearchKatalog: nichts da, leer')

/* Der Standard (`readJson` gegen `AK_ROOT`): dieselben Fälle über echte Dateien der Wegwerf-Wurzel. */
schreibe(['data', 'anisearch-mal.json'], { '100': 5000, '200': 6000, '300': 7000 })
schreibe(['data', 'anisearch-ids-katalog.json'], { '11': 5000, '12': 600 })
schreibe(['data', 'anisearch-mal-verworfen.json'], { '100': { anisearch: 5000, anilist: 11, grund: 'falsches Paar' } })
assert.deepEqual(ladeAnisearchMal(), { '200': 6000, '300': 7000 }, 'ladeAnisearchMal: Standard liest die Dateien der Wurzel')
assert.deepEqual(ladeAnisearchKatalog(), { '12': 600 }, 'ladeAnisearchKatalog: Standard liest die Dateien der Wurzel')

// ---------------------------------------------------------------------------------------------------------
// anisearchCoverAusCache, holeAnisearchCover: AniList-Abruf über gefälschte fetch-Antworten
// ---------------------------------------------------------------------------------------------------------
const EINTRAEGE = ['data', 'anisearch-eintraege.json']
const COVER = ['data', 'anisearch-cover.json']
const coverCache = (): unknown => JSON.parse(readFileSync(datei(...COVER), 'utf8'))

rmSync(datei(...EINTRAEGE), { force: true })
rmSync(datei(...COVER), { force: true })
assert.deepEqual([...anisearchCoverAusCache(10_000_000)], [], 'anisearchCoverAusCache: ohne Dateien eine leere Karte')
schreibe(EINTRAEGE, { '5': { mal: 101 }, '6': { mal: 102 }, '7': {}, '8': { mal: 104 }, '9': { mal: 109 } })
schreibe(COVER, { '101': { id: 9101, cover: 'https://example.invalid/c101.jpg' }, '102': { id: 9102, cover: 'https://example.invalid/c102.jpg' }, '103': { id: 9103, cover: 'https://example.invalid/c103.jpg' } })
assert.deepEqual(
  [...anisearchCoverAusCache(10_000_000)],
  [[10_000_005, 'https://example.invalid/c101.jpg'], [10_000_006, 'https://example.invalid/c102.jpg']],
  'anisearchCoverAusCache: Kennung = Basis + aniSearch-Kennung; Eintrag ohne MAL (7), ohne Cover im Cache (8, 9) und Cache ohne Eintrag (103) fehlen',
)
assert.deepEqual([...anisearchCoverAusCache(20)].map(([k]) => k), [25, 26], 'anisearchCoverAusCache: die Basis ist der Parameter')

type Abruf = { ids: number[] }
type Antwort = (n: number, ids: number[]) => unknown
/** Setzt eine fetch-Attrappe, die jede AniList-Anfrage in `abrufe` vermerkt und `antwort(n, ids)` als JSON liefert. */
function fetchAttrappe(antwort: Antwort): Abruf[] {
  const abrufe: Abruf[] = []
  globalThis.fetch = (async (url: unknown, init?: { body?: string }) => {
    assert.match(String(url), /anilist\.co/, 'der Abruf geht nur an AniList')
    const ids = (JSON.parse(String(init?.body)) as { variables: { ids: number[] } }).variables.ids
    abrufe.push({ ids })
    return new Response(JSON.stringify(antwort(abrufe.length, ids)), { status: 200 })
  }) as typeof fetch
  return abrufe
}
const medium = (id: number, idMal: number, rest: { isAdult?: boolean; coverImage?: { extraLarge?: string; large?: string } }): AniListMedia => ({ id, idMal, isAdult: false, ...rest }) as unknown as AniListMedia
const seite = (media: unknown[]): unknown => ({ data: { Page: { media } } })
const eintraegeMit = (mal: number[], dub = 'd'): Record<string, unknown> => Object.fromEntries(mal.map((m, i) => [String(i + 1), { mal: m, dub }]))

try {
  // Alles schon bekannt: kein Abruf, keine Cache-Datei
  rmSync(datei(...COVER), { force: true })
  schreibe(EINTRAEGE, eintraegeMit([101, 102]))
  let abrufe = fetchAttrappe(() => assert.fail('es darf nichts abgerufen werden'))
  const meldungen: string[] = []
  const echtesLog = console.log
  console.log = (...teile: unknown[]) => void meldungen.push(teile.join(' '))
  const keinAusfall = await holeAnisearchCover({ '101': 1 }, { '9': medium(9, 102, {}) }).finally(() => { console.log = echtesLog })
  assert.equal(keinAusfall, false, 'holeAnisearchCover: alle MAL-Kennungen bekannt (Bestand und AniList-Bestand), AniList war nicht ausgefallen')
  assert.equal(abrufe.length, 0, 'holeAnisearchCover: dann kein Abruf')
  assert.deepEqual(meldungen, [], 'holeAnisearchCover: und keine Zeile im Log (die Abkürzung greift vor jedem Schreiben und Melden)')
  assert.equal(existsSync(datei(...COVER)), false, 'holeAnisearchCover: und keine Cache-Datei')

  // Ein Block: nur jugendfreie Treffer mit Cover kommen in den Cache
  schreibe(EINTRAEGE, {
    '1': { mal: 201, dub: 'd' },
    '2': { mal: 202, dub: 'd' },
    '3': { mal: 203, dub: 'd' },
    '4': { mal: 204, dub: 'd' },
    '5': { mal: 205, dub: 'd' },
    '6': { mal: 206, dub: 'd' },
    '7': { mal: 207, dub: '-' },
    '8': { mal: 208, dub: '-', y: 1990 },
    '9': { mal: 209, dub: 'd' },
  })
  schreibe(COVER, { '206': { id: 9206, cover: 'https://example.invalid/alt206.jpg' } })
  abrufe = fetchAttrappe(() =>
    seite([
      medium(9201, 201, { coverImage: { extraLarge: 'https://example.invalid/xl201.jpg', large: 'https://example.invalid/l201.jpg' } }),
      medium(9202, 202, { coverImage: { large: 'https://example.invalid/l202.jpg' } }),
      medium(9204, 204, { isAdult: true, coverImage: { extraLarge: 'https://example.invalid/xl204.jpg' } }),
      medium(9205, 205, {}),
    ]),
  )
  assert.equal(await holeAnisearchCover({}, { '9': medium(9, 209, {}) }), false, 'holeAnisearchCover: ein Block ohne Ausfall gibt false')
  assert.deepEqual(abrufe.map((a) => a.ids), [[201, 202, 203, 204, 205, 207]], 'holeAnisearchCover: ein Abruf mit den offenen MAL-Kennungen (Cache 206, Bestand 209 und alter Titel ohne deutsche Fassung 208 fehlen)')
  assert.deepEqual(
    coverCache(),
    {
      '201': { id: 9201, cover: 'https://example.invalid/xl201.jpg' },
      '202': { id: 9202, cover: 'https://example.invalid/l202.jpg' },
      '206': { id: 9206, cover: 'https://example.invalid/alt206.jpg' },
    },
    'holeAnisearchCover: extraLarge vor large, jugendgefährdend (204), ohne Cover (205) und nicht gefunden (203, 207) kommen nicht in den Cache, der alte Eintrag bleibt',
  )

  // Zwei Blöcke (50 + 1), der Cache steht nach jedem Block
  rmSync(datei(...COVER), { force: true })
  schreibe(EINTRAEGE, eintraegeMit(Array.from({ length: 51 }, (_, i) => 1000 + i)))
  abrufe = fetchAttrappe(() => seite([]))
  assert.equal(await holeAnisearchCover({}, {}), false, 'holeAnisearchCover: 51 Kennungen ohne Treffer, kein Ausfall')
  assert.deepEqual(abrufe.map((a) => a.ids.length), [50, 1], 'holeAnisearchCover: Blöcke zu 50 Kennungen')
  assert.deepEqual(abrufe[1]!.ids, [1050], 'holeAnisearchCover: der Rest steht im zweiten Block')
  assert.deepEqual(coverCache(), {}, 'holeAnisearchCover: auch ohne Treffer wird der Cache geschrieben')

  // Ausfall im zweiten Block: der erste bleibt im Cache, der Lauf meldet true
  rmSync(datei(...COVER), { force: true })
  const ausfall = { errors: [{ message: 'The AniList API has been temporarily disabled due to severe stability issues' }] }
  const warnungen: string[] = []
  const echteWarnung = console.warn
  console.warn = (...teile: unknown[]) => void warnungen.push(teile.join(' '))
  abrufe = fetchAttrappe((n) => (n === 1 ? seite([medium(9000, 1000, { coverImage: { large: 'https://example.invalid/l1000.jpg' } })]) : ausfall))
  const ausgefallen = await holeAnisearchCover({}, {}).finally(() => { console.warn = echteWarnung })
  assert.equal(ausgefallen, true, 'holeAnisearchCover: Quellenausfall gibt true')
  assert.equal(warnungen.length, 1, 'holeAnisearchCover: der Ausfall steht einmal als Warnung im Log')
  assert.match(warnungen[0]!, /pausiert nach 50 von 51 Kennungen/, 'holeAnisearchCover: die Warnung nennt die abgefragten Kennungen')
  assert.equal(abrufe.length, 2, 'holeAnisearchCover: nach dem Ausfall kein weiterer Abruf')
  assert.deepEqual(coverCache(), { '1000': { id: 9000, cover: 'https://example.invalid/l1000.jpg' } }, 'holeAnisearchCover: der Block vor dem Ausfall ist gesichert')

  // Rate-Limit-Meldung zählt ebenfalls als Ausfall (nicht als Fehler)
  rmSync(datei(...COVER), { force: true })
  schreibe(EINTRAEGE, eintraegeMit([301, 302]))
  abrufe = fetchAttrappe(() => ({ errors: [{ message: 'rate-limit exceeded' }] }))
  assert.equal(await holeAnisearchCover({}, {}), true, 'holeAnisearchCover: Rate-Limit-Meldung gibt true')
  assert.equal(existsSync(datei(...COVER)), false, 'holeAnisearchCover: scheitert der erste Block, bleibt die Cache-Datei ungeschrieben')

  // Jeder andere Fehler bricht ab
  abrufe = fetchAttrappe(() => ({ errors: [{ message: 'Syntax Error: boom' }] }))
  await assert.rejects(() => holeAnisearchCover({}, {}), /boom/, 'holeAnisearchCover: ein Abfragefehler wird nicht verschluckt')
  assert.equal(abrufe.length, 1, 'holeAnisearchCover: und der Abruf wird nicht wiederholt')
} finally {
  globalThis.fetch = echtesFetch
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('check-lib-direkt-n: titelAnAdresse, reihennummer, artikelNummer, bestandsTreffer, ergebnisseZu, releasesLaden, crunchyrollZeilen, artikelDaten, ladeAnisearchMal, ladeAnisearchKatalog, anisearchCoverAusCache, holeAnisearchCover.')
