/**
 * Zusicherungen zu `lib/bereich-begrenzen.ts` und seinem Schritt im Wege-Abschluss (27.12.2026, N128): Zählt der Anbieter eine Zusatzfolge mit
 * (Miraculous 10011124, Disney+ 27 statt 26), endet der Synchro-Bereich an der Folgenzahl und der Titel bleibt auf der Seite. Zählt der Beleg
 * die ganze Serie, fehlt eine Folge oder steht eine andere Staffel davor, bleibt der Bereich stehen und die Bestandsprüfung meldet ihn.
 * Zahlen der Fälle aus echten Handbelegen (August bis Dezember 2026). Kein Netz, kein `public/data`.
 */
import type { Title } from '../shared/types.ts'
import { bereicheUeberFolgenzahl } from './lib/bereich-folgenzahl.ts'
import { belegBegrenzbar, begrenzeBereiche, istFolgestaffel, lueckenlosDeutsch, mitnutzer, zuordnungsfaelle, type BelegBereich, type TitelInReihe } from './lib/bereich-begrenzen.ts'
import { suchadressenInTemp } from './lib/suchadressen-temp.ts'

let verletzt = 0
let gesamt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  gesamt++
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (a === b) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${a} statt ${b}`)
}

type Bereich = NonNullable<BelegBereich['dubRanges']>[number]
const ja = (from: number, to: number, checked?: number[]): Bereich => ({ from, to, dub: true, ...(checked ? { checked } : {}) })
const nein = (from: number, to: number): Bereich => ({ from, to, dub: false })
const zahlen = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1)
const seite = (id: number): string => `https://www.disneyplus.com/browse/entity-${id}`
const titel = (id: number, episodes: number | undefined, dubRanges: Bereich[], rest: Partial<Title> & { url?: string } = {}): TitelInReihe => {
  const { url = seite(id), ...felder } = rest
  return { id, episodes, jpYear: 2015, ...felder, streams: [{ platform: 'netflix', url: '' }, { platform: 'disneyplus', url, dubRanges }] }
}
const bereich = (t: TitelInReihe): Bereich[] | undefined => t.streams!.find((s) => s.platform === 'disneyplus')?.dubRanges
/** Begrenzt die Titel und nennt je Titel `begrenzt` oder den Grund dagegen; ohne Eintrag lag nichts über der Folgenzahl. */
function urteil(alle: TitelInReihe[], belege: BelegBereich[] = []): string[] {
  const { begrenzt, offen } = begrenzeBereiche(alle, belege)
  return [...begrenzt.map((b) => `${b.titleId} begrenzt ${b.bis}/${b.folgen}`), ...offen.map((b) => `${b.titleId} ${b.grund}`)]
}

console.log('Begrenzt wird:')
{
  const mira = titel(900124, 26, [ja(1, 27)])
  const tokyo = titel(900120, 24, [ja(1, 26)])
  gleich('eine und zwei Zusatzfolgen (Miraculous 27/26, Tokyo Revengers 26/24)', urteil([mira, tokyo]), ['900124 begrenzt 27/26', '900120 begrenzt 26/24'])
  gleich('der Bereich endet an der Folgenzahl', [bereich(mira), bereich(tokyo)], [[ja(1, 26)], [ja(1, 24)]])
  gleich('danach meldet die Bestandsprüfung nichts', bereicheUeberFolgenzahl([mira, tokyo], []).treffer, [])
  const stuecke = titel(900125, 12, [ja(7, 13), ja(1, 6)])
  gleich('zwei anschließende Stücke zählen als eines', [urteil([stuecke]), bereich(stuecke)], [['900125 begrenzt 13/12'], [ja(1, 12)]])
  const zweiSeiten = titel(900126, 12, [ja(1, 12)])
  zweiSeiten.streams!.push({ platform: 'disneyplus', url: seite(1), dubRanges: [ja(1, 13)] })
  gleich('von zwei Wegen beim selben Anbieter der richtige', [urteil([zweiSeiten]), zweiSeiten.streams!.map((s) => s.dubRanges)], [['900126 begrenzt 13/12'], [undefined, [ja(1, 12)], [ja(1, 12)]]])
}

console.log('Unberührt bleibt:')
{
  const genau = titel(900130, 26, [ja(1, 26)])
  const laufend = titel(900131, undefined, [ja(1, 27)])
  const sonder = titel(900132, 11, [ja(1, 11), nein(12, 12)])
  const beleg = [{ anilistId: 900132, platform: 'disneyplus', url: seite(900132), sonderfolgen: [12] }]
  gleich('Bereich bis zur Folgenzahl, Titel ohne Folgenzahl, belegte Sonderfolge (Oshi no Ko)', urteil([genau, laufend, sonder], beleg), [])
  gleich('ihre Bereiche sind dieselben', [bereich(genau), bereich(laufend), bereich(sonder)], [[ja(1, 26)], [ja(1, 27)], [ja(1, 11), nein(12, 12)]])
}

console.log('Gemeldet bleibt:')
{
  const faelle: [string, TitelInReihe, BelegBereich[], string][] = [
    ['ab drei Folgen zu viel (Hi Score Girl 15/12)', titel(900140, 12, [ja(1, 15)]), [], '3 Folgen zu viel'],
    ['ganze Serie statt Staffel (Spy × Family 25/12)', titel(900141, 12, [ja(1, 25)]), [], '13 Folgen zu viel'],
    ['beginnt nicht bei 1 (KonoSuba 2, nur Folge 11)', titel(900142, 10, [ja(11, 11)]), [], 'nicht jede Folge ab 1 deutsch gemessen'],
    ['Lücke in der Mitte', titel(900143, 12, [ja(1, 5), ja(7, 13)]), [], 'nicht jede Folge ab 1 deutsch gemessen'],
    ['Nein in der Mitte (One Punch Man, Folge 4)', titel(900144, 12, [ja(1, 3), nein(4, 4), ja(5, 13)]), [], 'nicht jede Folge ab 1 deutsch gemessen'],
    ['Nein an der Zusatzfolge', titel(900145, 24, [ja(1, 24), nein(25, 25)]), [], 'nicht jede Folge ab 1 deutsch gemessen'],
  ]
  const beimBeleg = (id: number, rest: Partial<BelegBereich>): BelegBereich[] => [{ anilistId: 1, platform: 'disneyplus' }, { anilistId: id, platform: 'disneyplus', url: seite(id), ...rest }]
  faelle.push(
    ['Handbeleg nennt nur einen Teil als gemessen', titel(900146, 26, [ja(1, 27)]), beimBeleg(900146, { dubRanges: [ja(1, 27, [1, 2, 27])] }), 'nicht jede Folge ab 1 deutsch gemessen'],
    ['Handbeleg mit Nein', titel(900147, 26, [ja(1, 27)]), beimBeleg(900147, { dubRanges: [nein(3, 3)] }), 'nicht jede Folge ab 1 deutsch gemessen'],
    ['Folge 13 neben der Sonderfolge 12', titel(900148, 11, [ja(1, 13)]), beimBeleg(900148, { sonderfolgen: [12] }), 'eigene Sonderfolgen im Handbeleg'],
  )
  for (const [name, t, belege, grund] of faelle) {
    const vorher = structuredClone(bereich(t))
    gleich(name, [urteil([t], belege), bereich(t)], [[`${t.id} ${grund}`], vorher])
  }
  gleich('die Bestandsprüfung meldet sie weiter', bereicheUeberFolgenzahl(faelle.map(([, t]) => t), []).treffer.length, 9)
  const ohneFolge = beimBeleg(900149, { dubRanges: [ja(1, 27, zahlen(27))] })
  gleich('Handbeleg voll gemessen, dazu eine Teilmeldung: begrenzt', urteil([titel(900149, 26, [ja(1, 27)])], [...ohneFolge, ...beimBeleg(900149, { dubRanges: [ja(12, 12), ja(26, 26)] })]), ['900149 begrenzt 27/26'])
  const fremd: BelegBereich[] = [
    { anilistId: 900149, platform: 'disneyplus', url: seite(2), dubRanges: [nein(1, 27)] },
    { anilistId: 900149, platform: 'netflix', dubRanges: [nein(1, 27)] },
    { anilistId: 900150, platform: 'disneyplus', dubRanges: [nein(1, 27)] },
  ]
  gleich('Nein an anderer Seite, anderem Anbieter, anderem Titel zählt nicht', urteil([titel(900149, 26, [ja(1, 27)])], fremd), ['900149 begrenzt 27/26'])
  gleich('Nein ohne Adresse zählt', urteil([titel(900149, 26, [ja(1, 27)])], [{ anilistId: 900149, platform: 'disneyplus', dubRanges: [nein(1, 27)] }]), ['900149 nicht jede Folge ab 1 deutsch gemessen'])
}

console.log('Reihe und geteilte Seite:')
{
  const reihe = { franchiseId: 900200 }
  const eins = titel(900200, 12, [ja(1, 13)], { ...reihe, jpYear: 2020 })
  const zwei = titel(900201, 12, [ja(1, 13)], { ...reihe, jpYear: 2022 })
  gleich('Staffel 1 ja, Staffel 2 nein (Folge 13 kann zu Staffel 1 gehören)', urteil([zwei, eins]), ['900200 begrenzt 13/12', '900201 Folgestaffel'])
  const special = titel(900202, 1, [], { ...reihe, jpYear: 2019 })
  gleich('ein früheres Special ist keine Staffel', istFolgestaffel(titel(900203, 12, [], { ...reihe, jpYear: 2020 }), [special]), false)
  gleich('eine frühere Reihe ohne Folgenzahl zählt', istFolgestaffel(titel(900203, 12, [], { ...reihe, jpYear: 2020 }), [titel(900204, undefined, [], { ...reihe, jpYear: 2019 })]), true)
  gleich('gleiches Jahr ohne Tag: Vorsicht', istFolgestaffel(titel(900203, 12, [], reihe), [titel(900204, 12, [], reihe)]), true)
  gleich('eine andere Reihe zählt nicht', istFolgestaffel(titel(900203, 12, [], reihe), [titel(900204, 12, [], { franchiseId: 900300, jpYear: 2010 }), titel(900205, 12, [], { jpYear: 2010 })]), false)
  gleich('der Kopf der Reihe trägt selbst keine Reihenkennung', istFolgestaffel(titel(900201, 12, [], { ...reihe, jpYear: 2022 }), [titel(900200, 12, [])]), true)

  const url = seite(900210)
  const film = titel(900211, 1, [], { url, jpYear: 2026 })
  const staffel = titel(900212, 12, [], { url, jpYear: 2026 })
  gleich('Seite mit einem Film geteilt (Shiboyugi 12/11): die Zusatzfolge ist der Film', urteil([titel(900210, 11, [ja(1, 12)], { url }), film]), ['900210 begrenzt 12/11'])
  gleich('Seite mit einer anderen Staffel geteilt', urteil([titel(900210, 11, [ja(1, 12)], { url }), film, staffel]), ['900210 Seite mit einer anderen Staffel geteilt'])
  gleich('Mitnutzer: gleiche Seite und gleicher Anbieter, nicht der Titel selbst', mitnutzer(film, { platform: 'disneyplus', url }, [film, staffel, titel(900213, 12, [])]).map((t) => t.id), [900212])
  gleich('ohne Adresse keine Mitnutzer', mitnutzer(film, { platform: 'netflix', url: '' }, [film, staffel]), [])
}

console.log('Geteilte Seite, der Beleg nennt die Staffel (Miraculous Staffel 4, Netflix 27 statt 26):')
{
  const url = seite(900230)
  const eins = titel(900230, 26, [], { url, jpYear: 2015 })
  const vier = (n = 27, rest: Partial<Title> = {}): TitelInReihe => titel(900231, 26, [ja(1, n)], { url, jpYear: 2021, franchiseId: 900230, titleDe: 'Miraculous Staffel 4', ...rest })
  const beleg = (note?: string, n = 27): BelegBereich => ({ anilistId: 900231, platform: 'disneyplus', url, dubRanges: [ja(1, n, zahlen(n))], note })
  const eigene = beleg('Folge 27: Folge 27 — Netflix: Staffel 4')
  const geteilt = ['900231 Seite mit einer anderen Staffel geteilt']
  const t = vier()
  gleich('eigene Staffel gemessen: begrenzt', [urteil([eins, t], [eigene]), bereich(t)], [['900231 begrenzt 27/26'], [ja(1, 26)]])
  gleich('eine andere Staffel gemessen: gemeldet', urteil([eins, vier()], [beleg('— Netflix: Staffel 3')]), geteilt)
  gleich('keine Staffel genannt: gemeldet', urteil([eins, vier()], [beleg()]), geteilt)
  gleich('kein Handbeleg: gemeldet', urteil([eins, vier()], []), geteilt)
  gleich('umgerechnete Notiz: gemeldet', urteil([eins, vier()], [beleg('— Netflix: Staffel 4 — Umrechnung: Folge 1 = 27')]), geteilt)
  gleich('Titel ohne Staffel im Namen: gemeldet', urteil([eins, vier(27, { titleDe: 'Miraculous' })], [eigene]), geteilt)
  gleich('ein zweiter langer Beleg ohne Staffel: gemeldet', urteil([eins, vier()], [eigene, beleg()]), geteilt)
  gleich('drei Folgen zu viel: gemeldet', urteil([eins, vier(29)], [beleg(eigene.note, 29)]), ['900231 3 Folgen zu viel'])
  const karte = new Map([eins, vier()].map((x) => [x.id, x]))
  gleich('kein Zuordnungsfall, ohne genannte Staffel schon', [belegBegrenzbar(eigene, karte), belegBegrenzbar(beleg(), karte)], [true, false])
}

console.log('Handbeleg als Zuordnungsfall:')
{
  const url = seite(900220)
  const t = titel(900220, 26, [ja(1, 26)])
  const alle = (...mehr: TitelInReihe[]): Map<number, TitelInReihe> => new Map([t, ...mehr].map((x) => [x.id, x]))
  const beleg = (bis: number, rest: Partial<BelegBereich> = {}): BelegBereich => ({ anilistId: 900220, platform: 'disneyplus', url, dubRanges: [ja(1, bis)], ...rest })
  const film = titel(900221, 1, [], { url })
  gleich('nur eine Zusatzfolge: kein Fall', belegBegrenzbar(beleg(27), alle()), true)
  gleich('bis zur Folgenzahl: nichts zu begrenzen', belegBegrenzbar(beleg(26), alle()), false)
  gleich('ganze Serie: Fall', belegBegrenzbar(beleg(50), alle()), false)
  gleich('die Seite führt noch einen Titel: Fall, mit und ohne Adresse am Beleg', [belegBegrenzbar(beleg(27), alle(film)), belegBegrenzbar(beleg(27, { url: undefined }), alle(film))], [false, false])
  gleich('Titel unbekannt, ohne Folgenzahl oder Beleg ohne Anbieter: Fall', [belegBegrenzbar(beleg(27, { anilistId: 900299 }), alle()), belegBegrenzbar({ ...beleg(27), anilistId: 900230 }, alle(titel(900230, undefined, []))), belegBegrenzbar(beleg(27, { platform: undefined }), alle())], [false, false, false])
  gleich(
    'Bestandsprüfung (höchstens acht Fälle): nur der Beleg der ganzen Serie zählt',
    zuordnungsfaelle([beleg(27), beleg(50), beleg(26), { anilistId: 900230, platform: 'netflix', dubRanges: [ja(1, 9)] }], [t, titel(900230, undefined, [])]),
    [`900220 disneyplus ${url}: bis Folge 50 bei 26`],
  )
  gleich('Beleg ohne Bereich', belegBegrenzbar({ anilistId: 900220, platform: 'disneyplus' }, alle()), false)
  gleich('lückenlos: leer ist nicht deutsch, die letzte Folge zählt mit', [lueckenlosDeutsch([], 1), lueckenlosDeutsch([ja(1, 3)], 3), lueckenlosDeutsch([ja(1, 3)], 4)], [false, true, false])
}

console.log('Verdrahtung (schliesseWegeAb):')
{
  suchadressenInTemp()
  const { schliesseWegeAb } = await import('./bau/11-wege-abschluss.ts')
  const rest = { watchLinks: [], keywords: [], genres: [] }
  const mira = { ...titel(9000124, 26, [ja(1, 27)]), ...rest, titleDe: 'Miraculous' } as unknown as Title
  const laenger = { ...titel(9000125, 12, [ja(1, 25)]), ...rest, titleDe: 'Ganze Serie' } as unknown as Title
  const gemessen = { ...titel(9000126, 26, [ja(1, 27)]), ...rest, titleDe: 'Teilweise gemessen' } as unknown as Title
  const checks = [{ anilistId: 9000126, platform: 'disneyplus', url: seite(9000126), dub: true, checkedAt: '2026-12-26', dubRanges: [ja(1, 27, [1, 27])] }]
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    schliesseWegeAb({
      titles: new Map([mira, laenger, gemessen].map((t) => [t.id, t])),
      anisearch: {},
      releases: [],
      zugangJeAdresse: new Map(),
      tmdbMehrdeutig: new Set(),
      toteAdressen: new Set(),
      linkBefunde: {},
      verweiseEntfernt: [],
      crAdresseZu: () => undefined,
      beantworteteSuchen: new Set(),
      suchOffen: [],
      alleChecks: checks as never,
      lautPruefungTot: () => false,
      checksJePlattform: new Map(),
      belegFuer: () => undefined,
    })
  } finally {
    console.log = alt
  }
  const wege = [mira, laenger, gemessen].map((t) => t.streams.find((s) => s.platform === 'disneyplus')?.dubRanges)
  gleich('nach dem Abschluss endet nur Miraculous an der Folgenzahl', wege, [[ja(1, 26)], [ja(1, 25)], [ja(1, 27)]])
  gleich('das Baulog nennt Titel, Anbieter, gemessen und Folgenzahl, und je offenem Fall den Grund', zeilen.filter((z) => z.includes('Bereich ')).map((z) => z.replace(/^.*?Bereich/, 'Bereich')), [
    'Bereich begrenzt: Miraculous (9000124), disneyplus: gemessen bis Folge 27, Titel hat 26',
    'Bereich nicht begrenzt (13 Folgen zu viel): Ganze Serie (9000125), disneyplus: gemessen bis Folge 25, Titel hat 12',
    'Bereich nicht begrenzt (nicht jede Folge ab 1 deutsch gemessen): Teilweise gemessen (9000126), disneyplus: gemessen bis Folge 27, Titel hat 26',
  ])
}

console.log(`check-bereich-begrenzen: ${gesamt - verletzt} von ${gesamt} Fälle grün`)
if (verletzt) process.exit(1)
