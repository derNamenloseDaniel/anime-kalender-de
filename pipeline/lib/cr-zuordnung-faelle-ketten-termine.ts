/** Zusicherungen für Blockketten, Termine und Teilblöcke (Teil von `pipeline/check-crunchyroll-zuordnung.ts`). */
import { beurteileBlockketten, beurteileTeilblock, type CrSerie } from './crunchyroll-dub.ts'
import { alleTermine, termineAusSerie } from './crunchyroll-termine.ts'
import { pruefe } from './cr-zuordnung-pruefe.ts'
import type { Title } from '../../shared/types.ts'

const folge = (nummer: number, tag: string) => ({
  nummer,
  guid: `G${nummer}DEDE`,
  verfuegbarAb: `${tag}T21:30:00Z`,
})

const crSerie = (bloecke: { name: string; folgen: ReturnType<typeof folge>[] }[]): CrSerie =>
  ({
    url: 'https://example.test/apotheke',
    seriesId: 'CR1',
    quelle: 'api',
    katalog: 'de',
    geprueftAm: '2026-09-02',
    deutschImAngebot: true,
    staffeln: bloecke.map((b) => ({
      name: b.name,
      staffelId: b.name,
      folgen: b.folgen.length,
      kacheln: b.folgen.length,
      deutsch: b.folgen.length,
      fremd: 0,
      deutscheFassung: true,
      deutscheFolgen: b.folgen,
    })),
  }) as unknown as CrSerie

const crTitel = (id: number, episodes: number, jpYear: number): Title =>
  ({
    id,
    episodes,
    jpYear,
    titleRomaji: `T${id}`,
    streams: [{ platform: 'crunchyroll', url: 'https://example.test/apotheke', dub: true }],
  }) as unknown as Title

const macheSerie = (bloecke: unknown[]) =>
  ({
    url: 'https://www.crunchyroll.com/de/series/TEST/sword-art-online',
    seriesId: 'TEST',
    quelle: 'api' as const,
    katalog: 'de' as const,
    geprueftAm: '2026-09-23',
    deutschImAngebot: true,
    staffeln: bloecke,
  }) as never

const folgen = (n: number) => Array.from({ length: n }, (_, i) => ({ nummer: i + 1, deutsch: true }))
const wou = {
  name: 'Sword Art Online Alicization War of Underworld',
  folgen: 23,
  kacheln: 23,
  deutsch: 23,
  fremd: 0,
  deutscheFolgen: folgen(23),
}
/* An derselben Adresse liegt ein unvollständiger Block — daran scheitert die Blockkette. */
const alicization = {
  name: 'Sword Art Online Alicization',
  folgen: 25,
  kacheln: 25,
  deutsch: 24,
  fremd: 1,
  deutscheFolgen: folgen(24),
}
const teil = (id: number, name: string, ep: number) =>
  ({ id, titleRomaji: name, titleEn: name, titleDe: name, episodes: ep, format: 'TV', streams: [] }) as never

const wouTitel = [
  teil(108759, 'Sword Art Online: Alicization - War of Underworld', 12),
  teil(114308, 'Sword Art Online: Alicization - War of Underworld – Teil 2', 11),
]



/*
  **Blockketten: ein Block deckt mehrere unserer Staffeln.**

  Crunchyroll bündelt, wo wir trennen. „Dr. STONE Season 3" führt 22 deutsche
  Folgen; bei uns sind das „New World" (11) und „New World Cour 2" (11). Der
  Namensvergleich findet das nicht („Season 3" gegen „New World"), und
  `beurteileNachFolgennummern` auch nicht — dort beginnt jeder Block bei 1.

  Geprüft wird der echte Fall und die drei Sperren, die ihn eng halten.
*/
export function fallBlockketten(): void {
  const block = (name: string, folgen: number, deutsch: number) => ({
    name,
    folgen,
    deutsch,
    fremd: folgen - deutsch,
    deutscheFolgen: Array.from({ length: deutsch }, (_, i) => ({ nummer: i + 1 })),
  })
  const serie = (staffeln: unknown[]): CrSerie =>
    ({
      url: 'https://www.crunchyroll.com/de/dr-stone',
      seriesId: 'GYEXQKJG6',
      katalog: 'de',
      deutschImAngebot: true,
      geprueftAm: '2026-08-29',
      staffeln,
    }) as CrSerie
  const titel = (id: number, episodes: number, jpYear: number): Title =>
    ({ id, episodes, jpYear, format: 'TV' }) as unknown as Title

  const drStone = serie([
    block('Dr. STONE', 24, 24),
    block('Dr. STONE Staffel 2', 11, 11),
    block('Dr. STONE Season 3', 22, 22),
  ])
  const unsere = [titel(1, 24, 2019), titel(2, 11, 2021), titel(3, 11, 2023), titel(4, 11, 2023)]
  const u = beurteileBlockketten(drStone, unsere)
  pruefe('ein Block deckt zwei Staffeln, wenn die Summe exakt aufgeht', u.length === 4)
  pruefe('… und alle vier bekommen ihr Ja', u.every((x) => x.dub === true))

  pruefe(
    'ein Block mit fremdsprachigem Rest sperrt die ganze Kette',
    beurteileBlockketten(
      serie([block('S1', 12, 0), block('S2', 12, 12)]),
      [titel(1, 12, 2019), titel(2, 12, 2020)],
    ).length === 0,
  )
  pruefe(
    'geht die Summe nicht auf, wird gar nichts beurteilt',
    beurteileBlockketten(
      serie([block('S1', 24, 24), block('S2', 11, 11)]),
      [titel(1, 24, 2019), titel(2, 13, 2021)],
    ).length === 0,
  )
  pruefe(
    'bleibt ein Eintrag übrig, wird gar nichts beurteilt',
    beurteileBlockketten(
      serie([block('S1', 24, 24), block('S2', 11, 11)]),
      [titel(1, 24, 2019), titel(2, 11, 2021), titel(3, 12, 2023)],
    ).length === 0,
  )
  pruefe(
    'aus dem US-Katalog kommt keine Kette',
    beurteileBlockketten(
      { ...serie([block('S1', 24, 24), block('S2', 11, 11)]), katalog: 'us' },
      [titel(1, 24, 2019), titel(2, 11, 2021)],
    ).length === 0,
  )
}

/** Die Termine aus den Folgendaten (Kulisse, kein Bestand). */
export function fallTermineAusFolgen(): void {
  /*
    **Der Anlass ist der schlimmste Befund dieses Projekts.**

    Daniel am 02.09.2026 an „Die Tagebücher der Apothekerin“: Der Kalender
    zeigte als einzigen Termin eine Blu-ray im September 2026 und dazu „0 von
    24 Folgen erschienen · Wöchentlich Frs“ — für eine Serie, die seit dem
    18.11.2023 vollständig deutsch bei Crunchyroll liegt. Die Termine lagen die
    ganze Zeit im Repo (21.689 datierte deutsche Folgen), nur las sie niemand.

    Geprüft wird an einer **Kulisse**, nicht am Bestand: Was heute abgeleitet
    wird, hängt am Datenstand, und der ändert sich täglich (siehe CLAUDE.md,
    „Eine Prüfung, die rot wird, weil die Arbeit erledigt ist“).
  */
  /* Zwei Staffeln zu je drei Folgen, wöchentlich, zwei Jahre auseinander. */
  const zweiStaffeln = crSerie([
    { name: 'Staffel 1', folgen: [folge(1, '2023-11-18'), folge(2, '2023-11-25'), folge(3, '2023-12-02')] },
    { name: 'Staffel 2', folgen: [folge(1, '2025-01-31'), folge(2, '2025-02-07'), folge(3, '2025-02-14')] },
  ])
  const beide = [crTitel(1, 3, 2023), crTitel(2, 3, 2025)]

  const paare = termineAusSerie(zweiStaffeln, beide)
  pruefe('zwei Staffeln an einer Adresse werden chronologisch gepaart', paare.length === 2)
  pruefe(
    'die ältere Staffel bekommt den früheren Termin',
    paare[0]?.titleId === 1 && paare[0]?.firstEpisodeDate === '2023-11-18',
    JSON.stringify(paare[0]),
  )
  pruefe(
    'die neuere den späteren',
    paare[1]?.titleId === 2 && paare[1]?.firstEpisodeDate === '2025-01-31',
    JSON.stringify(paare[1]),
  )
  pruefe('der Wochentakt wird gemessen', paare.every((t) => t.rhythmus === 'weekly'))
  pruefe('das Ende steht, weil der Block vollständig datiert ist', paare[0]?.lastEpisodeDate === '2023-12-02')
  /*
    **22:30, nicht 21:30.** Crunchyroll liefert UTC; im Winter ist Berlin eine
    Stunde voraus. Wer nur `slice(0, 10)` nimmt, verschiebt jeden Termin nach
    22:00 UTC auf den Vortag.
  */
  pruefe('die Uhrzeit steht in Ortszeit Europe/Berlin', paare[0]?.time === '22:30', paare[0]?.time)

  /* Alles an einem Tag ist kein Sendeplan, sondern eine Katalogaufnahme. */
  const sammel = crSerie([
    { name: 'Staffel 1', folgen: [folge(1, '2023-02-23'), folge(2, '2023-02-23'), folge(3, '2023-02-23')] },
  ])
  const sammelTermin = termineAusSerie(sammel, [crTitel(1, 3, 2020)])
  pruefe('gleicher Tag für alle Folgen heißt Sammelrelease', sammelTermin[0]?.rhythmus === 'batch')

  /*
    **Die drei Riegel** — jeder einzeln geprüft, weil jeder allein zu wenig
    wäre. Ein falscher Termin trägt sich in den Kalender ein und schickt
    jemanden zu einer Folge, die es nicht gibt.
  */
  pruefe(
    'ungleiche Zahl von Blöcken und Titeln ergibt nichts',
    termineAusSerie(zweiStaffeln, [crTitel(1, 3, 2023)]).length === 0,
  )
  pruefe(
    'ein Paar mit falscher Folgenzahl verwirft die ganze Serie',
    termineAusSerie(zweiStaffeln, [crTitel(1, 3, 2023), crTitel(2, 12, 2025)]).length === 0,
  )
  pruefe(
    'kein Termin vor der japanischen Ausstrahlung',
    termineAusSerie(zweiStaffeln, [crTitel(1, 3, 2023), crTitel(2, 3, 2027)]).length === 0,
  )
  pruefe(
    'ohne belegte Synchro kein Termin',
    termineAusSerie(sammel, [
      { ...crTitel(1, 3, 2020), streams: [{ platform: 'crunchyroll', url: 'https://example.test/apotheke' }] } as unknown as Title,
    ]).length === 0,
  )
  pruefe(
    'aus dem US-Katalog kommt kein deutscher Termin',
    termineAusSerie({ ...sammel, katalog: 'us' } as CrSerie, [crTitel(1, 3, 2020)]).length === 0,
  )
}

/** Eine Serie an zwei Adressen (Aoashi). */
export function fallTermineMehrereAdressen(): void {
  /*
    **Eine Serie, zwei Adressen (Aoashi, 15.11.2026):** Staffel 1 hängt an `/de/series/<Kennung>/…`, Staffel 2 an `/de/…`; jede
    Adresse sieht „2 Blöcke, 1 Titel". Staffel 2 begann vor 22 Tagen (jenseits des 21-Tage-Fensters der Jüngsten-Regel).
  */
  const laufend = crSerie([
    { name: 'Staffel 1', folgen: [folge(1, '2026-03-04'), folge(2, '2026-03-11'), folge(3, '2026-03-18')] },
    { name: 'Staffel 2', folgen: [folge(1, '2026-10-25'), folge(2, '2026-11-01'), folge(3, '2026-11-08')] },
  ])
  const staffel2 = laufend.staffeln![1]!
  staffel2.folgen = 5 // fünf Folgen, drei deutsch: die Staffel läuft noch
  const adresseA = { ...laufend, url: 'https://example.test/aoashi' }
  const adresseB = { ...laufend, url: 'https://example.test/series/CR1/aoashi' }
  const mitUrl = (t: Title, url: string): Title => ({ ...t, streams: [{ platform: 'crunchyroll', url, dub: true }] }) as unknown as Title
  const nachUrl = new Map([
    [adresseB.url, [mitUrl(crTitel(1, 3, 2022), adresseB.url)]],
    [adresseA.url, [mitUrl(crTitel(2, 5, 2026), adresseA.url)]],
  ])
  const jetzt = Date.parse('2026-11-16T12:00:00Z')
  const getrennt = termineAusSerie(adresseA, nachUrl.get(adresseA.url)!, jetzt)
  pruefe('je Adresse allein bleibt es bei „2 Blöcke, 1 Titel“ (Ausgangslage)', getrennt.length === 0, JSON.stringify(getrennt))
  const vereint = alleTermine([adresseA, adresseB], nachUrl, jetzt)
  pruefe('alle Adressen zusammen: beide Staffeln bekommen genau einen Termin', vereint.length === 2, JSON.stringify(vereint))
  pruefe('Staffel 2 beginnt am 25.10.', vereint.find((t) => t.titleId === 2)?.firstEpisodeDate === '2026-10-25')
  pruefe(
    'ist der jüngste Block vollständig deutsch, bleibt es beim Verwerfen (Altbestand)',
    alleTermine([adresseA, adresseB].map((s) => ({ ...s, staffeln: s.staffeln!.map((b) => ({ ...b, folgen: b.deutsch })) })), nachUrl, jetzt).length === 0,
  )
  /* Riegel der Vereinigung: ein dritter Titel macht die Rechnung ungleich (3 Titel, 2 Blöcke) — nichts wird geraten. */
  const zuViele = new Map(nachUrl)
  const adresseD = { ...laufend, url: 'https://example.test/aoashi-drittel' }
  zuViele.set(adresseD.url, [mitUrl(crTitel(3, 9, 2023), adresseD.url)])
  pruefe('mehr Titel als Blöcke über alle Adressen: kein Termin', alleTermine([adresseA, adresseB, adresseD], zuViele, jetzt).length === 0)
  /* Eine Adresse, die allein aufgeht (zwei Titel, zwei Blöcke), behält ihren Weg und wird von der Vereinigung nicht übersprungen. */
  const adresseC = { ...laufend, url: 'https://example.test/aoashi-eigen' }
  const eigen = new Map([[adresseC.url, [mitUrl(crTitel(4, 3, 2022), adresseC.url), mitUrl(crTitel(5, 5, 2026), adresseC.url)]]])
  pruefe('Adresse mit eigener passender Paarung: beide Termine bleiben (ohne die Zahlenprüfung der Vereinigung würde sie übersprungen)', alleTermine([adresseA, adresseB, adresseC], new Map([...nachUrl, ...eigen]), jetzt).length === 2)
  /* Nur an (c) kippt der Fall davor: die Vereinigung hat 4 Titel für 2 Blöcke, Adresse C muss ihren eigenen Weg behalten (ohne (c) würde sie übersprungen). */
  /* Alle Titel an einer Adresse, eine Schwesteradresse ohne Titel steht davor: genau ein Satz Termine, keine Dubletten. */
  const leer = { ...laufend, url: 'https://example.test/aoashi-leer' }
  pruefe('Schwesteradresse ohne Titel vor der vollständigen: keine doppelten Termine', alleTermine([leer, adresseC], eigen, jetzt).length === 2)
}

/**
 * **Ein Block, den ein Titel und sein zweiter Teil zusammen füllen** (23.09.2026).
 *
 * Der reale Fall: „Sword Art Online Alicization War of Underworld" führt 23 deutsche Folgen,
 * bei uns sind das War of Underworld (12) und Teil 2 (11). Die Gefahr ist dieselbe wie bei
 * jeder Summenregel — zwei beliebige Titel, deren Folgenzahlen zufällig passen. Deshalb hier
 * die Gegenproben, nicht nur der Treffer.
 */
export function fallTeilblock(): void {
  console.log('\nEin Block, den ein Titel und sein zweiter Teil füllen')

  const urteile = beurteileTeilblock(macheSerie([alicization, wou]), wouTitel)
  pruefe(
    'beide Teile bekommen ihr Urteil, obwohl ein anderer Block unvollständig ist',
    urteile.length === 2 && urteile.every((u) => u.dub === true),
    urteile,
  )
  pruefe(
    'die Blockkette scheitert an genau diesem Fall — darum gibt es die Regel',
    beurteileBlockketten(macheSerie([alicization, wou]), wouTitel).length === 0,
  )

}

/** Gegenproben zum Teilblock. */
export function fallTeilblockGegenproben(): void {
  /* Gegenprobe 1: Die Summe stimmt, aber der zweite Titel gehört nicht zum Block. */
  const fremderZweiter = beurteileTeilblock(macheSerie([wou]), [
    teil(1, 'Sword Art Online: Alicization - War of Underworld', 12),
    teil(2, 'Attack on Titan Final Season', 11),
  ])
  pruefe('ein fremder Titel mit passender Folgenzahl bekommt nichts', fremderZweiter.length === 0, fremderZweiter)

  /* Gegenprobe 2: Die Summe geht nicht auf. */
  const summeDaneben = beurteileTeilblock(macheSerie([wou]), [
    teil(1, 'Sword Art Online: Alicization - War of Underworld', 12),
    teil(2, 'Sword Art Online: Alicization - War of Underworld – Teil 2', 12),
  ])
  pruefe('geht die Summe nicht auf, bleibt der Block unzugeordnet', summeDaneben.length === 0, summeDaneben)

  /* Gegenprobe 3: Der Block ist nicht restlos deutsch. */
  const halberBlock = beurteileTeilblock(macheSerie([{ ...wou, deutsch: 20, fremd: 3, deutscheFolgen: folgen(20) }]), wouTitel)
  pruefe('ein Block mit fremdsprachigen Folgen belegt nichts', halberBlock.length === 0, halberBlock)

  /* Gegenprobe 4: Zwei Anwärter auf den zweiten Teil sind mehrdeutig. */
  const zweiKandidaten = beurteileTeilblock(macheSerie([wou]), [
    ...wouTitel,
    teil(3, 'Sword Art Online: Alicization - War of Underworld – Recap', 11),
  ])
  pruefe('zwei mögliche zweite Teile sind mehrdeutig', zweiKandidaten.length === 0, zweiKandidaten)

  /* Gegenprobe 5: Ein kurzer Blockname („OVAs") trifft zu viele — dafür gibt es andere Wege. */
  const kurzerName = beurteileTeilblock(macheSerie([{ name: 'OVAs', folgen: 2, kacheln: 2, deutsch: 2, fremd: 0, deutscheFolgen: folgen(2) }]), [
    teil(1, 'OVAs', 1),
    teil(2, 'OVAs 2', 1),
  ])
  pruefe('ein kurzer Blockname belegt nichts', kurzerName.length === 0, kurzerName)

  /* Nur der deutsche Katalog zählt — der US-Katalog sagt nichts über unsere Tonspur. */
  const usKatalog = beurteileTeilblock({ ...(macheSerie([wou]) as object), katalog: 'us' } as never, wouTitel)
  pruefe('der US-Katalog belegt nichts', usKatalog.length === 0, usKatalog)
}
