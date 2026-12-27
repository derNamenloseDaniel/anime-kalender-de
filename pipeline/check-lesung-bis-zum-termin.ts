/**
 * Zusicherung (27.12.2026): Eine Lesung mit künftigem Tag bleibt über die feste Frist hinaus im Speicher, samt Nachfrist nach dem Tag; eine alte Lesung ohne
 * künftigen Tag verfällt weiter, und nach 540 Tagen fällt jede. Geprüft an beiden Speichern, aus denen der Bau Termine macht (`ergaenzeBestand`,
 * `beschneide`), und am Termin selbst (`termineAusClaude`): Disc am 21.05.2027, gelesen am 16.12.2026, gebaut am 01.05.2027. Kennungen erfunden.
 */
import type { Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import type { Vorschlag } from './lib/sammelartikel-lauf.ts'

const HEUTE = '2027-05-01'
festeUhr(`${HEUTE}T10:00:00Z`)
const { ergaenzeBestand } = await import('./lib/anime2you-bestand.ts')
const { beschneide } = await import('./lib/sammelartikel-lauf.ts')
const { termineAusClaude } = await import('./bau/claude-termine.ts')

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

/** Name, Lesetag, Tag des Termins, bleibt sie am 01.05.2027? Frist der Lesungen: 90 Tage (31.01.2027), der Aussagen: 60 Tage (02.03.2027). */
const FAELLE: [string, string, string | null, boolean][] = [
  ['Tag kommt noch', '2026-12-16', '2027-05-21', true],
  ['Tag ist heute', '2026-12-16', '2027-05-01', true],
  ['letzter Tag der Nachfrist', '2026-12-16', '2027-03-02', true],
  ['Nachfrist vorbei', '2026-12-16', '2027-03-01', false],
  ['Tag längst vorbei', '2026-12-16', '2026-12-20', false],
  ['kein Tag', '2026-12-16', null, false],
  ['nur ein Monat', '2026-12-16', '2027-09', false],
  ['nach 540 Tagen', '2025-11-07', '2027-05-21', true],
  ['nach 541 Tagen', '2025-11-06', '2027-05-21', false],
  ['frisch, ohne Tag', '2027-04-20', null, true],
  ['frisch, Tag lange vorbei', '2027-04-20', '2026-10-01', true],
]
const bleiben = FAELLE.filter(([, , , bleibt]) => bleibt).map(([name]) => name)

const lesung = (titel: string, gelesenAm: string, datum: string | null, mehr: object = {}): GespeicherterVorschlag =>
  ({
    titel,
    zitat: `${titel} – Vol. 2 erscheint am 21. Mai 2027 auf Blu-ray.`,
    art: 'disc',
    sprache: 'deutsch',
    plattform: 'disc',
    datum,
    uhrzeit: null,
    anbieter: null,
    sender: null,
    wochentage: null,
    folgen: null,
    unsicher: null,
    wochentag: null,
    warnungen: [],
    artikelId: titel,
    artikel: 'Zwölf Blu-ray-Neuheiten',
    quelle: `https://www.anime2you.de/news/${titel.length}/`,
    veroeffentlicht: gelesenAm,
    gelesenAm,
    ...mehr,
  }) as unknown as GespeicherterVorschlag
const aussage = (titel: string, veroeffentlicht: string, datum: string | null): Vorschlag => ({ id: titel, ergebnis: { titel, ...(datum ? { datum } : {}), quelle: { veroeffentlicht } } }) as unknown as Vorschlag

const lesungen = FAELLE.map(([name, gelesen, tag]) => lesung(name, gelesen, tag))
const bestand = ergaenzeBestand({ gelesen: { alt: { am: '2026-12-16', vorschlaege: 1 } }, vorschlaege: lesungen }, [], {}, HEUTE)
gleich('Lesungen: es bleiben die mit kommendem Tag und die frischen', bestand.vorschlaege.map((v) => v.titel), bleiben)
gleich('Lesungen: die Liste der gelesenen Artikel behält ihre 90 Tage', Object.keys(bestand.gelesen), [])
gleich('Aussagen: dieselbe Regel', beschneide(FAELLE.map(([name, tag, datum]) => aussage(name, tag, datum)), HEUTE).map((v) => v.id), bleiben)

const titel = [900001, 900002].map((id) => ({ id, slug: `t-${id}`, titleEn: id === 900001 ? 'Kettensoldat' : 'Vergangenes', jpYear: 2026, format: 'TV', streams: [] }) as unknown as Title)
const kauf = { kauf: 'https://www.akibapass.de/de/detail/1' }
const vorher = { gelesen: {}, vorschlaege: [lesung('Kettensoldat', '2026-12-16', '2027-05-21', kauf), lesung('Vergangenes', '2026-12-16', '2027-01-15', kauf)] }
const dateien: Record<string, unknown> = { 'data/proposals/anime2you-extraktion.json': ergaenzeBestand(vorher, [], {}, HEUTE) }
const zeilen: string[] = []
const [log, warn] = [console.log, console.warn]
console.log = console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
const { releases } = termineAusClaude(new Map(titel.map((t) => [t.id, t])), [], ((pfad: string, sonst: unknown) => dateien[pfad] ?? sonst) as never)
console.log = log
console.warn = warn
gleich('Bau am 01.05.2027: der Disc-Termin vom 21.05. steht noch da, der vom Januar nicht mehr', releases.map((r) => `${r.titleId} ${r.schedule.firstEpisodeDate}`), ['900001 2027-05-21'])

const { bleibtBisZumTermin } = await import('./lib/aufbewahrung.ts')
gleich('die Regel allein: nur der Tag zählt, nie die Frische', FAELLE.filter(([, gelesen, tag]) => bleibtBisZumTermin(gelesen, tag, HEUTE)).map(([name]) => name), bleiben.filter((name) => !name.startsWith('frisch')))

console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
