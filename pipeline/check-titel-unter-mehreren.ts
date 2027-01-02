/**
 * Ein Name, mehrere Titel (`lib/titel-unter-mehreren.ts`, `lib/staffel-nach-teilen.ts`, 02.01.2027): die Regeln mit den Größen echter
 * Fälle, je Bedingung ein Fall, der offen bleiben muss. Den echten Abholer prüft `check-titel-unter-mehreren-lauf.ts`.
 */
import { lageDesTeils, type TeilTitel } from './lib/staffel-nach-teilen.ts'
import { nachStart } from './lib/staffel-nummern.ts'
import { waehleTitel, type WahlLage } from './lib/titel-unter-mehreren.ts'
import { schluesselAdresse, titelSchluessel } from './lib/zuordnung.ts'

const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/* --- Teile auf Staffeln. Titel: [Folgen, darf fehlen]; Kennung 1, 2 … in Reihenfolge. Antwort: „Titel+Versatz/Länge“. --- */
type Glied = [folgen: number | undefined, darfFehlen?: boolean]
const lage = (glieder: Glied[], teile: number[] | Map<number, number>, nr: number): string | null => {
  const titel: TeilTitel[] = glieder.map(([folgen, darfFehlen = false], i) => ({ id: i + 1, folgen, darfFehlen }))
  const u = lageDesTeils(teile instanceof Map ? teile : new Map(teile.map((n, i) => [i + 1, n])), titel, nr)
  return u === null || typeof u === 'string' ? u : `${u.id}+${u.versatz}/${u.laenge}`
}
const MIRACULOUS: Glied[] = [[26], [1, true], [25], [26], [1, true], [1, true], [26]]
const TEILE = [8, 6, 6, 6, 1, 6, 6, 6, 7, 6, 6, 1, 6, 7, 7, 7, 6, 6, 7, 6]
const alle = (nrn: number[]) => nrn.map((nr) => lage(MIRACULOUS, TEILE, nr))
gleich('Miraculous: Staffel 1', alle([1, 2, 4]), ['1+0/8', '1+8/6', '1+20/6'])
gleich('Miraculous: die einzelne Folge ist das Special, nicht der Anfang von Staffel 2', alle([5, 6, 9]), ['2+0/1', '3+0/6', '3+18/7'])
gleich('Miraculous: die einzelne Folge mitten in Staffel 3', alle([10, 12, 14]), ['4+0/6', '4+12/1', '4+19/7'])
gleich('Miraculous: Staffel 4, die beiden Specials davor führt Amazon nicht', alle([15, 18]), ['7+0/7', '7+20/6'])
gleich('Miraculous: danach kommt eine Staffel, die wir nicht führen', alle([19, 20, 21, 0]), ['dahinter', 'dahinter', null, null])
gleich('Ein Teil ist eine Folge länger: nichts geht auf', lage(MIRACULOUS, [8, 6, 6, 7, 1, 6, 6, 6, 7], 2), null)
gleich('Teil 3 fehlt: dahinter zählt nichts', [2, 4].map((nr) => lage(MIRACULOUS, new Map([[1, 8], [2, 6], [4, 6], [5, 6]]), nr)), [null, null])
gleich('Teil 3 fehlt: die volle Staffel davor gilt', lage([[14], [26]], new Map([[1, 8], [2, 6], [4, 6]]), 2), '1+8/6')
gleich('Die Teile enden mitten in Staffel 2: sie bleibt offen', [1, 2, 3].map((nr) => lage([[14], [26]], [8, 6, 6], nr)), ['1+0/8', '1+8/6', null])
gleich('Zwei Titel hintereinander aus je einem Teil', lage([[12], [13]], [12, 13], 2), '2+0/13')
gleich('Nur ein Teil und ein Titel: kein Beleg für die Zählung', lage([[12], [13]], [12], 1), null)
gleich('Ein Special allein belegt die Zählung nicht', lage([[1, true], [1, true]], [1, 1], 1), null)
gleich('Zwei Verteilungen: die Folge ist das Special oder der Anfang von Staffel 2', lage([[12], [1, true], [13], [12]], [6, 6, 1, 12], 3), null)
gleich('Zwei Verteilungen, aber beide sagen dasselbe', lage([[12], [1, true], [13], [12]], [6, 6, 1, 12], 2), '1+6/6')
gleich('Zwei Verteilungen, eine davon belegt die Zählung nicht', lage([[12], [1, true], [13], [12]], [12, 1, 12], 1), null)
gleich('Ein Titel ohne Folgenzahl: dahinter ist nichts bestimmt', [1, 3].map((nr) => lage([[12], [undefined], [12]], [6, 6, 12], nr)), ['1+0/6', null])

/* --- Die Auswahl. Kennung 100, 101 … in Reihenfolge; `teil`: eine Meldung mit den Feldern, auf die es ankommt. --- */
type Titel = { name: string; folgen?: number; en?: string; start?: string; /** Nur das Jahr ist bekannt. */ jahr?: number; format?: string; reihe?: number; seite?: string; nurReihe?: boolean; /** Folgenzahl in `franchises.json`, wo sie abweicht. */ inReihe?: number | null }
type Zeile = { b?: string; nr?: number; st?: number | null; folgen?: number | null; notiz?: string; seite?: string | null; name?: string; am?: string; staffeln?: [number, number][] }
interface Fall {
  plattform?: string
  name: string
  titel: Titel[]
  zeilen: Zeile[]
  vorschlag?: number[]
  adn?: Record<number, string>
  katalog?: number[]
  archiv?: Zeile[] | null
  /** `franchises.json` nennt die Glieder in anderer Folge. */
  umgekehrt?: boolean
}
const prime = (kennung: string) => `https://www.amazon.de/dp/${kennung}`

function baue({ plattform = 'primevideo', name, titel, zeilen, vorschlag, adn = {}, katalog = [], archiv = [], umgekehrt = false }: Fall): WahlLage {
  const mit = titel.map((t, i) => ({ id: 100 + i, titleDe: t.name, titleEn: t.en, format: t.format ?? 'TV', episodes: t.folgen, jpYear: 2001 + i, franchiseId: t.reihe ?? 100, seite: t.seite, nurReihe: t.nurReihe, inReihe: t.inReihe, jahr: t.jahr, start: t.jahr ? undefined : (t.start ?? `${2001 + i}-01-01`) }))
  const liste = mit.filter((t) => !t.nurReihe)
  const nachTitel = new Map<string, number[]>()
  for (const t of liste) for (const n of [t.titleDe, t.titleEn]) if (n) nachTitel.set(titelSchluessel(n), [...new Set([...(nachTitel.get(titelSchluessel(n)) ?? []), t.id])])
  const alsZeile = (z: Zeile) => ({
    id: 1,
    plattform,
    url: z.seite === null ? 'https://example.org/serie' : prime(z.seite ?? 'B0SEITE001'),
    befund: z.b ?? 'dub',
    titel: z.name ?? name,
    serientitel: null,
    folgen: z.folgen ?? null,
    folge_nr: z.nr ?? null,
    staffel: z.st === undefined ? 1 : z.st,
    staffeln: z.staffeln ? JSON.stringify(z.staffeln.map(([seq, folgen]) => ({ seq, folgen, name: `St. ${seq}`, erste: 1 }))) : null,
    notiz: z.notiz ?? '',
    seiten_kennung: z.seite === undefined ? 'B0SEITE001' : z.seite,
    gemeldet_am: `${z.am ?? '2026-11-01'}T10:00:00Z`,
  })
  return {
    gruppe: zeilen.map(alsZeile) as never,
    name,
    vorschlag: vorschlag ?? liste.map((t) => t.id),
    nachTitel,
    nachUrl: new Map(liste.flatMap((t) => (t.seite ? [[schluesselAdresse(prime(t.seite)), [t.id]] as const] : []))),
    liste: liste as never,
    reiheVon: new Map(mit.map((t) => [t.id, (umgekehrt ? [...mit].reverse() : mit).filter((x) => x.franchiseId === t.franchiseId).map((x) => ({ id: x.id, name: x.titleDe, format: x.format, jpStart: x.start, jpYear: x.jahr, episodes: x.inReihe === undefined ? x.episodes : x.inReihe }))])),
    adnStaffeln: () => adn,
    katalog: () => katalog,
    archiv: async (passt) => archiv && (archiv.map(alsZeile) as never as Parameters<typeof passt>[0][]).filter(passt),
  }
}
/** „titel 100,101 | 100: 1-2 ja“ — Titel, dahinter die umgerechneten Bereiche. */
async function wahl(fall: Fall): Promise<string | null> {
  const w = await waehleTitel(baue(fall))
  if (!w) return null
  if (w.art === 'offen') return `offen: ${w.zuTun}`
  const bereiche = w.art === 'titel' ? [...(w.jeTitel ?? [])].map(([id, t]) => `${id}: ${t.bereiche.map((b) => `${b.von}-${b.bis} ${b.dub ? 'ja' : 'nein'}`).join(', ')}${t.widersprueche.length ? ` strittig ${t.widersprueche.join()}` : ''}`) : []
  return [`${w.art} ${w.ids.join()}`, ...bereiche].join(' | ')
}
const folgen = (von: number, bis: number, dazu: Zeile = {}): Zeile[] => Array.from({ length: bis - von + 1 }, (_, i) => ({ nr: von + i, folgen: 1, ...dazu }))

/** Die einzeln geprüften Folgen je Titel. */
async function geprueft(fall: Fall): Promise<string> {
  const w = await waehleTitel(baue(fall))
  return w?.art === 'titel' ? [...(w.jeTitel ?? [])].map(([id, t]) => `${id}: ${t.bereiche.flatMap((b) => b.belegt).join()}`).join(' | ') : ''
}

/* Netflix: die eigene Staffelliste. */
const OSHI: Titel[] = [{ name: 'Oshi no Ko', folgen: 11 }, { name: 'Oshi no Ko', folgen: 13 }, { name: 'Oshi no Ko', folgen: 11 }]
const netflix = (staffeln: [number, number][], titel = OSHI, name = 'Oshi no Ko') => wahl({ plattform: 'netflix', name, titel, zeilen: [{ nr: 1, staffeln, seite: null }] })
gleich('Oshi no Ko: 11 und 13 Folgen', await netflix([[1, 11], [2, 13]]), 'titel 100,101')
gleich('Oshi no Ko: alle drei Staffeln', await netflix([[1, 11], [2, 13], [3, 11]]), 'titel 100,101,102')
gleich('Netflix: eine Folge weniger', await netflix([[1, 11], [2, 12]]), null)
gleich('Netflix: nur eine Staffel belegt nichts', await netflix([[1, 11]]), null)
gleich('Netflix: die Liste beginnt bei Staffel 2', await netflix([[2, 11], [3, 13]]), null)
gleich('Netflix: mehr Staffeln als wir', await netflix([[1, 11], [2, 13], [3, 11], [4, 12]]), null)
gleich('Netflix: die zweite Staffel heißt anders', await netflix([[1, 11], [2, 13]], [OSHI[0]!, { name: 'Oshi no Ko: Nachspiel', folgen: 13 }]), null)
gleich('Netflix: gleicher Name in zwei Reihen', await netflix([[1, 11], [2, 13]], [OSHI[0]!, { ...OSHI[1]!, reihe: 7 }]), null)
gleich('Netflix: nur der dritte Titel gehört zu einer anderen Reihe', await netflix([[1, 11], [2, 13]], [OSHI[0]!, OSHI[1]!, { ...OSHI[2]!, reihe: 7 }]), null)
gleich('Netflix: ohne Staffelliste', await wahl({ plattform: 'netflix', name: 'Oshi no Ko', titel: OSHI, zeilen: [{ nr: 1 }] }), null)

/* ADN: Staffel der Meldung gegen data/adn-staffelzuordnung.yaml. */
const SKLAVE: Titel[] = [{ name: 'Demon Slave: The Chained Soldier', folgen: 12 }, { name: 'Demon Slave: Staffel 2', folgen: 12 }]
const adn = (zeilen: Zeile[], zuordnung: Record<number, string> = { 100: '1', 101: '2' }, titel = SKLAVE) => wahl({ plattform: 'adn', name: 'Demon Slave', titel, zeilen, adn: zuordnung })
const beide = [...folgen(1, 12, { b: 'kein_dub' }), ...folgen(1, 12, { b: 'kein_dub', st: 2 })]
gleich('Demon Slave: beide Staffeln', await adn(beide), 'titel 100,101')
gleich('Demon Slave: nur Staffel 2', await adn(folgen(1, 12, { st: 2 })), 'titel 101')
gleich('ADN zählt durch: Staffel 2 ab Folge 13', await adn(folgen(13, 24, { st: 2 })), 'titel 101')
gleich('ADN: dieselbe Folge zweimal gemeldet zählt einmal', await adn([...folgen(1, 12), { nr: 12, folgen: 1 }]), 'titel 100')
gleich('ADN: eine Folge fehlt', await adn(beide.slice(1)), null)
gleich('ADN: Staffel 2 steht nicht in der Zuordnung', await adn(beide, { 100: '1' }), null)
gleich('ADN: eine Meldung ohne Staffel', await adn([...beide, { nr: 1, st: null }]), null)
gleich('ADN: eine Meldung ohne Folgennummer', await adn([...beide, { st: 1 }]), null)
gleich('ADN: zwei Titel teilen eine Staffel', await adn(folgen(1, 24), { 100: '1', 101: '1' }), 'titel 100,101')
gleich('ADN: Titel ohne Folgenzahl', await adn(folgen(1, 12), { 100: '1' }, [{ name: 'Demon Slave: The Chained Soldier' }]), null)

/* Prime: wörtlicher Name und Folgensumme. Die Reihe hat zwei weitere Serien, eine davon auch mit 52 Folgen. */
const TSUBASA: Titel[] = [{ name: 'Die tollen Fußballstars', folgen: 128 }, { name: 'Super Kickers 2006', folgen: 52 }, { name: 'Captain Tsubasa', en: 'Captain Tsubasa (2018)', folgen: 52 }, { name: 'Captain Tsubasa: Die Junioren', folgen: 39 }]
const NAME = 'Captain Tsubasa (2018)'
const tsubasa = (zeilen: Zeile[], titel = TSUBASA, name = NAME, vorschlag = [102]) => wahl({ name, titel, zeilen, vorschlag })
const HALB = 'Amazon-Seite B0SEITE001: nur 40 von 91 Folgen geladen — Rest ungeprüft'
const KANAL = `${HALB} — ACHTUNG: Kanal-Titel`
gleich('Captain Tsubasa: 91 = 52 + 39', await tsubasa([...folgen(52, 52, { b: 'kein_dub', notiz: KANAL }), ...folgen(53, 91, { notiz: KANAL })]), 'titel 102,103 | 102: 52-52 nein | 103: 1-39 ja')
gleich('Halb geladen ohne Kanal: das Nein belegt nichts', await tsubasa([...folgen(52, 52, { b: 'kein_dub', notiz: HALB }), ...folgen(53, 91, { notiz: HALB })]), 'titel 102,103 | 102:  | 103: 1-39 ja')
gleich('Ganz geladen: das Nein gilt', await tsubasa([...folgen(1, 60, { b: 'kein_dub' }), ...folgen(61, 91)]), 'titel 102,103 | 102: 1-52 nein | 103: 1-8 nein, 9-39 ja')
gleich('Widersprüche in der Zählung des Titels', await tsubasa([...folgen(1, 91), { nr: 54, folgen: 1, b: 'kein_dub' }]), 'titel 102,103 | 102: 1-52 ja | 103: 1-1 ja, 2-2 nein, 3-39 ja strittig 2')
gleich('Widersprüche an den Grenzen', await tsubasa([...folgen(1, 91), { nr: 52, folgen: 1, b: 'kein_dub' }, { nr: 53, folgen: 1, b: 'kein_dub' }, { nr: 91, folgen: 1, b: 'kein_dub' }]), 'titel 102,103 | 102: 1-51 ja, 52-52 nein strittig 52 | 103: 1-1 nein, 2-38 ja, 39-39 nein strittig 1,39')
gleich('Geprüfte Folgen in der Zählung des Titels', await geprueft({ name: NAME, titel: TSUBASA, zeilen: [51, 52, 53, 54, 91].map((nr) => ({ nr, folgen: 1 })), vorschlag: [102] }), '102: 51,52 | 103: 1,2,39')
gleich('Die Folgenzahl des Titels geht der in der Reihe vor', await tsubasa([{ folgen: 91 }], TSUBASA.map((t, i) => (i === 3 ? { ...t, inReihe: 13 } : t))), 'titel 102,103 | 102: 1-52 ja | 103: 1-39 ja')
gleich('Eine Aussage zur ganzen Seite', await tsubasa([{ folgen: 91 }]), 'titel 102,103 | 102: 1-52 ja | 103: 1-39 ja')
gleich('Eine Aussage zur halb geladenen Seite', await tsubasa([{ folgen: 40, notiz: HALB }]), null)
gleich('Zwei Aussagen zur ganzen Seite, verschieden', await tsubasa([{ folgen: 91 }, { folgen: 91, b: 'kein_dub' }]), null)
gleich('Nur ein Ausschnitt geladen: die genannte Gesamtzahl zählt', await tsubasa(folgen(53, 60, { notiz: KANAL })), 'titel 102,103 | 102:  | 103: 1-8 ja')
gleich('52 Folgen haben zwei Titel', await tsubasa([{ folgen: 52 }]), null)
gleich('128 Folgen hat nur der genannte: ein einzelner Titel bleibt offen', await tsubasa([{ folgen: 128 }], TSUBASA, 'Die tollen Fußballstars', [100]), null)
gleich('39 Folgen: nicht der genannte Titel', await tsubasa([{ folgen: 39 }]), null)
gleich('90 Folgen gehen nicht auf', await tsubasa([{ folgen: 90 }]), null)
gleich('180 = 128 + 52 beginnt nicht beim genannten Titel', await tsubasa([{ folgen: 180 }]), null)
gleich('Zwei Stellen der Reihe mit derselben Summe', await tsubasa([{ folgen: 91 }], [...TSUBASA, { name: 'Neu', folgen: 91 }]), null)
gleich('Ein Glied der Reihe ohne Folgenzahl', await tsubasa([{ folgen: 91 }], [{ name: 'Alt' }, ...TSUBASA.slice(1)]), null)
gleich('Ein Glied, das wir nur ohne Synchro kennen, zählt mit', await tsubasa([{ folgen: 91 }], [...TSUBASA.slice(0, 3), { name: 'Zwischenstaffel', folgen: 13, nurReihe: true }, TSUBASA[3]!]), null)
gleich('Die zweite Hälfte kennen wir nur ohne Synchro', await tsubasa([{ folgen: 91 }], [...TSUBASA.slice(0, 3), { ...TSUBASA[3]!, nurReihe: true }]), null)
gleich('Die Seite nennt Staffel 3, der Titel ist die dritte', await tsubasa([{ folgen: 91, st: 3 }], TSUBASA.map((t, i) => (i === 2 ? { ...t, name: 'Die tollen Fußballstars 3', en: NAME } : t))), 'titel 102,103 | 102: 1-52 ja | 103: 1-39 ja')
gleich('Die Seite nennt Staffel 2', await tsubasa([{ folgen: 91, st: 2 }]), null)
gleich('Der Name steht an zwei Titeln', await tsubasa([{ folgen: 91 }], [...TSUBASA.slice(0, 3), { ...TSUBASA[3]!, en: NAME }]), null)
gleich('Der Name ist nur ähnlich', await tsubasa([{ folgen: 91 }], TSUBASA, 'Captain'), null)
gleich('Ohne Seitenkennung', await tsubasa([{ folgen: 91, seite: null }]), null)
gleich('Ein „nicht verfügbar“ in der Gruppe', await tsubasa([...folgen(53, 91), { b: 'weg' }]), null)
gleich('Ohne Namenstreffer', await tsubasa([{ folgen: 91 }], TSUBASA, NAME, []), null)

/* Prime: Teile auf eigenen Seiten. Teil 1 (14 Folgen) steht an Staffel 1 (26). */
const SERIE: Titel[] = [{ name: 'Mira: Die Serie', folgen: 26, seite: 'B0TEIL0001' }, { name: 'Mira: Weihnachten', folgen: 1, format: 'SPECIAL' }, { name: 'Mira: Die Serie Staffel 2', folgen: 12 }]
const teil = (st: number, n: number, dazu: Zeile = {}): Zeile => ({ st, folgen: n, seite: `B0TEIL${String(st).padStart(4, '0')}`, ...dazu })
const ARCHIV = [teil(1, 14, { name: 'Mira: Die Serie' }), teil(2, 12), teil(3, 1), teil(4, 6), teil(5, 6), teil(6, 8)]
const mira = (zeilen: Zeile[], dazu: Partial<Fall> = {}) => wahl({ name: 'Mira', titel: SERIE, zeilen, archiv: ARCHIV, ...dazu })
gleich('Teile: der zweite', await mira([ARCHIV[1]!]), 'titel 100 | 100: 15-26 ja')
gleich('Teile: das Special', await mira([ARCHIV[2]!]), 'titel 101 | 101: 1-1 ja')
gleich('Teile: kein Deutsch, in Staffel 2', await mira([{ ...ARCHIV[4]!, b: 'kein_dub' }]), 'titel 102 | 102: 7-12 nein')
gleich('Teile: je Folge gemeldet', await mira([{ ...ARCHIV[4]!, nr: 1, folgen: 1 }, { ...ARCHIV[4]!, nr: 6, folgen: 1 }, { ...ARCHIV[4]!, nr: 6, folgen: 1, b: 'kein_dub' }]), 'titel 102 | 102: 7-7 ja, 12-12 nein strittig 12')
gleich('Teile: geprüfte Folgen in der Zählung des Titels', await geprueft({ name: 'Mira', titel: SERIE, archiv: ARCHIV, zeilen: [{ ...ARCHIV[4]!, nr: 2, folgen: 1 }, { ...ARCHIV[4]!, nr: 6, folgen: 1 }] }), '102: 8,12')
gleich('Teile: die Reihe steht in anderer Folge da', await mira([ARCHIV[2]!], { umgekehrt: true }), 'titel 101 | 101: 1-1 ja')
gleich('Teile: am selben Tag gestartet, die kleinere Kennung zuerst', await mira([ARCHIV[3]!], { umgekehrt: true, titel: [SERIE[0]!, { ...SERIE[1]!, start: '2003-01-01' }, SERIE[2]!] }), 'titel 102 | 102: 1-6 ja')
gleich('Teile: ein Special, das Amazon nicht führt', await mira([ARCHIV[3]!], { titel: [...SERIE.slice(0, 2), { ...SERIE[2]!, start: '2005-01-01' }, { name: 'Mira: Film', folgen: 3, format: 'MOVIE', start: '2004-01-01' }] }), 'titel 102 | 102: 1-6 ja')
gleich('Teile: die Seite eines Specials ist kein Anker', await mira([ARCHIV[1]!], { titel: [SERIE[0]!, { ...SERIE[1]!, seite: 'B0SPECIAL1' }, SERIE[2]!], archiv: [...ARCHIV, { st: 1, folgen: 1, seite: 'B0SPECIAL1', name: 'Mira: Weihnachten' }] }), 'titel 100 | 100: 15-26 ja')
gleich('Teile: auch eine Webserie', await mira([ARCHIV[1]!], { titel: [{ ...SERIE[0]!, format: 'ONA' }, ...SERIE.slice(1)] }), 'titel 100 | 100: 15-26 ja')
gleich('Teile: die Folgenzahl des Titels geht der in der Reihe vor', await mira([ARCHIV[1]!], { titel: [{ ...SERIE[0]!, inReihe: 20 }, ...SERIE.slice(1)] }), 'titel 100 | 100: 15-26 ja')
gleich('Teile: am Tag der Meldung gestartet', await mira([ARCHIV[3]!], { titel: [...SERIE.slice(0, 2), { ...SERIE[2]!, start: '2026-11-01' }] }), 'titel 102 | 102: 1-6 ja')
gleich('Teile: nach der letzten Staffel', await mira([ARCHIV[5]!]), 'offen: Teil einer Staffel, die wir nicht führen: Staffel anlegen')
/* Miraculous Staffel 5 nennt nur ihr Jahr, Staffel 4 steht mit einem Tag im Dezember desselben Jahrs: Beide haben gleich viele Folgen. */
const NUR_JAHR: Titel[] = [SERIE[0]!, { name: 'Mira: Die Serie Staffel 2', folgen: 12, start: '2022-12-26' }, { name: 'Mira: Die Serie Staffel 3', folgen: 12, jahr: 2022 }]
const NUR_JAHR_ARCHIV = [ARCHIV[0]!, ARCHIV[1]!, teil(3, 12), teil(4, 12)]
gleich('Teile: Staffel ohne Starttag kommt nach der datierten desselben Jahrs', [await mira([teil(3, 12)], { titel: NUR_JAHR, archiv: NUR_JAHR_ARCHIV }), await mira([teil(4, 12)], { titel: NUR_JAHR, archiv: NUR_JAHR_ARCHIV })], ['titel 101 | 101: 1-12 ja', 'titel 102 | 102: 1-12 ja'])
gleich('nachStart: Tag vor Jahr, sonst die Kennung', [nachStart({ id: 2, name: 'b', jpStart: '2022-12-26' }, { id: 1, name: 'a', jpYear: 2022 }) < 0, nachStart({ id: 1, name: 'a', jpYear: 2022 }, { id: 2, name: 'b', jpStart: '2023-01-01' }) < 0, nachStart({ id: 1, name: 'a', jpYear: 2022 }, { id: 2, name: 'b', jpYear: 2022 }) < 0, nachStart({ id: 1, name: 'a' }, { id: 2, name: 'b', jpYear: 2022 }) > 0], [true, true, true, true])
gleich('Teile: Archiv nicht lesbar', await mira([ARCHIV[1]!], { archiv: null }), null)
gleich('Teile: Teil 1 steht an keinem Titel', await mira([ARCHIV[1]!], { titel: [{ ...SERIE[0]!, seite: undefined }, ...SERIE.slice(1)] }), null)
gleich('Teile: Teil 1 steht an Staffel 2', await mira([ARCHIV[1]!], { titel: [{ ...SERIE[0]!, seite: undefined }, SERIE[1]!, { ...SERIE[2]!, seite: 'B0TEIL0001' }] }), null)
gleich('Teile: ein Titel heißt wörtlich wie die Seite', await mira([ARCHIV[1]!], { titel: [...SERIE, { name: 'Mira', folgen: 12, reihe: 7 }] }), null)
gleich('Teile: zwei Seiten tragen dieselbe Nummer', await mira([ARCHIV[1]!], { archiv: [...ARCHIV, { ...ARCHIV[1]!, seite: 'B0ANDERE02' }] }), null)
gleich('Teile: eine andere Serie mit eigener Nummer 2 stört nicht', await mira([ARCHIV[1]!], { archiv: [...ARCHIV, { ...ARCHIV[1]!, seite: 'B0ANDERE02', name: 'Etwas anderes' }] }), 'titel 100 | 100: 15-26 ja')
gleich('Teile: ein „nicht verfügbar“ im Archiv zählt nicht', await mira([ARCHIV[1]!], { archiv: [...ARCHIV, { ...ARCHIV[1]!, seite: 'B0ANDERE02', b: 'weg' }] }), 'titel 100 | 100: 15-26 ja')
gleich('Teile: die Meldung nennt eine andere Folgenzahl als das Archiv', await mira([teil(2, 11)]), null)
gleich('Teile: halb geladen', await mira([teil(2, 6, { notiz: 'nur 6 von 12 Folgen geladen' })]), null)
gleich('Teile: halb geladen, je Folge gemeldet', await mira([teil(2, 1, { nr: 3, notiz: 'nur 6 von 12 Folgen geladen' })]), null)
gleich('Teile: Meldung ohne Nummer', await mira([{ ...ARCHIV[1]!, st: null }]), null)
gleich('Teile: zwei Nummern in einer Gruppe', await mira([ARCHIV[1]!, ARCHIV[2]!]), null)
gleich('Teile: die Staffel dazwischen kennen wir nur ohne Synchro', await mira([ARCHIV[3]!], { titel: [...SERIE.slice(0, 2), { ...SERIE[2]!, nurReihe: true }] }), null)
gleich('Teile: eine Staffel ohne Synchro verschiebt die folgende', await mira([teil(3, 12)], { titel: [SERIE[0]!, { name: 'Mira: Zwischenstück', folgen: 12, nurReihe: true }, { name: 'Mira: Die Serie Staffel 2', folgen: 12 }], archiv: [ARCHIV[0]!, ARCHIV[1]!, teil(3, 12), teil(4, 12)] }), null)
gleich('Teile: eine Staffel nach dem Tag der Meldung zählt nicht', await mira([ARCHIV[3]!], { titel: [...SERIE.slice(0, 2), { ...SERIE[2]!, start: '2026-12-01' }] }), 'offen: Teil einer Staffel, die wir nicht führen: Staffel anlegen')

/* Ein Werk ohne Synchro heißt genau so. */
const BAER: Titel[] = [{ name: 'Rilakkuma und Kaoru', folgen: 13 }, { name: 'Rilakkuma im Park', folgen: 8 }]
const baer = (dazu: Partial<Fall> = {}) => wahl({ plattform: 'adn', name: 'Rilakkuma', titel: BAER, zeilen: folgen(1, 31, { b: 'kein_dub' }), katalog: [900], ...dazu })
gleich('Rilakkuma: 31 Folgen sind mehr als 13 + 8', await baer(), 'katalog 900')
gleich('Rilakkuma: 22 Folgen auch', await baer({ zeilen: folgen(1, 22) }), 'katalog 900')
gleich('Rilakkuma: 21 Folgen könnten beide sein', await baer({ zeilen: folgen(1, 21) }), null)
gleich('Kein Werk heißt so', await baer({ katalog: [] }), null)
gleich('Zwei Werke heißen so', await baer({ katalog: [900, 901] }), null)
gleich('Ein eigener Titel heißt genau so', await baer({ titel: [...BAER, { name: 'RILAKKUMA', folgen: 3 }] }), null)
gleich('Ein ähnlicher Titel ohne Folgenzahl', await baer({ titel: [...BAER, { name: 'Rilakkuma neu' }] }), null)
gleich('Derselbe Fall bei Disney+', await baer({ plattform: 'disneyplus' }), 'katalog 900')

if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log('Titel unter mehreren: alle Fälle grün')
