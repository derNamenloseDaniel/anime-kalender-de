/**
 * Die Disc einer JustWatch-Serie steht nicht an jeder Staffel (26.12.2026, Takagi-san Staffel 2, AniList 107068): JustWatch nennt Disc-Händler nur
 * serienweit, nie an einer Staffel. Teil 1 prüft die Regel (`ohneSerienDisc`), Teil 2 beide Aufrufer im Bau (erste Runde und Runde nach der Begrenzung)
 * auf einer Kulisse (`AK_ROOT` vor dem Import). Die Staffelform 12/12/12 ist aus `data/justwatch-audio.json` (Titel 107068, Stand 14.12.2026) abgeschrieben.
 *
 * Aufruf: `npx tsx pipeline/check-jw-serien-disc.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'jw-serien-disc-'))
process.env.AK_ROOT = wurzel
let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const angebot = (anbieter: string, art: string, url: string) => ({ anbieter, art, audio: [], url })
const dvd = angebot('Amazon DVD / Blu-ray', 'BUY', 'https://www.amazon.de/dp/B0FIXTURE1')
const thalia = angebot('Thalia', 'BUY', 'https://www.thalia.de/shop/home/artikeldetails/AFIXTURE')
const verleih = angebot('Videobuster', 'RENT', 'https://www.videobuster.de/dvd-bluray-verleih/900/fixture')
const digital = angebot('Amazon Video', 'BUY', 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.fixture-disc')
const eintrag = (jwId: string | undefined, folgen: number[] = [12, 12, 12]) => ({
  ...(jwId ? { jwId } : {}),
  angebote: [dvd, thalia, verleih, digital],
  staffeln: folgen.map((n, i) => ({ nr: i + 1, folgen: n, angebote: [] })),
})
const titel = (id: number, franchiseId: number | undefined, titleEn: string, jpYear: number, mehr: object = {}): Title =>
  ({ id, franchiseId, titleEn, jpYear, format: 'TV', episodes: 12, streams: [], keywords: [], genres: [], ...mehr }) as unknown as Title
const ausgabe = { name: 'aniSearch', url: 'https://www.anisearch.de/article/900,fixture', kind: 'buy' }

const TITEL = [
  titel(900201, 9301, 'Fixture Necken', 2018),
  titel(900202, 9301, 'Fixture Necken Season 2', 2019),
  titel(900203, 9301, 'Fixture Necken Season 3', 2022),
  titel(900204, 9301, 'Fixture Necken: Der Film', 2023, { format: 'MOVIE', episodes: 1 }),
  titel(900211, 9302, 'Fixture Eigene', 2010),
  titel(900212, 9302, 'Fixture Eigene Season 2', 2012, { watchLinks: [ausgabe] }),
  titel(900213, 9302, 'Fixture Eigene Season 3', 2014, { watchLinks: [{ ...ausgabe, name: 'Ausgabe bei aniSearch' }] }),
  titel(900214, 9302, 'Fixture Eigene Season 4', 2016, { watchLinks: [{ name: 'Kika', url: 'https://www.kika.de/fixture', kind: 'stream' }] }),
  titel(900221, 9303, 'Fixture Getrennt', 2009),
  titel(900222, 9303, 'Fixture Getrennt Season 2', 2011),
  titel(900223, 9303, 'Fixture Getrennt Season 3', 2014),
  titel(900231, 9304, 'Fixture Ohne Kennung', 2009),
  titel(900232, 9304, 'Fixture Ohne Kennung Season 2', 2011),
  titel(900241, undefined, 'Fixture Allein', 2011),
  titel(900251, 9305, 'Fixture Eine Staffel', 2011),
  titel(900252, 9305, 'Fixture Eine Staffel Season 2', 2013),
  titel(900261, 9306, 'Fixture Ohne Disc', 2011),
  titel(900262, 9306, 'Fixture Ohne Disc Season 2', 2013),
]
/* 900221 hat eine eigene JustWatch-Serie; 900222 und 900223 teilen eine zweite (Dragon Ball Z Kai): Die Disc gehört dort dem ersten der beiden. */
const JW = {
  900201: eintrag('ts-a'),
  900202: eintrag('ts-a'),
  900203: eintrag('ts-a'),
  900204: eintrag('ts-a'),
  900211: eintrag('ts-b'),
  900212: eintrag('ts-b'),
  900213: eintrag('ts-b'),
  900214: eintrag('ts-b'),
  900221: eintrag('ts-c'),
  900222: eintrag('ts-d'),
  900223: eintrag('ts-d'),
  900231: eintrag(undefined),
  900232: eintrag(undefined),
  900241: eintrag('ts-a'),
  900251: eintrag('ts-e', [24]),
  900252: eintrag('ts-e', [24]),
  /* Nur ein digitales Angebot: nichts zu verwerfen, der Titel steht nicht in der Zählung. */
  900261: { ...eintrag('ts-f'), angebote: [digital] },
  900262: { ...eintrag('ts-f'), angebote: [digital] },
}
const alsMap = (): Map<number, Title> => new Map(structuredClone(TITEL).map((t) => [t.id, t]))
const ALLES = 'Amazon DVD / Blu-ray,Thalia,Videobuster,Amazon Video'

async function regel(): Promise<void> {
  console.log('\nohneSerienDisc (Takagi-san nachgebaut):')
  const { ohneSerienDisc, serienDiscZeile } = await import('./bau/11-2-11-serien-disc.ts')
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  const aus = ohneSerienDisc(JW as never, alsMap())
  console.log = alt
  const von = (id: keyof typeof JW) => (aus[String(id)]?.angebote ?? []).map((a) => a.anbieter).join()
  gleich('Staffel 1 behält die Händler', von(900201), ALLES)
  gleich('Staffel 2 und 3 verlieren Kauf und Verleih der Disc, der digitale Kauf bleibt', [von(900202), von(900203)], ['Amazon Video', 'Amazon Video'])
  gleich('Film ohne Staffelnummer: nicht gewusst, alles bleibt', von(900204), ALLES)
  gleich('Folgestaffel mit eigener Disc-Ausgabe behält die Händler', von(900212), ALLES)
  gleich('„Ausgabe bei aniSearch“ und ein Stream-Weg sind keine eigene Disc', [von(900213), von(900214)], ['Amazon Video', 'Amazon Video'])
  gleich('Staffel 2 mit eigener JustWatch-Serie behält sie, Staffel 3 an derselben Serie nicht', [von(900221), von(900222), von(900223)], [ALLES, ALLES, 'Amazon Video'])
  gleich('ohne JustWatch-Kennung teilen zwei Titel nichts', [von(900231), von(900232)], [ALLES, ALLES])
  gleich('gleiche Serie, aber keine gemeinsame Reihe: alles bleibt', von(900241), ALLES)
  gleich('JustWatch führt nur eine Staffel: Staffel 2 verliert die Disc auch dann', [von(900251), von(900252)], [ALLES, 'Amazon Video'])
  gleich('die Staffelliste des Eintrags bleibt', aus['900202']?.staffeln?.length, 3)
  gleich('der gelesene Befund bleibt unverändert', JW[900202].angebote.length, 4)
  gleich('Baulog nennt Zahl und Kennungen', zeilen.some((z) => z.includes('Disc-Händler der ganzen Serie bei Folgestaffeln: 6 Titel ohne sie: 900202, 900203, 900213, 900214, 900223, 900252')), true)
  gleich('Baulog ohne Fund', serienDiscZeile([]), 'Disc-Händler der ganzen Serie bei Folgestaffeln: 0 Titel ohne sie')
}

const wege = (titles: Map<number, Title>, ids: number[]) => ids.map((id) => (titles.get(id)?.watchLinks ?? []).map((w) => w.name).sort().join())

async function aufrufer(): Promise<void> {
  console.log('\nBeide Runden im Bau:')
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify(JW))
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
  writeFileSync(join(wurzel, 'data', 'shop-wege-falsches-ziel.yaml'), '[]\n')
  const { ergaenzeWegeAusJustwatch } = await import('./bau/11-2-justwatch.ts')
  const { ergaenzeWegeNachBegrenzung } = await import('./bau/11-2-5-wege-nach-begrenzung.ts')
  const HAENDLER = 'Amazon (DVD / Blu-ray),Amazon Video,Thalia,Videobuster'
  const erste = alsMap()
  ergaenzeWegeAusJustwatch({ titles: erste, tmdbMehrdeutig: new Set(), istTot: () => false })
  gleich('erste Runde: Staffel 1 mit Händlern, Staffel 2 nur digital', wege(erste, [900201, 900202]), [HAENDLER, 'Amazon Video'])
  const zweite = alsMap()
  ergaenzeWegeNachBegrenzung({ titles: zweite, hatteStream: new Set([900201, 900202]), tmdbMehrdeutig: new Set(), istTot: () => false })
  gleich('Runde nach der Begrenzung: ebenso', wege(zweite, [900201, 900202]), [HAENDLER, 'Amazon Video'])
}

try {
  await regel()
  await aufrufer()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
