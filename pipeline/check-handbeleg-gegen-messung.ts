/**
 * Zusicherungen zu `bau/09-7-handbeleg-gegen-messung.ts`: Eine jüngere Crunchyroll-Messung genau dieser Staffel hebt die Obergrenze eines
 * alten Handbelegs, alles andere lässt sie stehen. Gefahren wird der echte Aufrufer `schliesseSynchroAb`, mit der echten Belegsuche.
 * Overgeared (1–1 am 07.10., Messung 12 von 12 am 13.12.) und Kill Blue (1–8 ja, 9–12 nein am 07.09., Messung 12 von 12 am 21.12.) stehen
 * mit Kennung, Adresse, Blockname und Daten aus `data/dub-confirmed.yaml` und `data/crunchyroll-dub.json` (Stand 24.12.2026) hier.
 * Läuft in `check:logic`. Aufruf: npx tsx pipeline/check-handbeleg-gegen-messung.ts
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { belegFuerAus, checksNachPlattform } from './bau/09-1-1-beleg-index.ts'
import { schliesseSynchroAb } from './bau/09-7-abschluss.ts'
import type { CrDubData } from './lib/crunchyroll-dub.ts'
import { gemesseneBereiche, type DubCheck } from './lib/dub-confirmed.ts'

type Spanne = [von: number, bis: number, dub: boolean]
type Block = { name: string; nummern: (number | string)[] }
interface Fall {
  id: number
  titel: Partial<Title>
  /** Bereiche des Handbelegs und sein Prüftag. */
  beleg: { spannen: Spanne[]; am: string; platform?: StreamLink['platform']; note?: string }
  /** Prüftag eines jüngeren Handbelegs zu einer anderen Seite desselben Anbieters. */
  andereSeiteAm?: string
  /** Blöcke des Katalogs und der Tag des Abrufs. */
  messung: { bloecke: Block[]; am?: string; katalog?: string; url?: string }
  weg?: Partial<StreamLink>
  /** Weitere Titel derselben Reihe. */
  reihe?: Partial<Title>[]
}

const bisN = (n: number, ab = 1): number[] => Array.from({ length: n - ab + 1 }, (_, i) => ab + i)
const urlVon = (id: number): string => `https://www.crunchyroll.com/de/series/GT00${id}/titel-${id}`

const titelVon = (id: number, zusatz: Partial<Title>): Title =>
  ({ id, format: 'TV', episodes: 12, jpYear: 2026, jpSeason: 'FALL', jpStart: '2026-10-01', streams: [], ...zusatz }) as unknown as Title

/** Fährt den Bauschluss mit genau diesen Fällen; gibt je Kennung die Bereiche des Wegs und `belegtBis` des Termins zurück. */
function fahre(faelle: Fall[]): Map<number, { bereiche: string; belegtBis: string }> {
  const titles = new Map<number, Title>()
  const releases: Release[] = []
  const belege: DubCheck[] = []
  const serien: unknown[] = []
  for (const f of faelle) {
    const platform = f.beleg.platform ?? 'crunchyroll'
    const dubRanges = f.beleg.spannen.map(([from, to, dub]) => ({ from, to, dub }))
    const url = platform === 'crunchyroll' ? urlVon(f.id) : `https://example.org/${platform}/${f.id}`
    const weg = { platform, url, dub: true, dubRanges, ...f.weg } as StreamLink
    titles.set(f.id, titelVon(f.id, { ...f.titel, streams: [weg] }))
    for (const t of f.reihe ?? []) titles.set(t.id!, titelVon(t.id!, t))
    const beleg = { anilistId: f.id, platform, dub: true, dubRanges: dubRanges.map((r) => ({ ...r })), checkedAt: f.beleg.am, note: f.beleg.note } as DubCheck
    belege.push(f.andereSeiteAm ? { ...beleg, url } : beleg)
    if (f.andereSeiteAm) belege.push({ ...beleg, url: `${url}-andere`, checkedAt: f.andereSeiteAm })
    releases.push({ slug: `r-${f.id}`, titleId: f.id, name: `Titel ${f.id}`, platform, releaseType: 'weekly', sources: [], schedule: { firstEpisodeDate: '2026-09-27' } } as unknown as Release)
    serien.push({
      url: f.messung.url ?? urlVon(f.id),
      seriesId: `GT00${f.id}`,
      katalog: f.messung.katalog ?? 'de',
      geprueftAm: f.messung.am,
      deutschImAngebot: true,
      staffeln: f.messung.bloecke.map((b) => ({ name: b.name, folgen: b.nummern.length, deutsch: b.nummern.length, deutscheFolgen: b.nummern.map((nummer) => ({ nummer })) })),
    })
  }
  const { belegFuer } = belegFuerAus({ ...checksNachPlattform({ alleChecks: belege }), alleChecks: belege })
  const schreibWurzel = mkdtempSync(join(tmpdir(), 'handbeleg-gegen-messung-'))
  try {
    schliesseSynchroAb({ titles, verweiseEntfernt: [], releases, crDub: { scrapedAt: '', serien } as unknown as CrDubData, belegFuer, schreibWurzel })
  } finally {
    rmSync(schreibWurzel, { recursive: true, force: true })
  }
  return new Map(
    faelle.map((f) => {
      const bereiche = (titles.get(f.id)!.streams[0]!.dubRanges ?? []).map((r) => `${r.from}-${r.to}${r.dub ? 'ja' : 'nein'}`).join(' ')
      const bis = releases.find((r) => r.titleId === f.id)!.schedule.belegtBis
      return [f.id, { bereiche, belegtBis: bis ? `${bis.folge}@${bis.am}` : '' }]
    }),
  )
}

const OVERGEARED: Fall = {
  id: 212888,
  titel: { titleEn: 'Overgeared', titleRomaji: 'Tempest' },
  beleg: { spannen: [[1, 1, true]], am: '2026-10-07' },
  messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(12) }], am: '2026-12-13' },
}
const KILL_BLUE: Fall = {
  id: 198113,
  titel: { titleDe: 'Kill Blue', titleRomaji: 'Kill Ao' },
  beleg: { spannen: [[1, 8, true], [9, 12, false]], am: '2026-09-07' },
  messung: { bloecke: [{ name: 'KILL BLUE', nummern: bisN(12) }], am: '2026-12-21' },
}
/** Ein Fall mit eigener Kennung, sonst wie Overgeared. */
const wie = (id: number, aenderung: Partial<Fall>): Fall => ({ ...OVERGEARED, id, titel: { titleEn: `Werk ${id}` }, ...aenderung })
const reihe = (id: number, franchiseId: number, titleEn: string, jpYear: number): Partial<Title> => ({ id, franchiseId, titleEn, jpYear, jpStart: `${jpYear}-10-01` })

/** Kennung → [Name, Fall, Bereiche danach, belegtBis danach]. */
const FAELLE: [string, Fall, string, string][] = [
  ['Overgeared: jüngere Messung hebt 1 auf 12, belegt am Messtag', OVERGEARED, '1-12ja', '12@2026-12-13'],
  ['Kill Blue: jüngere Messung widerlegt das Nein zu 9–12', KILL_BLUE, '1-12ja', '12@2026-12-21'],
  ['Laufende Staffel: gehoben wird nur bis zur gemessenen Folge', wie(900001, { messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(5) }], am: '2026-10-08' } }), '1-5ja', '5@2026-10-08'],
  [
    'Nein bleibt, wo die Messung die Folge nicht deutsch führt',
    wie(900002, { beleg: { spannen: [[1, 2, true], [3, 12, false]], am: '2026-10-07' }, messung: { bloecke: [{ name: 'Staffel 1', nummern: [1, 2, 3, 4, 6] }], am: '2026-12-13' } }),
    '1-4ja 5-5nein 6-6ja 7-12nein',
    '6@2026-12-13',
  ],
  ['Messung vom selben Tag ist nicht jünger', wie(900003, { messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(12) }], am: '2026-10-07' } }), '1-1ja', '1@2026-10-07'],
  ['Ältere Messung zählt nicht', wie(900004, { messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(12) }], am: '2026-10-06' } }), '1-1ja', '1@2026-10-07'],
  ['Messung ohne Tag zählt nicht', wie(900005, { messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(12) }] } }), '1-1ja', '1@2026-10-07'],
  ['US-Katalog zählt nicht', wie(900006, { messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(12) }], am: '2026-12-13', katalog: 'us' } }), '1-1ja', '1@2026-10-07'],
  ['Durchlaufende Zählung ab 13 zählt nicht, auch unter der Folgenzahl', wie(900007, { titel: { titleEn: 'Werk 900007', episodes: 24 }, messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(24, 13) }], am: '2026-12-13' } }), '1-1ja', '1@2026-10-07'],
  ['Mehr deutsche Folgen als der Titel hat: fremder Block', wie(900008, { messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(13) }], am: '2026-12-13' } }), '1-1ja', '1@2026-10-07'],
  ['Ohne Folgenzahl des Titels lässt sich die Zählung nicht prüfen', wie(900009, { titel: { titleEn: 'Werk 900009', episodes: undefined } }), '1-1ja', '1@2026-10-07'],
  [
    'Staffel 2 ohne Nummer im Namen: der Block „Staffel 1“ ist der von Staffel 1',
    wie(900010, { titel: { ...reihe(900010, 77, 'Werk Rückkehr', 2026) }, reihe: [reihe(900110, 77, 'Werk', 2024)] }),
    '1-1ja',
    '1@2026-10-07',
  ],
  [
    'Staffel 2 ohne Nummer im Namen: der Block „Staffel 2“ zählt, „Staffel 1“ daneben stört nicht',
    wie(900011, { titel: { ...reihe(900011, 78, 'Werk Rückkehr', 2026) }, reihe: [reihe(900111, 78, 'Werk', 2024)], messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(12) }, { name: 'Staffel 2', nummern: bisN(7) }, { name: 'OVA', nummern: [1] }], am: '2026-12-13' } }),
    '1-7ja',
    '7@2026-12-13',
  ],
  ['Block mit fremdem Namen zählt nicht', wie(900012, { messung: { bloecke: [{ name: 'Anderes Werk', nummern: bisN(12) }], am: '2026-12-13' } }), '1-1ja', '1@2026-10-07'],
  ['Block mit fremdem Namen und passender Nummer zählt nicht', wie(900021, { messung: { bloecke: [{ name: 'Anderes Werk Staffel 1', nummern: bisN(12) }], am: '2026-12-13' } }), '1-1ja', '1@2026-10-07'],
  ['Block heißt wie der englische Name', wie(900022, { titel: { titleDe: 'Werk auf Deutsch', titleEn: 'Work in English' }, messung: { bloecke: [{ name: 'WORK IN ENGLISH', nummern: bisN(12) }], am: '2026-12-13' } }), '1-12ja', '12@2026-12-13'],
  ['Block heißt wie der romanisierte Name', wie(900023, { titel: { titleDe: 'Werk auf Deutsch', titleRomaji: 'Sakuhin' }, messung: { bloecke: [{ name: 'Sakuhin', nummern: bisN(12) }], am: '2026-12-13' } }), '1-12ja', '12@2026-12-13'],
  ['Block „OVA“ ist keine Staffel', wie(900024, { messung: { bloecke: [{ name: 'OVA', nummern: bisN(2) }], am: '2026-12-13' } }), '1-1ja', '1@2026-10-07'],
  ['Teil einer Staffel ohne eigene Nummer: der namenlose Block zählt nicht', wie(900025, { titel: { ...reihe(900025, 79, 'Werk Film', 2026), format: 'MOVIE' }, reihe: [reihe(900125, 79, 'Werk', 2024), reihe(900126, 79, 'Werk Rückkehr', 2025)], messung: { bloecke: [{ name: '', nummern: bisN(12) }], am: '2026-12-13' } }), '1-1ja', '1@2026-10-07'],
  ['Titel ohne Angabe zur Reihe gilt als allein', wie(900026, { reihe: [{ id: 900127, titleEn: 'Werk ohne Reihe', jpYear: 2020 }] }), '1-12ja', '12@2026-12-13'],
  ['Fremde Reihe im Bestand ändert nichts', wie(900027, { titel: reihe(900027, 80, 'Werk allein', 2026) }), '1-12ja', '12@2026-12-13'],
  ['Zwei passende Blöcke sind mehrdeutig', wie(900013, { messung: { bloecke: [{ name: 'Staffel 1', nummern: bisN(12) }, { name: 'Season 1', nummern: bisN(9) }], am: '2026-12-13' } }), '1-1ja', '1@2026-10-07'],
  ['Block ohne deutsche Folgen macht den deutschen nicht mehrdeutig', wie(900014, { messung: { bloecke: [{ name: 'Season 1', nummern: [] }, { name: 'Staffel 1', nummern: bisN(12) }], am: '2026-12-13' } }), '1-12ja', '12@2026-12-13'],
  ['Halbe Folgen und Specials zählen nicht', wie(900015, { messung: { bloecke: [{ name: 'Staffel 1', nummern: [0, 1, 2, 2.5, 'SP'] }], am: '2026-12-13' } }), '1-2ja', '2@2026-12-13'],
  ['Sagt die Messung nichts Neues, bleibt der Prüftag des Handbelegs', wie(900016, { beleg: { spannen: [[1, 12, true]], am: '2026-10-07' } }), '1-12ja', '12@2026-10-07'],
  ['Anderer Anbieter: die Crunchyroll-Messung hebt keinen Netflix-Beleg', wie(900017, { beleg: { spannen: [[1, 1, true]], am: '2026-10-07', platform: 'netflix' }, messung: { ...OVERGEARED.messung, url: 'https://example.org/netflix/900017' } }), '1-1ja', '1@2026-10-07'],
  ['Weg ohne Ja bleibt unberührt', wie(900018, { weg: { dub: undefined } }), '1-1ja', ''],
  ['Messung unter anderer Schreibweise der Adresse: die Serienkennung zählt', wie(900019, { messung: { ...OVERGEARED.messung, url: 'http://www.crunchyroll.com/de/werk' } }), '1-12ja', '12@2026-12-13'],
  ['Weg mit Namensadresse ohne Kennung: der Bestand kennt sie', wie(900028, { weg: { url: 'http://www.crunchyroll.com/de/werk-900028' }, messung: { ...OVERGEARED.messung, url: 'http://www.crunchyroll.com/de/werk-900028' } }), '1-12ja', '12@2026-12-13'],
  ['Weg ohne Bereiche: hier nichts zu heben, die Bereiche setzt wie bisher setzeCrBereiche', wie(900029, { weg: { dubRanges: undefined } }), '1-12ja', '12@2026-10-07'],
  ['Prüftag kommt vom Beleg dieser Seite, nicht vom jüngeren einer anderen', wie(900030, { beleg: { spannen: [[1, 3, true]], am: '2026-10-07T08:00:00Z', platform: 'netflix' }, andereSeiteAm: '2026-11-07' }), '1-3ja', '3@2026-10-07'],
  ['Messung nach dem Beleg dieser Seite, vor dem einer anderen: gehoben', wie(900031, { andereSeiteAm: '2026-12-20' }), '1-12ja', '12@2026-12-13'],
  ['Ohne Folgenzahl des Titels: auch die gemessene Folge 1 hebt kein Nein auf', wie(900032, { titel: { titleEn: 'Werk 900032', episodes: undefined }, beleg: { spannen: [[1, 1, false], [2, 2, true]], am: '2026-10-07' }, messung: { bloecke: [{ name: 'Staffel 1', nummern: [1] }], am: '2026-12-13' } }), '1-1nein 2-2ja', '2@2026-10-07'],
]

let fehler = 0
function pruefe(name: string, ist: string, soll: string): void {
  if (ist === soll) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}: ${ist} statt ${soll}`)
}

const ergebnis = fahre(FAELLE.map(([, f]) => f))
for (const [name, f, bereiche, belegtBis] of FAELLE) {
  pruefe(name, `${ergebnis.get(f.id)!.bereiche} | ${ergebnis.get(f.id)!.belegtBis}`, `${bereiche} | ${belegtBis}`)
}

/** Bereiche aus dem Katalog selbst (kein Handbeleg) sind keine Obergrenze: Der Weg bleibt, wie die früheren Schritte ihn setzten. */
const ohneBereiche = wie(900020, { beleg: { spannen: [], am: '2026-10-07' }, weg: { dubRanges: [{ from: 1, to: 3, dub: true }] } })
pruefe('Handbeleg ohne Folgenangabe: keine Obergrenze, nichts zu heben', fahre([ohneBereiche]).get(900020)!.bereiche, '1-3ja')

/** Volles Ja ohne Bereiche: Die Folgen stehen nur in der Notiz (Thunder 3 bei Netflix, Beleg vom 17.11.2026). */
const NOTIZ = 'Folgen 1–12 mit deutschem Ton — Tonspuren: de|Deutsch, ja|Japanisch [Original]'
const voll = (id: number, beleg: Partial<Fall['beleg']>, weg?: Partial<StreamLink>): Fall =>
  wie(id, { beleg: { spannen: [], am: '2026-11-17T09:00:00Z', platform: 'netflix', note: NOTIZ, ...beleg }, weg })
const VOLL: [string, Fall, string][] = [
  ['Volles Ja ohne Bereiche: belegt bis zur letzten Folge der Notiz, am Prüftag', voll(900040, {}), '12@2026-11-17'],
  ['Volles Ja ohne Folgenangabe in der Notiz: nichts belegt', voll(900041, { note: 'Deutsche Tonspur vorhanden' }), ''],
  ['Weg mit eigenen Bereichen: sie gelten, nicht die Notiz', voll(900042, {}, { dubRanges: [{ from: 1, to: 3, dub: true }] }), '3@2026-11-17'],
  ['Beleg ohne Prüftag: nichts belegt', voll(900043, { am: '' }), ''],
]
/** Die Bereiche eines Belegs: eigene gehen vor, sonst die Notiz eines vollen Ja; ein Nein mit derselben Notiz zählt nicht. */
const bereicheVon = (c: Partial<DubCheck>): string => JSON.stringify(gemesseneBereiche(c as DubCheck) ?? null)
pruefe('Bereiche: aus der Notiz', bereicheVon({ dub: true, note: NOTIZ }), '[{"from":1,"to":12,"dub":true}]')
pruefe('Bereiche: eigene gehen vor', bereicheVon({ dub: true, note: NOTIZ, dubRanges: [{ from: 1, to: 3, dub: true }] }), '[{"from":1,"to":3,"dub":true}]')
pruefe('Bereiche: ein Nein trägt keine', bereicheVon({ dub: false, note: NOTIZ }), 'null')
const vollErgebnis = fahre(VOLL.map(([, f]) => f))
for (const [name, f, soll] of VOLL) pruefe(name, vollErgebnis.get(f.id)!.belegtBis, soll)

if (fehler) {
  console.error(`check-handbeleg-gegen-messung: ${fehler} Fehler`)
  process.exit(1)
}
console.log(`check-handbeleg-gegen-messung: ok (${FAELLE.length + 4 + VOLL.length} Fälle)`)
