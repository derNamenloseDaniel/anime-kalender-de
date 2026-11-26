/**
 * Der Staffel-Schnitt für einen Cartoon mit angekündigter zweiter Staffel (Daniel, 24.11. und 26.11.2026, The Mighty Nein): Staffel 1 behält
 * Kennung und Weg, Staffel 2 ist ein eigener Titel mit dem Release (Slug unverändert, damit Meldungs- und Terminverlauf halten), ohne geerbte
 * Aussage über Deutsch, und hängt über `franchiseId` an der ersten. Der Cartoon-Weg der Phase schreibt `cartoons.json` (Wegwerf-Wurzel).
 * Feste Fixtures nach dem echten Bestand, festes Datum; die echte Yaml wird mit geladen.
 * Aufruf: npx tsx pipeline/check-staffel-titel-cartoon.ts
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { mitAktivTag, teileEinenSammeltitel, teileStaffelTitel } from './bau/staffel-titel.ts'
import { CARTOON_STAFFELN, ladeStaffelGrenzen } from './lib/pokemon-staffeln.ts'
import { staffelPlaene, type StaffelPlan } from './lib/staffel-titel.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const gut = JSON.stringify(ist) === JSON.stringify(soll)
  if (!gut) fehler++
  console.log(`${gut ? '✓' : '✖'} ${name}${gut ? '' : ` — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}

const [plan] = staffelPlaene(ladeStaffelGrenzen(CARTOON_STAFFELN))
pruefe('echte Yaml: Mighty Nein, Basis Staffel 1, Staffel 2 mit Kennung im Staffel-Raum', [plan?.sammel, plan?.basis, plan?.staffeln.map((s) => `${s.nr}:${s.kennung}:${s.von}-${s.bis}:${s.behalteSlug ?? '-'}`)], [-219080, 1, ['1:-219080:1-8:-', '2:7000004:9-16:true']])

const sammel = {
  id: -219080,
  slug: 'the-mighty-nein-219080',
  titleEn: 'The Mighty Nein',
  episodes: 16,
  dubConfidence: 'low',
  dubHinweis: { quelle: 'justwatch', anbieter: ['Prime Video'] },
  staffeln: [{ nr: 1, folgen: 8, start: '2025-11-19' }],
  staffelnQuelle: 'justwatch',
  streams: [{ platform: 'primevideo', url: 'https://www.primevideo.com/-/de/detail/x', dub: true, dubRanges: [{ from: 1, to: 8, dub: true }] }],
} as unknown as Title
const release = (slug: string, titleId: number, ab: number | undefined, am: string): Release => ({ slug, titleId, platform: 'primevideo', releaseType: 'batch', schedule: { firstEpisodeDate: am, ...(ab ? { firstEpisodeNumber: ab } : {}), episodeCount: 8 }, sources: ['https://example.org/a'] }) as unknown as Release
const termin = (id: string, slug: string, titleId: number, episode: number | undefined, date: string): ReleaseEvent => ({ id, releaseSlug: slug, titleId, date, platform: 'primevideo', ...(episode ? { episode } : {}) }) as unknown as ReleaseEvent
const leer = { sendungen: [], wiki: {} }

const titles = new Map<number, Title>([
  [-900, { id: -900, titleEn: 'Davor' } as unknown as Title],
  [-219080, structuredClone(sammel)],
  [-901, { id: -901, titleEn: 'Danach' } as unknown as Title],
])
const releases = [release('the-mighty-nein-s2-primevideo', -219080, 9, '2027-03-24'), release('fremd', -900, undefined, '2027-01-01')]
const events = [termin('e1', 'the-mighty-nein-s2-primevideo', -219080, 9, '2027-03-24'), termin('e2', 'fremd', -900, undefined, '2027-01-01')]
teileEinenSammeltitel(plan!, { titles, releases, events }, leer)

const s1 = titles.get(-219080)!
const s2 = titles.get(7000004)!
pruefe('Reihenfolge der Titel bleibt, Staffel 2 steht hinter Staffel 1', [...titles.keys()], [-900, -219080, 7000004, -901])
pruefe('Staffel 1: Kennung, Adresse und Weg mit Deutsch bleiben', [s1.slug, s1.streams?.[0]?.dub, s1.streams?.[0]?.dubRanges], ['the-mighty-nein-219080', true, [{ from: 1, to: 8, dub: true }]])
pruefe('Staffel 1: Name wie das Werk, 8 statt 16 Folgen, Aussage über Deutsch bleibt', [s1.titleDe, s1.episodes, s1.dubHinweis?.quelle, s1.staffelnQuelle], ['The Mighty Nein', 8, 'justwatch', 'justwatch'])
pruefe('Staffel 1 (Basis) bekommt keine Reihe: der vorhandene Titel bleibt unverändert', s1.franchiseId, undefined)
pruefe('Staffel 2: eigene Adresse, Name, 8 Folgen', [s2.slug, s2.titleDe, s2.staffelTitel?.nr, s2.episodes], ['the-mighty-nein-staffel-2-7000004', 'The Mighty Nein – Staffel 2', 2, 8])
pruefe('Staffel 2: kein Weg, keine geerbte Aussage über Deutsch', [s2.streams, s2.dubHinweis, s2.staffeln, s2.staffelnQuelle], [[], undefined, undefined, undefined])
pruefe('Staffel 2: Reihe der ersten, damit sie verlinkt wird', s2.franchiseId, -219080)
const r2 = releases.find((r) => r.titleId === 7000004)
pruefe('Release der Staffel 2: Slug unverändert, an Staffel 2, Folge in Staffelzählung', [r2?.slug, r2?.schedule.firstEpisodeNumber, releases.filter((r) => r.titleId === -219080).length], ['the-mighty-nein-s2-primevideo', undefined, 0])
pruefe('Termin: gleiche Kennung, an Staffel 2, Folge 1 der Staffel', [events[0]!.id, events[0]!.titleId, events[0]!.releaseSlug, events[0]!.episode], ['e1', 7000004, 'the-mighty-nein-s2-primevideo', 1])
pruefe('fremder Titel bleibt unberührt', [events[1]!.titleId, releases[1]!.titleId], [-900, -900])

/* Erbe: Staffel 2 mit eigenem Weg behält die Aussage über Deutsch; eine vorhandene Reihe bleibt; ohne Weg behält Staffel 1 ihre Aussage. */
const mitWeg = new Map<number, Title>([[-219080, { ...structuredClone(sammel), franchiseId: -5, streams: [{ ...sammel.streams![0]!, dubRanges: [{ from: 1, to: 16, dub: true }] }] } as Title]])
teileEinenSammeltitel(plan!, { titles: mitWeg, releases: [], events: [] }, leer)
pruefe('Staffel 2 mit Weg: Aussage über Deutsch bleibt, Reihe -5 bleibt an beiden', [mitWeg.get(7000004)?.dubHinweis?.quelle, mitWeg.get(7000004)?.staffelnQuelle, mitWeg.get(7000004)?.franchiseId, mitWeg.get(-219080)?.franchiseId], ['justwatch', 'justwatch', -5, -5])
const ohneWeg = new Map<number, Title>([[-219080, { ...structuredClone(sammel), streams: [] } as Title]])
teileEinenSammeltitel(plan!, { titles: ohneWeg, releases: [], events: [] }, leer)
pruefe('ohne Weg: Staffel 1 behält die Aussage, Staffel 2 verliert sie', [ohneWeg.get(-219080)?.dubHinweis?.quelle, ohneWeg.get(7000004)?.dubHinweis], ['justwatch', undefined])

/* Riegel: Ein Release, das auf beide Staffeln fällt, darf seinen Slug nicht behalten. */
let meldung = ''
try {
  const ev2 = [termin('a', 'beide', -219080, 3, '2026-01-01'), termin('b', 'beide', -219080, 10, '2027-03-24')]
  teileEinenSammeltitel(plan!, { titles: new Map([[-219080, structuredClone(sammel)]]), releases: [release('beide', -219080, undefined, '2026-01-01')], events: ev2 }, leer)
} catch (e) {
  meldung = (e as Error).message
}
pruefe('Release über beide Staffeln mit behalteSlug bricht den Bau ab', /fällt auf mehrere Staffeln/.test(meldung), true)

/* Cartoon-Weg der Phase: der Sammeltitel steht nicht in der Anime-Map, sondern in cartoons.json (Wegwerf-Wurzel). */
const wurzel = mkdtempSync(join(tmpdir(), 'staffel-cartoon-'))
try {
  const datei = join(wurzel, 'cartoons.json')
  writeFileSync(datei, JSON.stringify([{ id: -902, titleEn: 'Anderer Cartoon' }, structuredClone(sammel)]))
  const anime = new Map<number, Title>([[-900, { id: -900, titleEn: 'Davor' } as unknown as Title]])
  const rel3 = [release('the-mighty-nein-s2-primevideo', -219080, 9, '2027-03-24')]
  const ev3 = [termin('e1', 'the-mighty-nein-s2-primevideo', -219080, 9, '2027-03-24')]
  const rueck = teileStaffelTitel({ titles: anime, releases: rel3, events: ev3 }, { plaene: [plan!], ...leer }, datei)
  const geschrieben = JSON.parse(readFileSync(datei, 'utf8')) as Title[]
  pruefe('Cartoon-Weg: cartoons.json enthält beide Staffeln an Ort und Stelle', geschrieben.map((t) => [t.id, t.episodes ?? null]), [[-902, null], [-219080, 8], [7000004, 8]])
  pruefe('Cartoon-Weg: Release und Termin an Staffel 2, Anime-Map unberührt', [rel3[0]!.titleId, ev3[0]!.titleId, ev3[0]!.episode, [...anime.keys()]], [7000004, 7000004, 1, [-900]])
  pruefe('Cartoon-Weg: kein Sammeltitel für die Folgenlisten der Anime', rueck.length, 0)
  writeFileSync(datei, JSON.stringify([{ id: -902, titleEn: 'Anderer Cartoon' }]))
  teileStaffelTitel({ titles: anime, releases: [], events: [] }, { plaene: [], ...leer }, datei)
  pruefe('ohne Plan bleibt cartoons.json unberührt', readFileSync(datei, 'utf8'), JSON.stringify([{ id: -902, titleEn: 'Anderer Cartoon' }]))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

/* aktiv-Tag: nur eine Basis hinter Folge 1 braucht ihn (Zählung ab dem Merge-Tag), eine Yaml-Angabe bleibt. */
const horizont = { sammel: 21, titel: 'H', basis: 4, staffeln: [{ nr: 4, von: 37, bis: 48, kennung: 21 }] } as unknown as StaffelPlan
const heute = '2026-11-26'
pruefe('Basis ab Folge 1: kein aktiv-Tag', mitAktivTag([plan!], [], heute).map((p) => p.aktiv), [undefined])
pruefe('Basis hinter Folge 1, nicht im Bestand: Tag nach heute', mitAktivTag([horizont], [], heute).map((p) => p.aktiv), ['2026-11-27'])
pruefe('Basis hinter Folge 1, im Bestand: Tag von dort', mitAktivTag([horizont], [{ id: 21, staffelTitel: { aktiv: '2026-11-20' } } as unknown as Title], heute).map((p) => p.aktiv), ['2026-11-20'])
pruefe('aktiv aus der Yaml bleibt', mitAktivTag([{ ...horizont, aktiv: '2026-10-01' }], [], heute).map((p) => p.aktiv), ['2026-10-01'])

console.log(`${fehler ? '✖' : '✓'} Staffel-Schnitt Cartoon: ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
