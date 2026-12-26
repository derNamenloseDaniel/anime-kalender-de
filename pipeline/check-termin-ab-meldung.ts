/**
 * Zusicherung (26.12.2026, GROTESQQQUE 178972): Nennt eine Quelle einen festen Starttag bei einem Anbieter und lässt die Sprache offen, steht der Titel ab dem
 * Tag der Meldung mit `sprache: 'offen'` im Bestand, auch wenn er bis dahin nur im Katalog ohne Synchro lag. Echter Weg: `baueTitelGemessen`,
 * `ergaenzeTermineAusNewsUndTv`, `verschiebeHinterToggle` gegen eine Kulisse unter `AK_ROOT`; Wortlaut der Meldungen von Anime2You, übrige Kennungen erfunden.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-termin-ab-meldung-'))
const schreibe = (pfad: string[], inhalt: unknown) => {
  const ziel = join(wurzel, ...pfad)
  mkdirSync(join(ziel, '..'), { recursive: true })
  writeFileSync(ziel, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}

/* Der Tag der echten Meldung; der Bau liest die Uhr selbst. */
festeUhr('2026-12-10T10:00:00Z')
const { addDays } = await import('../shared/time.ts')
const HEUTE = '2026-12-10'
const START = '2026-12-24'
const JAHR = Number(START.slice(0, 4))
const GROTESQQQUE = 178972

const einzel = (id: number, name: string, kontext: string, mehr: object = {}) => ({
  articleTitle: `Netflix lizenziert neuen Original-Anime »${name}« + Trailer`,
  articleUrl: `https://www.anime2you.de/news/${id}/`,
  publishedAt: HEUTE,
  category: 'streaming',
  platforms: ['netflix'],
  dates: [{ iso: START, context: kontext }],
  dub: 'unklar',
  alreadyCurated: false,
  ...mehr,
})
const MELDUNGEN = [
  einzel(1083496, 'GROTESQQQUE', 'm Original-Anime »GROTESQQQUE« gesichert hat. Der rund 104-minütige Anthologie-Film steht voraussichtlich'),
  einzel(1, 'Nur Untertitel', '»Nur Untertitel« startet im Originalton mit deutschen Untertiteln'),
  einzel(2, 'Stiller Simulcast', '»Stiller Simulcast« startet im Simulcast', { platforms: ['crunchyroll'] }),
  einzel(3, 'Offener Simulcast', 'Die Sprachfassungen sind noch offen.', { platforms: ['crunchyroll'], dub: 'offen' }),
  einzel(4, 'Altes Land', '»Altes Land« startet'),
  einzel(5, 'Handurteil', '»Handurteil« startet'),
  einzel(6, 'Lange Her', '»Lange Her« startet', { dates: [{ iso: addDays(HEUTE, -61), context: '»Lange Her« startet' }] }),
  einzel(7, 'Unbekannter Name', '»Unbekannter Name« startet'),
  einzel(9, 'Hirayasumi', '»Hirayasumi« startet hierzulande um 17:15 Uhr im Simulcast'),
  { ...einzel(10, 'Hirayasumi', 'wird weltweit im Originalton mit Untertiteln gezeigt'), category: 'allgemein', publishedAt: addDays(HEUTE, -28), dates: [{ month: START.slice(0, 7), context: 'weltweit im Originalton mit Untertiteln bei Netflix' }], dub: 'nein' },
  einzel(8, 'Netflix geht', '»Netflix geht« läuft aus', { articleTitle: 'Netflix entfernt »Netflix geht« aus seinem Programm' }),
  {
    ...einzel(1073600, '', ''),
    articleTitle: 'Netflix: Alle Anime-Neuzugänge',
    dates: [],
    sammel: [
      { titel: 'Sammel Offen', datum: START, deutsch: false, spracheOffen: true, woechentlich: false, stream: ['Netflix'], folgen: 3 },
      { titel: 'Sammel OmU', datum: START, deutsch: false, woechentlich: false, stream: ['Netflix'] },
    ],
  },
]
/** Katalogtitel: Kennung, Name, Jahr. Alle hinter dem Schalter, keiner mit Beleg. */
const KATALOG: [number, string, number][] = [
  [GROTESQQQUE, 'GROTESQQQUE', JAHR], [900001, 'Nur Untertitel', JAHR], [900002, 'Stiller Simulcast', JAHR], [900003, 'Offener Simulcast', JAHR], [900004, 'Altes Land', JAHR - 8],
  [900005, 'Handurteil', JAHR], [900011, 'Hirayasumi', JAHR], [900006, 'Lange Her', JAHR], [900008, 'Netflix geht', JAHR], [900009, 'Sammel Offen', JAHR], [900010, 'Sammel OmU', JAHR],
]
const hinter = KATALOG.map(([id, titleRomaji, jpYear]) => ({ id, titleRomaji, titleEn: titleRomaji, jpYear, format: 'MOVIE' }))
schreibe(['data', 'cache', 'anilist-katalog.json'], { eintraege: KATALOG.map(([id, name, jahr]) => ({ id, mal: id + 1, t: [name, name, null], format: 'MOVIE', jahr, folgen: 3, start: `${jahr}-01-02`, genres: [], score: null, cover: null, rel: [] })) })
/* „-“: aniSearch nennt kein Deutsch, wie am 10.12.2026 bei 178972. Ohne Termin legt `verschiebeHinterToggle` so einen Titel zurück. */
schreibe(['data', 'anisearch-dubs.json'], Object.fromEntries(KATALOG.map(([id]) => [id, '-'])))
schreibe(['data', 'proposals', 'anime2you.json'], { proposals: MELDUNGEN })
schreibe(['data', 'ohne-synchro-von-hand.yaml'], '- anilistId: 900005\n  sources:\n    - https://example.org/probe\n')
schreibe(['data', 'ankuendigungen.yaml'], 'eintraege: []\n')
for (const leer of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml', 'synchro-von-hand.yaml']) schreibe(['data', leer], '[]\n')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Ein Bau vom Titel bis zum Verschieben, mit dem Bestand des Vorlaufs als `vorher`. */
async function bau(vorher: { haupt: unknown[]; hinter: unknown[] }): Promise<{ titles: Map<number, Title>; releases: Release[]; zeilen: string[] }> {
  schreibe(['public', 'data', 'titles.json'], vorher.haupt)
  schreibe(['public', 'data', 'ohne-synchro.json'], vorher.hinter)
  const { baueTitelGemessen } = await import('./bau/anisearch-abweichungen.ts')
  const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
  const { verschiebeHinterToggle } = await import('./bau/hinter-toggle.ts')
  const zeilen: string[] = []
  const original = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    const { titles, jpStart } = baueTitelGemessen({ byMal: {}, confidenceRaw: {}, byAniId: {}, anisearch: {} })
    const releases: Release[] = []
    ergaenzeTermineAusNewsUndTv({ titles, releases })
    verschiebeHinterToggle({ titles, releases, jpStart, mitStimmen: new Set(), heuteIso: HEUTE })
    return { titles, releases, zeilen }
  } finally {
    console.log = original
  }
}

try {
  const erster = await bau({ haupt: [], hinter })
  console.log('Erster Bau am Tag der Meldung:')
  const termin = erster.releases.find((r) => r.titleId === GROTESQQQUE)
  pruefe('GROTESQQQUE steht mit dem gemeldeten Starttag im Bestand', erster.titles.has(GROTESQQQUE) && termin?.schedule.firstEpisodeDate === START && termin.slug === 'auto-178972-netflix', termin)
  pruefe('… mit „Sprache offen“ und der Meldung als Quelle', termin?.sprache === 'offen' && termin.sources.join() === 'https://www.anime2you.de/news/1083496/', termin)
  const sammel = erster.releases.find((r) => r.titleId === 900009)
  pruefe('Sammelzeile „Sprache: unbekannt“ ebenso', erster.titles.has(900009) && sammel?.sprache === 'offen', sammel)
  pruefe('Crunchyroll nur bei ausdrücklich offener Sprache', erster.titles.has(900003) && !erster.titles.has(900002), [...erster.titles.keys()])
  pruefe('sonst kommt keiner: nur Untertitel (auch wenn das nur eine frühere Meldung sagt), anderes Jahr, Handurteil, 61 Tage vorbei, Abgang', [...erster.titles.keys()].sort().join() === [GROTESQQQUE, 900003, 900009].join(), [...erster.titles.keys()])
  pruefe('das Protokoll nennt die geholten und das Handurteil', erster.zeilen.some((z) => z.includes(`3 Titel aus dem Katalog geholt (${GROTESQQQUE}, 900003, 900009), 1 ausgelassen (Handurteil oder nicht im Katalog: 900005)`)), erster.zeilen.filter((z) => z.includes('Starttag gemeldet')))
  const verworfen = erster.zeilen.find((z) => z.includes('nicht geholt: 3'))
  pruefe('das Protokoll nennt die Meldungen ohne Titel mit Grund', Boolean(verworfen?.includes('»Altes Land«') && verworfen.includes('»Unbekannter Name«') && verworfen.includes('kein Titel dieses Namens und Jahres') && verworfen.includes('andere Meldung: nur Untertitel')), erster.zeilen.filter((z) => z.includes('Starttag gemeldet')))

  console.log('Zweiter Bau, der Titel steht jetzt im Hauptbestand:')
  const drin = [...erster.titles.values()]
  const zweiter = await bau({ haupt: drin, hinter: hinter.filter((t) => !erster.titles.has(t.id)) })
  pruefe('dieselben Titel und Termine wie im ersten', JSON.stringify([...zweiter.titles.keys()]) === JSON.stringify([...erster.titles.keys()]) && zweiter.releases.map((r) => r.slug).join() === erster.releases.map((r) => r.slug).join(), [...zweiter.titles.keys()])

  const { gemeldeteTitel } = await import('./bau/gemeldet-aus-katalog.ts')
  const namensvetter = { ...drin.find((t) => t.id === GROTESQQQUE)!, id: 900012 }
  const { ids, nicht } = gemeldeteTitel(MELDUNGEN.slice(0, 1) as never, drin, [namensvetter], HEUTE)
  pruefe('ein Namensvetter im Katalog verdrängt ihn nicht', [...ids].join() === String(GROTESQQQUE) && nicht.length === 0, [...ids])

  console.log('Leser der Sammelartikel:')
  const { leseSammelartikel, sammelVerwurf } = await import('./lib/sammelartikel.ts')
  const lies = (kopf: string, sprache: string) => leseSammelartikel([kopf, 'Episoden: 3 (komplett)', `Sprache: ${sprache}`, 'Stream: Netflix'].join('\n'), '2026-11-19')[0]!
  for (const wort of ['unbekannt', 'Noch nicht bekannt']) pruefe(`„Sprache: ${wort}“ ist offen`, lies('24. Dezember: »GROTESQQQUE«', wort).spracheOffen === true && sammelVerwurf(lies('24. Dezember: »GROTESQQQUE«', wort)) === undefined)
  pruefe('„Japanisch (UT)“ bleibt draußen', sammelVerwurf(lies('24. Dezember: »X«', 'Japanisch (UT)')) === 'kein deutscher Ton' && lies('24. Dezember: »X«', 'Japanisch (UT)').nurUntertitel === true)
  pruefe('„Deutsch“ ist nicht offen', lies('24. Dezember: »X«', 'Deutsch, Japanisch (UT)').spracheOffen === undefined && lies('24. Dezember: »X«', 'Deutsch, Japanisch (UT)').nurUntertitel === undefined)
  pruefe('Kopf „(OmU)“ schlägt „unbekannt“', sammelVerwurf(lies('24. Dezember: »X« (OmU)', 'unbekannt')) === 'kein deutscher Ton', lies('24. Dezember: »X« (OmU)', 'unbekannt'))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
