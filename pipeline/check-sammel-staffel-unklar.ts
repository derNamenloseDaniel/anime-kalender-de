/**
 * Sammelzeile mit deutschem Ton und unklarer Staffel (One Punch Man „Staffel 1 und 2“, Disney+, Anime2You 1075866, 25.11.2026):
 * `sammelVerwurf` warf sie still weg, sie stand weder auf `nicht-zugeordnet.json` noch löste sie eine Warnung aus. Jetzt steht sie mit Grund auf der
 * Liste, kein Release entsteht, die Bau-Ausgabe zählt sie. Ohne deutschen Ton bleibt sie wie bisher draußen, eine klare Zeile wird ein Release.
 * Die Zeile One Punch Man ist die wörtliche aus `data/proposals/anime2you.json`; die übrigen Titel und alle Kennungen (ab 900000) sind erfunden.
 * Läuft in `check:logic` (Wegwerf-Wurzel, schreibt nie ins Repo).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import type { Vorschlag } from './lib/meldungen.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'sammel-staffel-unklar-'))
process.env.AK_ROOT = wurzel
/* Der Bau liest `data/kino-ankuendigungen.yaml` schon beim Laden. */
mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]')
/* Erst nach dem Setzen von AK_ROOT laden: Statische Importe liefen davor, und der Bau schriebe ins Repo. */
const { staffelUnklarVerworfen } = await import('./lib/sammel-unzugeordnet.ts')
const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
const { anbieterDesSammelartikels, sammelAnbieter, sammelVerwurf, zaehleSammelVerwurf } = await import('./lib/sammelartikel.ts')

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const DISNEY_URL = 'https://www.anime2you.de/news/900001/disney-plus-vier-anime/'
const zeile = (titel: string, zusatz: string | undefined, deutsch: boolean, stream = ['Disney+']) => ({
  titel,
  ...(zusatz ? { zusatz } : {}),
  datum: '2026-11-25',
  deutsch,
  woechentlich: false,
  stream,
  folgen: 12,
})
const artikel = {
  articleTitle: 'Disney+ nimmt Anime-Neuzugänge ins Programm',
  articleUrl: DISNEY_URL,
  publishedAt: '2026-11-24',
  category: 'streaming',
  platforms: ['disneyplus'],
  dates: [],
  dub: 'unklar',
  sammel: [
    zeile('One Punch Man', 'Staffel 1 und 2', true),
    zeile('Zweiteiler Alpha', 'Part 1 und 2', true, []),
    zeile('Stumm Beta', 'Staffel 1 und 2', false),
    zeile('Stumm Gamma', 'Sonderfolgen', false),
    zeile('Klar Delta', undefined, true),
    zeile('Klar Epsilon', undefined, true),
  ],
} as unknown as Vorschlag

const titel = (id: number, name: string): Title => ({ id, franchiseId: id, titleEn: name, titleDe: name, format: 'TV', jpYear: 2026, episodes: 12 }) as unknown as Title
const KATALOG = [titel(900011, 'One Punch Man'), titel(900012, 'Zweiteiler Alpha'), titel(900013, 'Stumm Beta'), titel(900014, 'Stumm Gamma'), titel(900015, 'Klar Delta'), titel(900016, 'Klar Epsilon')]

function funktionsFaelle(): void {
  const liste = staffelUnklarVerworfen([artikel])
  const titelListe = liste.map((e) => e.titel)
  pruefe('Unklare Staffel mit deutschem Ton: beide Zeilen stehen auf der Liste', JSON.stringify(titelListe) === JSON.stringify(['One Punch Man', 'Zweiteiler Alpha']), titelListe)
  const opm = liste[0]
  pruefe('One Punch Man: Artikel, Tag, Anbieter, Quelle wie die Sammelartikel-Einträge', opm?.artikel === DISNEY_URL && opm.tag === '2026-11-25' && opm.anbieter.join() === 'disneyplus' && opm.quelle === 'Sammelartikel', opm)
  pruefe('One Punch Man: der Grund nennt den Zusatz wörtlich', Boolean(opm?.grund?.includes('„Staffel 1 und 2“')), opm?.grund)
  pruefe('Zweiteiler Alpha nennt keinen Anbieter in der Zeile: es gilt der der Überschrift', liste[1]?.anbieter.join() === 'disneyplus', liste[1])
  pruefe('Ohne deutschen Ton bleibt die unklare Zeile draußen', !titelListe.some((t) => t.startsWith('Stumm')), titelListe)
  pruefe('Klare Zeilen (ohne Zusatz) stehen nicht auf dieser Liste', !titelListe.some((t) => t.startsWith('Klar')), titelListe)
  pruefe('Ein einzelnes „Part 2“ ist nicht unklar', staffelUnklarVerworfen([{ ...artikel, sammel: [zeile('Berserk', 'Part 2', true), zeile('Berserk', 'Teil 3', true)] } as unknown as Vorschlag]).length === 0)
  const andererVerwurf = [{ ...zeile('Ohne Tag', undefined, true), datum: undefined }, zeile('Fremder Anbieter', undefined, true, ['ZDF-Mediathek'])]
  pruefe('Kulisse: deutscher Ton, aber aus anderem Grund verworfen', andererVerwurf.map((z) => sammelVerwurf(z as never, 'disneyplus')).join() === 'kein Starttag,kein Anbieter', andererVerwurf.map((z) => sammelVerwurf(z as never, 'disneyplus')))
  pruefe('Deutscher Ton, aber kein Starttag oder kein Anbieter: nicht auf dieser Liste', staffelUnklarVerworfen([{ ...artikel, sammel: andererVerwurf } as unknown as Vorschlag]).length === 0)
  const spracheOffen = { ...zeile('Offen Zeta', 'Staffel 1 und 2', false), spracheOffen: true }
  pruefe('Kulisse: Sprache unbekannt, Staffel unklar', sammelVerwurf(spracheOffen as never, 'disneyplus') === 'Staffel unklar', sammelVerwurf(spracheOffen as never, 'disneyplus'))
  pruefe('Sprache unbekannt mit unklarer Staffel bleibt draußen: die Liste führt nur deutschen Ton', staffelUnklarVerworfen([{ ...artikel, sammel: [spracheOffen] } as unknown as Vorschlag]).length === 0)
  pruefe('Artikel ohne Sammelzeilen: leer', staffelUnklarVerworfen([{ ...artikel, sammel: undefined } as unknown as Vorschlag]).length === 0)
}

function anbieterFaelle(): void {
  pruefe('Überschrift mit einem Anbieter: er gilt', anbieterDesSammelartikels({ platforms: ['disneyplus'] }) === 'disneyplus')
  pruefe('Überschrift Aniverse zählt als Prime Video', anbieterDesSammelartikels({ platforms: ['aniverse'] }) === 'primevideo')
  pruefe('Aniverse und Prime zusammen sind ein Anbieter', anbieterDesSammelartikels({ platforms: ['aniverse', 'primevideo'] }) === 'primevideo')
  pruefe('Zwei Anbieter in der Überschrift: keiner gilt', anbieterDesSammelartikels({ platforms: ['netflix', 'joyn'] }) === undefined)
  pruefe('Ohne Anbieter in der Überschrift: keiner', anbieterDesSammelartikels({}) === undefined)
  const z = (stream: string[]) => zeile('X', undefined, true, stream) as never
  pruefe('Zeilen-Stream und Überschrift: beide, ohne Dublette', sammelAnbieter(z(['Disney+', 'Joyn']), 'disneyplus').join() === 'disneyplus,joyn')
  pruefe('Ohne Stream in der Zeile gilt die Überschrift', sammelAnbieter(z([]), 'primevideo').join() === 'primevideo')
  pruefe('Ohne beides: kein Anbieter', sammelAnbieter(z([])).length === 0)
  /* N-395: ein Eintrag mit eigener Anbieterangabe erbt die Überschrift nicht (Tokyo Godfathers: nur „ZDF-Mediathek“, Überschrift Netflix). */
  pruefe('Unbekannter Anbieter im Eintrag + Überschrift: kein Anbieter', sammelAnbieter(z(['ZDF-Mediathek (bis 20. Dezember 2026)']), 'netflix').length === 0)
  pruefe('Zweiter unbekannter Anbieter + Überschrift: kein Anbieter', sammelAnbieter(z(['ARD Mediathek']), 'joyn').length === 0)
  pruefe('Verwurf: unbekannter Anbieter + Überschrift = „kein Anbieter“', sammelVerwurf(z(['ZDF-Mediathek']), 'netflix') === 'kein Anbieter')
  pruefe('Verwurf: Eintrag ohne Stream + Überschrift bleibt Vorschlag', sammelVerwurf(z([]), 'netflix') === undefined)
  pruefe('Eigener bekannter Anbieter + andere Überschrift: nur der eigene', sammelAnbieter(z(['Joyn']), 'netflix').join() === 'joyn')
  pruefe('Bekannt und unbekannt gemischt: nur der bekannte', sammelAnbieter(z(['ZDF-Mediathek', 'Netflix']), 'joyn').join() === 'netflix')
  /* N-396: Klammerzusatz am Ende (Heroes Rising: „Joyn (ab circa 22:30 Uhr)“) — der Kern muss exakt ein Anbieter sein. */
  pruefe('Bekannter Anbieter mit Klammer: erkannt', sammelAnbieter(z(['Joyn (ab circa 22:30 Uhr)']), 'netflix').join() === 'joyn')
  pruefe('Zweiter bekannter Anbieter mit Klammer, Großschreibung egal', sammelAnbieter(z(['Prime Video (bis 31. Dezember)']), undefined).join() === 'primevideo')
  pruefe('Verwurf: bekannter Anbieter mit Klammer bleibt Vorschlag', sammelVerwurf(z(['Disney+ (ab 6 Uhr)']), 'netflix') === undefined)
  pruefe('Unbekannter Anbieter mit Klammer bleibt unbekannt', sammelAnbieter(z(['ZDF-Mediathek (bis 20. Dezember 2026)']), 'joyn').length === 0)
  pruefe('Zweiter unbekannter mit Klammer bleibt unbekannt', sammelAnbieter(z(['3sat Mediathek (ab 20 Uhr)']), 'netflix').length === 0)
  pruefe('Anbieter ohne Klammer unverändert', sammelAnbieter(z(['Netflix']), 'joyn').join() === 'netflix' && sammelAnbieter(z(['Crunchyroll']), undefined).join() === 'crunchyroll')
  pruefe('Kein unscharfer Treffer: Zusatz ohne Klammer greift nicht', sammelAnbieter(z(['Prime Video Channel XY']), 'netflix').length === 0 && sammelAnbieter(z(['Joyn ab 22:30 Uhr']), 'netflix').length === 0)
  pruefe('Klammer nur am Ende: Klammer vor dem Namen greift nicht', sammelAnbieter(z(['(Beta) Joyn']), 'netflix').length === 0)
  pruefe('Zählung: zwei Einträge mit fremdem Anbieter als „kein Anbieter“', zaehleSammelVerwurf([z(['ZDF-Mediathek']), z(['3sat Mediathek']), z([])], 'netflix')['kein Anbieter'] === 2)
}

function bauFall(): void {
  writeFileSync(join(wurzel, 'data', 'proposals', 'anime2you.json'), JSON.stringify({ proposals: [artikel] }))
  const releases: Release[] = []
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    ergaenzeTermineAusNewsUndTv({ titles: new Map(KATALOG.map((t) => [t.id, t])), releases } as never)
  } finally {
    console.log = alt
  }
  const ids = releases.map((r) => r.titleId).sort((a, b) => a - b)
  pruefe('Bau: nur die beiden klaren Zeilen bekommen einen Release, keine Staffel wird geraten', ids.join() === '900015,900016', ids)
  const datei = JSON.parse(readFileSync(join(wurzel, 'data', 'proposals', 'nicht-zugeordnet.json'), 'utf8')) as { eintraege: { titel: string; grund?: string }[] }
  const titelListe = datei.eintraege.map((e) => e.titel).sort()
  pruefe('Bau: nicht-zugeordnet.json nennt genau die beiden unklaren Zeilen mit deutschem Ton', JSON.stringify(titelListe) === JSON.stringify(['One Punch Man', 'Zweiteiler Alpha']), titelListe)
  pruefe('Bau: jede Zeile trägt ihren Grund', datei.eintraege.every((e) => e.grund?.startsWith('Staffel unklar')), datei.eintraege)
  pruefe('Bau: die Ausgabe zählt sie („2 Sammelzeilen …“) und nennt den Titel', zeilen.some((z) => z.includes('] 2 Sammelzeilen mit deutschem Ton wegen unklarer Staffel') && z.includes('One Punch Man (disneyplus, 2026-11-25)')), zeilen.filter((z) => z.includes('Sammelzeilen')))
}

try {
  funktionsFaelle()
  anbieterFaelle()
  bauFall()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`Sammel-Staffel-unklar: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
