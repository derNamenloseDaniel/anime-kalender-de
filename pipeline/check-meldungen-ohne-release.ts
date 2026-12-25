/**
 * Wächter „Meldung mit Termin und deutschem Ton ohne Release“ (Ziel 0), Einheiten- und Prozessprüfung ohne Zugriff auf Bau-Daten:
 * Überfälligkeit, Vergleich mit der Liste der bekannten (Kennungen, keine Anzahl), Warnzeilen und der Bestandsteil
 * `check-meldungen-ohne-release-bestand.ts` als Prozess gegen einen Wegwerf-Ordner. Der Lauf gegen den echten Bestand steht in `check:bestand`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { befundSchluessel, gegenBekannte, kalenderTermine, ueberfaelligOhneRelease, type KalenderTermin } from './lib/meldungen-ohne-release.ts'
import { zeilenOhneRelease } from './lib/meldungen-ohne-release-zeilen.ts'
import { BEKANNT_OHNE_RELEASE } from './lib/meldungen-ohne-release-bekannt.ts'
import type { NichtZugeordnet } from './lib/sammel-unzugeordnet.ts'
import type { Release, Title } from '../shared/types.ts'

const hier = dirname(fileURLToPath(import.meta.url))
let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const e = (artikel: string, titel = 'T'): NichtZugeordnet => ({ titel, artikel, tag: '2026-11-03', anbieter: ['netflix'], quelle: 'Einzelartikel' })

function ueberfaelligkeit(): void {
  const tage = new Map([['a', '2026-11-01'], ['b', '2026-10-31'], ['c', '2026-11-04']])
  const heute = '2026-11-03'
  const urls = ueberfaelligOhneRelease([e('a'), e('b'), e('c'), e('ohne-datum')], tage, heute, []).map((b) => b.eintrag.artikel)
  pruefe('genau zwei Tage alt (01.11. bei Stand 03.11.) ist noch nicht überfällig', !urls.includes('a'), urls)
  pruefe('drei Tage alt (31.10.) ist überfällig', urls.includes('b'), urls)
  pruefe('jünger als der Stand (04.11.) ist nicht überfällig', !urls.includes('c'), urls)
  pruefe('ohne bekannten Meldetag gilt als überfällig (fail closed)', urls.includes('ohne-datum'), urls)
  pruefe('leere Liste: nichts überfällig', ueberfaelligOhneRelease([], tage, heute, []).length === 0)
}

const alt = (artikel: string, titel: string) => ueberfaelligOhneRelease([e(artikel, titel)], new Map([[artikel, '2026-10-01']]), '2026-11-03', [])[0]!

/** Ein Eintrag der Liste, wie `bau/claude-termine.ts` ihn schreibt: ein Weg je Verlust (Disc, Fernsehen, Kino oder Streaming). */
const v = (artikel: string, titel: string, anbieter: string[], tag = '2026-11-12', quelle = 'Claude-Lesung'): NichtZugeordnet => ({ titel, artikel, tag, anbieter, quelle })
const zaehlt = (liste: NichtZugeordnet[], termine: KalenderTermin[] = []): string[] =>
  ueberfaelligOhneRelease(liste, new Map(liste.map((x) => [x.artikel, '2026-10-01'])), '2026-12-09', termine).map(befundSchluessel)

/** Anlass 09.12.2026: 51 Disc- und 3 Fernsehmeldungen der Claude-Lesung zählten als „Streaming ohne Release“. */
function nurStreaming(): void {
  const keinStreaming = [v('disc1', 'Kaiju No. 8', ['disc']), v('disc2', 'Spy x Family', ['disc']), v('tv1', 'Chainsaw Man', ['tv']), v('tv2', 'Dragon Ball DAIMA', ['tv']), v('kino1', 'Apothekerin', ['kino']), v('kino2', 'Suzume', ['kino'])]
  const streaming = [v('s1', 'Biene Maja', ['rtlplus']), v('s2', 'Peter Pan', ['aniverse']), v('leer', 'Ohne Anbieter', []), v('leer2', 'Ohne Anbieter 2', []), v('misch', 'Disc und Netflix', ['disc', 'netflix']), v('misch2', 'TV und Prime', ['tv', 'primevideo'])]
  const z = zaehlt([...keinStreaming.slice(0, 3), ...streaming, ...keinStreaming.slice(3)])
  pruefe('Disc, Fernsehen und Kino (je zwei) zählen nicht', keinStreaming.every((x) => !z.some((k) => k.startsWith(`${x.artikel} |`))), z)
  pruefe('Streaming, ohne Anbieter (fail closed) und gemischt mit Streaming zählen (je zwei)', streaming.every((x) => z.some((k) => k.startsWith(`${x.artikel} |`))) && z.length === 6, z)
}

const t = (namen: string[], platform: string, tag: string | undefined, sources: string[]): KalenderTermin => ({ namen, platform, tag, sources })

/** Anlass 09.12.2026: Berserk – Part 2, Shaman King – Staffel 4, Goblin Slayer – Staffel 2 standen im Kalender und zählten trotzdem. */
function belegtImKalender(): void {
  const a = 'https://a2y/aniverse-dez'
  const b = 'https://a2y/aniverse-nov'
  const termine = [
    t(['Berserk – Teil 2', 'Berserk'], 'primevideo', '2026-12-24', ['https://anisearch/x', a]),
    t(['Shaman King – Staffel 4', 'Shaman King'], 'primevideo', '2026-11-12', [b]),
    t(['Goblin Slayer 2', 'GOBLIN SLAYER II'], 'primevideo', '2026-11-01', ['https://a2y/anderer']),
    t(['The Ramparts of Ice: Staffel 2'], 'netflix', '2026-10-01', ['https://a2y/noch-einer']),
    t(['Naruto Shippuden – Staffel 4', 'Naruto Shippuden'], 'disneyplus', '2026-11-04', ['https://a2y/frueher']),
    t(['K-On!'], 'netflix', '2026-11-12', ['https://a2y/kurz']),
    t(['Heidi'], 'rtlplus', '2026-12-15', ['https://a2y/rtl']),
    t(['Wickie und die starken Männer'], 'rtlplus', '2026-12-15', ['https://a2y/rtl']),
  ]
  const belegt = [
    v(a, 'Berserk – Part 2', ['aniverse'], '2026-12-24'),
    v(b, 'Shaman King – Staffel 4', ['aniverse'], '2026-11-12'),
    v('https://a2y/prime-nov', 'Goblin Slayer – Staffel 2', ['primevideo'], '2026-11-01'),
    v('https://a2y/ramparts', 'The Ramparts of Ice', ['netflix'], '2026-10-01'),
    v('https://a2y/rtl', 'RTL+ nimmt drei beliebte Anime-Klassiker in sein Programm auf', ['rtlplus'], '2026-12-15', 'Einzelartikel'),
  ]
  const offen = [
    v('https://a2y/disney-nov', 'Naruto Shippuden', ['disneyplus'], '2026-11-25', 'Sammelartikel'),
    v('https://a2y/netflix-nov', 'Goblin Slayer – Staffel 2', ['netflix'], '2026-11-01'),
    v(a, 'Peter Pan', ['aniverse'], '2026-12-24'),
    v('https://a2y/kurz', 'K', ['netflix'], '2026-11-12'),
    v('https://a2y/rtl', 'Die Biene Maja', ['rtlplus'], '2026-12-15'),
    v('https://a2y/ohne-termin', 'Einzelartikel ohne Termin', ['netflix'], '2026-12-15', 'Einzelartikel'),
    v('https://a2y/rtl', 'RTL+ nimmt drei beliebte Anime-Klassiker', ['rtlplus'], '2026-12-16', 'Claude-Lesung'),
  ]
  const z = zaehlt([...belegt.slice(0, 2), ...offen.slice(0, 4), ...belegt.slice(2), ...offen.slice(4)], termine)
  for (const x of belegt) pruefe(`belegt, zählt nicht: ${x.titel}`, !z.includes(`${x.artikel} | ${x.titel}`), z)
  for (const x of offen) pruefe(`nicht belegt, zählt: ${x.titel} (${x.anbieter[0]}, ${x.tag})`, z.includes(`${x.artikel} | ${x.titel}`), z)
  pruefe('ohne Termine zählt jede Streaming-Meldung', zaehlt([...belegt, ...offen]).length === belegt.length + offen.length)
}

/**
 * Anlass 09.12.2026 (N-6): Naruto Shippuden „Staffel 5“ (1079509) hat nun einen Handtermin mit dem Artikel als Quelle, Die Biene Maja (1077491) je einen
 * Auto-Termin für die Serien von 1975 und 1982. Beides belegt die Meldung; die zweite „Staffel 4“ (1075866, 25.11.) bleibt offen, ihr Tag und ihr Artikel stehen an keinem Termin.
 */
function nachBehebung(): void {
  const termine = [
    t(['Naruto Shippuden – Staffel 4', 'Naruto Shippuden'], 'disneyplus', '2026-11-04', ['https://a2y/1067193']),
    t(['Naruto Shippuden – Staffel 5', 'Naruto Shippuden'], 'disneyplus', '2026-12-01', ['https://a2y/1079509']),
    t(['Die Biene Maja', 'Maya the Bee'], 'rtlplus', '2026-12-15', ['https://a2y/1077491']),
    t(['Die Biene Maja', 'The New Adventures of Maya the Honey Bee'], 'rtlplus', '2026-12-15', ['https://a2y/1077491']),
  ]
  const belegt = [v('https://a2y/1079509', 'Naruto Shippuden', ['disneyplus'], '2026-12-01', 'Sammelartikel'), v('https://a2y/1077491', 'Die Biene Maja', ['rtlplus'], '2026-12-15')]
  const offen = [v('https://a2y/1075866', 'Naruto Shippuden', ['disneyplus'], '2026-11-25', 'Sammelartikel')]
  const z = zaehlt([...belegt, ...offen], termine)
  for (const x of belegt) pruefe(`behoben, zählt nicht: ${x.titel} (${x.tag})`, !z.includes(`${x.artikel} | ${x.titel}`), z)
  pruefe('Naruto Shippuden vom 25.11. (zweite „Staffel 4“) bleibt offen und zählt', z.join() === 'https://a2y/1075866 | Naruto Shippuden', z)
  pruefe('ohne die neuen Termine zählen beide Meldungen wieder', zaehlt(belegt, termine.slice(0, 1)).length === 2)
}

/**
 * Anlass 25.12.2026: Der Streaming-Guide 52/2026 meldet „Berserk – Part 2“ bei aniverse, der Termin aus einem anderen Artikel steht am selben Tag als Prime
 * Video mit Kanal Aniverse im Kalender. Die Termine entstehen hier wie im Wächter aus Releases und Titeln (`kalenderTermine`).
 */
function kanalOhneEigeneSeite(): void {
  const r = (titleId: number, platform: string, tag: string, kanal?: string) =>
    ({ titleId, name: `Termin ${titleId}`, platform, kanal, schedule: { firstEpisodeDate: tag }, sources: ['https://a2y/anderer'] }) as unknown as Release
  const titel = [[1, 'Berserk'], [2, 'Peter Pan'], [3, 'Heidi'], [4, 'Wickie'], [5, 'Conan']].map(([id, titleDe]) => ({ id, titleDe }) as unknown as Title)
  const termine = kalenderTermine([r(2, 'primevideo', '2026-12-24'), r(1, 'primevideo', '2026-12-24', 'Aniverse'), r(3, 'primevideo', '2026-12-24', 'RTL+'), r(4, 'netflix', '2026-12-24', 'Aniverse'), r(5, 'primevideo', '2026-12-24', 'Crunchyroll')], titel)
  const z = (name: string, anbieter: string, tag = '2026-12-24') => zaehlt([v('https://a2y/guide-52', name, [anbieter], tag)], termine).length
  pruefe('aniverse gemeldet, Termin im Prime-Kanal Aniverse am selben Tag: belegt', z('Berserk – Part 2', 'aniverse') === 0)
  pruefe('anderer Tag: zählt', z('Berserk – Part 2', 'aniverse', '2026-12-25') === 1)
  pruefe('Prime Video ohne Kanal belegt aniverse nicht', z('Peter Pan', 'aniverse') === 1)
  pruefe('ein anderer Kanal belegt aniverse nicht', z('Heidi', 'aniverse') === 1)
  pruefe('Kanalname an einer anderen Plattform belegt nichts', z('Wickie', 'aniverse') === 1)
  pruefe('Anbieter mit eigener Seite (Crunchyroll) zählt nicht als Kanal', z('Conan', 'crunchyroll') === 1)
  pruefe('Prime Video gemeldet: der Kanal-Termin belegt wie bisher', z('Berserk – Part 2', 'primevideo') === 0)
}

function vergleich(): void {
  const x = alt('u1', 'X')
  const y = alt('u1', 'Y')
  const kx = befundSchluessel(x)
  pruefe('Schlüssel nennt Artikel und Titel (ein Artikel, zwei Titel: zwei Schlüssel)', kx !== befundSchluessel(y), [kx, befundSchluessel(y)])
  const g = gegenBekannte([x, y], [kx])
  pruefe('Y steht nicht auf der Liste: neu; X bekannt', g.neu.length === 1 && g.neu[0] === befundSchluessel(y) && g.erledigt.length === 0, g)
  const h = gegenBekannte([x], [kx, 'u9 | Z', 'u8 | W'])
  pruefe('Listeneinträge ohne Befund sind erledigt (zwei, neu 0)', h.neu.length === 0 && h.erledigt.length === 2, h)
  const gleich = gegenBekannte([x], [kx])
  pruefe('Befund und Liste gleich: weder neu noch erledigt', gleich.neu.length === 0 && gleich.erledigt.length === 0, gleich)
  const z = zeilenOhneRelease([x, y], [kx], '2026-11-03')
  pruefe('neu: Zählzeile plus genau eine herabgestufte Warnzeile mit dem Schlüssel', z.length === 2 && z[0]!.includes('neu 1') && z[1]!.startsWith('⚠ WARNUNG [vorher rot]') && z[1]!.includes(befundSchluessel(y)), z)
  const w = zeilenOhneRelease([x], [kx, 'u9 | Z'], '2026-11-03')
  pruefe('erledigt: Hinweis zum Streichen, nicht herabgestuft', w.length === 2 && w[1]!.startsWith('⚠ WARNUNG Meldung ohne Release erledigt') && !w[1]!.includes('[vorher rot]') && w[1]!.includes('u9 | Z'), w)
  pruefe('nichts zu melden: nur die Zählzeile', zeilenOhneRelease([x], [kx], '2026-11-03').length === 1)
  pruefe('Liste der bekannten: keine Doppelten', new Set(BEKANNT_OHNE_RELEASE).size === BEKANNT_OHNE_RELEASE.length)
}

/** Der Bestandsteil als Prozess: `eintraege` als nicht-zugeordnet.json, alle Artikel am 01.10. gemeldet, Stand 03.11. */
function lauf(eintraege: NichtZugeordnet[], kalender?: { releases: unknown[]; titles: unknown[] }): { code: number | null; aus: string } {
  const wurzel = mkdtempSync(join(tmpdir(), 'ohne-release-'))
  try {
    mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
    if (kalender) {
      mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
      writeFileSync(join(wurzel, 'public', 'data', 'releases.json'), JSON.stringify(kalender.releases))
      writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(kalender.titles))
    }
    writeFileSync(join(wurzel, 'data', 'proposals', 'nicht-zugeordnet.json'), JSON.stringify({ stand: '2026-11-03', eintraege }))
    const proposals = eintraege.map((x) => ({ articleUrl: x.artikel, publishedAt: '2026-10-01' }))
    writeFileSync(join(wurzel, 'data', 'proposals', 'anime2you.json'), JSON.stringify({ proposals }))
    const r = spawnSync(process.execPath, [join(hier, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs'), join(hier, 'check-meldungen-ohne-release-bestand.ts')], { cwd: wurzel, encoding: 'utf8', windowsHide: true, timeout: 60_000 })
    return { code: r.status, aus: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

function prozess(): void {
  const bekanntes = BEKANNT_OHNE_RELEASE.map((k) => e(k.split(' | ')[0]!, k.split(' | ').slice(1).join(' | ')))
  const gleich = lauf(bekanntes)
  pruefe('Prozess, Liste und Bestand gleich: Exit 0, keine Warnzeile', gleich.code === 0 && !gleich.aus.includes('⚠ WARNUNG') && gleich.aus.includes('neu 0, erledigt 0'), gleich)
  const fremd = lauf([...bekanntes, e('https://fremd.example/artikel', 'Fremder Titel')])
  pruefe('Prozess, fremder Eintrag: Exit 0 (die PR-Kette bleibt grün) und herabgestufte Meldung mit dem Titel', fremd.code === 0 && fremd.aus.includes('⚠ WARNUNG [vorher rot]') && fremd.aus.includes('Fremder Titel') && fremd.aus.includes('neu 1,'), fremd)
  // Der gebaute Kalender wird gelesen: Termin über den Titelnamen (Release-Name weicht ab) und über den Release-Namen (Titel fehlt), ohne `sources` kein Absturz.
  const kalender = {
    releases: [
      { titleId: 33, name: 'Berserk – Teil 2', platform: 'primevideo', schedule: { firstEpisodeDate: '2026-12-24' }, sources: ['https://a2y/dez'] },
      { titleId: 999, name: 'Goblin Slayer 2', platform: 'primevideo', schedule: { firstEpisodeDate: '2026-11-01' } },
      { titleId: 154, name: 'Schamanen-König', platform: 'primevideo', schedule: { firstEpisodeDate: '2026-11-12' }, sources: ['https://a2y/nov'] },
    ],
    titles: [{ id: 33, titleDe: 'Kenpuu Denki' }, { id: 154, titleEn: 'Shaman King' }],
  }
  const meldungen = [v('https://a2y/dez', 'Berserk – Part 2', ['aniverse']), v('https://a2y/prime', 'Goblin Slayer – Staffel 2', ['primevideo'], '2026-11-01'), v('https://a2y/nov', 'Shaman King – Staffel 4', ['aniverse'])]
  const mitKalender = lauf([...bekanntes, ...meldungen, e('https://fremd.example/artikel', 'Fremder Titel')], kalender)
  pruefe('Prozess mit Kalender: Berserk (Release-Name), Goblin Slayer (ohne Titel, ohne sources) und Shaman King (Titelname) belegt, nur der fremde neu', mitKalender.code === 0 && mitKalender.aus.includes('neu 1,') && mitKalender.aus.includes('Fremder Titel') && !/Berserk|Goblin|Shaman/.test(mitKalender.aus), mitKalender)
  const ohneKalender = lauf([...bekanntes, ...meldungen])
  pruefe('Prozess ohne gebauten Kalender: alle drei zählen (fail closed)', ohneKalender.code === 0 && ohneKalender.aus.includes('neu 3,'), ohneKalender)
  const weg = lauf(bekanntes.slice(1))
  pruefe('Prozess, bekannter Eintrag fehlt im Bestand: Hinweis zum Streichen', weg.code === 0 && weg.aus.includes('⚠ WARNUNG Meldung ohne Release erledigt: 1 ') && weg.aus.includes(BEKANNT_OHNE_RELEASE[0]!), weg)
}

function main(): number {
  ueberfaelligkeit()
  nurStreaming()
  belegtImKalender()
  nachBehebung()
  kanalOhneEigeneSeite()
  vergleich()
  prozess()
  console.log(fehler ? `✖ ${fehler} Fehler` : '✓ check-meldungen-ohne-release (Überfälligkeit, Vergleich mit der Liste, Zeilen, Prozess gegen Wegwerf-Ordner)')
  return fehler ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) process.exit(main())
