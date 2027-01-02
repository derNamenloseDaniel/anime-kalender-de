/**
 * **Der Name passt auf mehrere Titel oder nur ungefähr: Welcher ist es?** (02.01.2027, Aufrufer: `fetch-pruefungen.ts`)
 *
 * Der Name schlägt nur vor. Zugeordnet wird, wenn ein zweites Merkmal der Meldung genau einen Ausgang zulässt:
 * - Netflix nennt seine Staffeln, und ab der ersten haben zwei oder mehr genau die Folgenzahl unserer (Oshi no Ko: 11 und 13).
 * - ADN nennt die Staffel, `data/adn-staffelzuordnung.yaml` kennt ihren Titel, und die Folgenzahl stimmt (Demon Slave: 12 und 12).
 * - Der Name steht wörtlich an einem einzigen Titel, und nur ab ihm ergibt die Reihe die Folgenzahl der Seite
 *   (Captain Tsubasa (2018): 91 = 52 + 39).
 * - Die Serie liegt in nummerierten, ganz geladenen Teilen auf eigenen Seiten (`staffel-nach-teilen.ts`, Miraculous).
 * - Genau so heißt ein Werk ohne deutsche Fassung, und die ähnlich benannten Titel haben auch zusammen weniger Folgen (Rilakkuma).
 * Alles andere bleibt offen, auch jede Gruppe mit einem „nicht verfügbar“ (Fairy Tail: 24 von 175 Folgen belegen nichts).
 */
import { ausstrahlungsZeit } from '../../shared/titles.ts'
import { amazonTitelAdresse } from './amazon-adresse.ts'
import { groesseDerStaffel, type ReiheMeldung } from './anbieterstaffeln-reihe.ts'
import { bildeBereiche, type Folgenbereich } from './folgenbereiche.ts'
import type { AdnTitelBereiche } from './meldungen-bereiche.ts'
import { staffelnDerAdresse, type ListenTitel, type Pruefung } from './pruefungen-hilfen.ts'
import { lageDesTeils, type TeilTitel } from './staffel-nach-teilen.ts'
import { hauptStaffeln, staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'
import { leseAnbieterStaffeln } from './staffelsumme-gruppe.ts'
import { gemischteTeilladung, zeilenBeiTeilladung } from './teilladung.ts'
import { log } from './util.ts'
import { schluesselAdresse, titelSchluessel } from './zuordnung.ts'

export type TitelWahl =
  /** `jeTitel`: Die Folgen sind schon in die Zählung der Titel umgerechnet. */
  | { art: 'titel'; ids: number[]; jeTitel?: Map<number, AdnTitelBereiche> }
  /** Der Name meint ein Werk, das wir nur ohne Synchro kennen. */
  | { art: 'katalog'; ids: number[] }
  /** Der Titel ist weiter offen, aber woran es liegt, steht fest. */
  | { art: 'offen'; zuTun: string }

type Archivzeile = ReiheMeldung & { url: string; titel?: string | null; serientitel?: string | null; seiten_kennung?: string | null }

export interface WahlLage {
  gruppe: readonly Pruefung[]
  name: string
  /** Titel, deren Name so beginnt oder so lautet (`ratePerName`). */
  vorschlag: readonly number[]
  /** Titel je Name (`titelSchluessel`), in jeder Sprache. */
  nachTitel: ReadonlyMap<string, number[]>
  nachUrl: ReadonlyMap<string, number[]>
  liste: readonly ListenTitel[]
  reiheVon: ReadonlyMap<number, Reiheneintrag[]>
  adnStaffeln: () => Record<number, string>
  /** Werke ohne Synchro mit genau diesem Namen (`katalogTreffer`). */
  katalog: () => number[]
  /** Alle Prime-Meldungen, auch abgehakte; `null` bei einer Störung. */
  archiv: (passt: (m: Archivzeile) => boolean) => Promise<Archivzeile[] | null>
}

const nummern = (werte: readonly (number | null)[]): number[] => [...new Set(werte.filter((n): n is number => typeof n === 'number'))]
const summe = (zahlen: readonly number[]): number => zahlen.reduce((a, b) => a + b, 0)
const folgenVon = (liste: readonly ListenTitel[], id: number): number | undefined => liste.find((t) => t.id === id)?.episodes

function nachStaffelliste({ gruppe, name, vorschlag, nachTitel, liste }: WahlLage): TitelWahl | null {
  const anbieter = leseAnbieterStaffeln([...gruppe])
  const gleichnamig = new Set(nachTitel.get(titelSchluessel(name)) ?? [])
  const reihen = new Set(vorschlag.map((id) => liste.find((t) => t.id === id)?.franchiseId ?? id))
  if (!anbieter || anbieter.length < 2 || reihen.size !== 1) return null
  const unsere = staffelnDerAdresse([...liste], [...vorschlag])
  const passt = anbieter.every((a, i) => a.seq === i + 1 && a.folgen === unsere[i]?.folgen && gleichnamig.has(unsere[i]!.id))
  return passt ? { art: 'titel', ids: unsere.slice(0, anbieter.length).map((t) => t.id) } : null
}

function nachAdnStaffel({ gruppe, vorschlag, liste, adnStaffeln }: WahlLage): TitelWahl | null {
  if (gruppe.some((m) => m.staffel == null || m.folge_nr == null)) return null
  const zuordnung = adnStaffeln()
  const ids: number[] = []
  for (const nr of nummern(gruppe.map((m) => m.staffel))) {
    const titel = vorschlag.filter((id) => zuordnung[id] === String(nr))
    const gezaehlt = nummern(gruppe.filter((m) => m.staffel === nr).map((m) => m.folge_nr)).length
    if (!titel.length || summe(titel.map((id) => folgenVon(liste, id) ?? NaN)) !== gezaehlt) return null
    ids.push(...titel)
  }
  return { art: 'titel', ids }
}

/** Folgenzahl der Seite: bei halb geladener Liste die genannte Gesamtzahl, sonst die höchste Angabe. */
function seitenFolgen(gruppe: readonly Pruefung[]): number {
  return Math.max(0, ...gruppe.map((m) => zeilenBeiTeilladung(m.notiz) ?? Math.max(m.folgen ?? 0, m.folge_nr ?? 0)))
}

/** Die Befunde in der Zählung der Seite. Eine Aussage zur ganzen, halb geladenen Seite sagt nicht, welche Folgen sie meint: `null`. */
function seitenBereiche(gruppe: readonly Pruefung[], folgen: number): { bereiche: Folgenbereich[]; widersprueche: number[] } | null {
  const jeFolge = gruppe.filter((m) => m.folge_nr != null)
  if (jeFolge.length) return bildeBereiche(jeFolge.map((m) => ({ folge: m.folge_nr!, dub: m.befund === 'dub' })))
  const [befund, ...andere] = new Set(gruppe.map((m) => m.befund))
  if (andere.length || gruppe.some((m) => zeilenBeiTeilladung(m.notiz) !== null)) return null
  return { bereiche: [{ von: 1, bis: folgen, dub: befund === 'dub', belegt: [] }], widersprueche: [] }
}

/** Der Ausschnitt `versatz + 1` bis `versatz + laenge` in der Zählung des Titels. */
function ausschnitt(bereiche: readonly Folgenbereich[], versatz: number, laenge: number): Folgenbereich[] {
  const im = (n: number): boolean => n > versatz && n <= versatz + laenge
  return bereiche
    .map((b) => ({ ...b, von: Math.max(b.von, versatz + 1) - versatz, bis: Math.min(b.bis, versatz + laenge) - versatz, belegt: b.belegt.filter(im).map((n) => n - versatz) }))
    .filter((b) => b.von <= b.bis)
}

/**
 * Die Seite eines Laufs von Titeln, je Titel umgerechnet. Eine halb geladene Liste belegt kein Nein (`teilladung.ts`); auf einer
 * Kanal-Seite bleibt es stehen, weil dort kein Nein als Urteil geschrieben wird (`pruefungen-eintrag.ts`) und die Seite beiden gehört.
 */
function jeTitelDerSeite(gruppe: readonly Pruefung[], lauf: readonly { id: number; folgen: number }[]): Map<number, AdnTitelBereiche> | null {
  const gelesen = seitenBereiche(gruppe, summe(lauf.map((t) => t.folgen)))
  if (!gelesen) return null
  const nurJa = !gruppe.some((m) => /Kanal-Titel/.test(m.notiz ?? '')) && gemischteTeilladung(gruppe.map((m) => m.notiz), gelesen.bereiche)
  const bereiche = nurJa ? gelesen.bereiche.filter((b) => b.dub) : gelesen.bereiche
  const aus = new Map<number, AdnTitelBereiche>()
  let versatz = 0
  for (const { id, folgen } of lauf) {
    aus.set(id, { bereiche: ausschnitt(bereiche, versatz, folgen), widersprueche: gelesen.widersprueche.filter((n) => n > versatz && n <= versatz + folgen).map((n) => n - versatz) })
    versatz += folgen
  }
  return aus
}

function nachFolgensumme({ gruppe, name, nachTitel, liste, reiheVon }: WahlLage): TitelWahl | null {
  const [id, ...weitere] = new Set(nachTitel.get(titelSchluessel(name)) ?? [])
  const reihe = id === undefined ? undefined : reiheVon.get(id)
  const folgen = seitenFolgen(gruppe)
  if (id === undefined || weitere.length || !reihe || folgen < 2) return null
  const genannt = nummern(gruppe.map((m) => m.staffel))
  if (genannt.some((n) => n !== 1 && n !== staffelNummern(reihe).get(id))) return null
  const kette = hauptStaffeln(reihe).map((m) => ({ id: m.id, folgen: folgenVon(liste, m.id) ?? m.episodes }))
  /* Ein Glied ohne Folgenzahl könnte jede Summe ergeben. */
  if (kette.some((t) => !t.folgen)) return null
  const glieder = kette as { id: number; folgen: number }[]
  const laeufe = glieder.flatMap((_, von) => glieder.slice(von).map((_, n) => glieder.slice(von, von + n + 1))).filter((l) => summe(l.map((t) => t.folgen)) === folgen)
  const lauf = laeufe.length === 1 ? laeufe[0]! : undefined
  /* Ein einzelner Titel bleibt offen: Anbieter nennen spätere Staffeln oft wie die erste, und 12 oder 13 Folgen haben viele. */
  if (!lauf || lauf.length < 2 || lauf[0]!.id !== id || !lauf.every((t) => liste.some((x) => x.id === t.id))) return null
  const jeTitel = jeTitelDerSeite(gruppe, lauf)
  return jeTitel && { art: 'titel', ids: lauf.map((t) => t.id), jeTitel }
}

/** Die Reihe bis zum Tag der Meldung: jede Staffel, dazu Specials und Filme, soweit ihr Name zu dem der Seite passt. */
function teilKette({ gruppe, vorschlag, liste }: WahlLage, reihe: Reiheneintrag[]): TeilTitel[] {
  const haupt = new Set(hauptStaffeln(reihe).map((m) => m.id))
  const tag = gruppe.map((m) => m.gemeldet_am.slice(0, 10)).sort().at(-1)!
  return reihe
    .filter((m) => (haupt.has(m.id) || vorschlag.includes(m.id)) && ausstrahlungsZeit(m) <= tag)
    .sort((a, b) => ausstrahlungsZeit(a).localeCompare(ausstrahlungsZeit(b)) || a.id - b.id)
    .map((m) => ({ id: m.id, folgen: folgenVon(liste, m.id) ?? m.episodes ?? undefined, darfFehlen: !haupt.has(m.id) }))
}

async function nachTeilen(lage: WahlLage): Promise<TitelWahl | null> {
  const { gruppe, name, vorschlag, nachTitel, nachUrl, liste, reiheVon, archiv } = lage
  const [nr, ...weitere] = nummern(gruppe.map((m) => m.staffel))
  const schluessel = titelSchluessel(name)
  /* Heißt ein Titel wörtlich so, kann die Seite ihn meinen statt der Reihe (Fairy Tail: zwei Serien dieses Namens). */
  if (nr === undefined || weitere.length || nachTitel.has(schluessel) || gruppe.some((m) => zeilenBeiTeilladung(m.notiz) !== null)) return null
  const serien = new Set(liste.filter((t) => vorschlag.includes(t.id) && (t.format === 'TV' || t.format === 'ONA')).map((t) => t.id))
  const titelDerSeite = (m: { seiten_kennung?: string | null }): number[] => (m.seiten_kennung ? (nachUrl.get(schluesselAdresse(amazonTitelAdresse(m.seiten_kennung))) ?? []) : []).filter((id) => serien.has(id))
  const teile = await archiv((m) => m.befund !== 'weg' && m.staffel != null && (titelSchluessel(m.serientitel ?? m.titel ?? '') === schluessel || titelDerSeite(m).length > 0))
  /* Teil 1 muss schon an der ersten Staffel stehen: Der gemeinsame Name allein nennt keine Reihe. */
  const anker = nummern((teile ?? []).filter((m) => m.staffel === 1).flatMap(titelDerSeite))
  const reihe = anker.length === 1 ? reiheVon.get(anker[0]!) : undefined
  if (!teile || !reihe || hauptStaffeln(reihe)[0]?.id !== anker[0]) return null
  const groessen = new Map<number, number>()
  for (const teil of nummern(teile.map((m) => m.staffel))) {
    const zeilen = teile.filter((m) => m.staffel === teil)
    const groesse = groesseDerStaffel(zeilen)
    /* Zwei Seiten mit derselben Nummer: Eine davon zählt anders (Shakugan no Shana, zwei Staffeln zu 24 Folgen). */
    if (groesse && new Set(zeilen.map((m) => m.seiten_kennung)).size === 1) groessen.set(teil, groesse)
  }
  const urteil = lageDesTeils(groessen, teilKette(lage, reihe), nr)
  if (urteil === 'dahinter') return { art: 'offen', zuTun: 'Teil einer Staffel, die wir nicht führen: Staffel anlegen' }
  const gelesen = urteil && groessen.get(nr) === seitenFolgen(gruppe) && vorschlag.includes(urteil.id) ? seitenBereiche(gruppe, urteil.laenge) : null
  if (!urteil || !gelesen || !liste.some((t) => t.id === urteil.id)) return null
  const bereiche = gelesen.bereiche.map((b) => ({ ...b, von: b.von + urteil.versatz, bis: b.bis + urteil.versatz, belegt: b.belegt.map((n) => n + urteil.versatz) }))
  return { art: 'titel', ids: [urteil.id], jeTitel: new Map([[urteil.id, { bereiche, widersprueche: gelesen.widersprueche.map((n) => n + urteil.versatz) }]]) }
}

/** Ein Werk ohne Synchro trägt genau diesen Namen, unsere Titel heißen nur ähnlich und haben auch zusammen weniger Folgen. */
function nachKatalog({ gruppe, name, vorschlag, nachTitel, liste, katalog }: WahlLage): TitelWahl | null {
  if (nachTitel.has(titelSchluessel(name))) return null
  if (!(seitenFolgen(gruppe) > summe(vorschlag.map((id) => folgenVon(liste, id) ?? Infinity)))) return null
  const ids = katalog()
  return ids.length === 1 ? { art: 'katalog', ids } : null
}

/** Der Titel einer Meldung mit mehreren oder nur ähnlichen Namenstreffern; `null`: bleibt offen wie bisher. */
export async function waehleTitel(lage: WahlLage): Promise<TitelWahl | null> {
  const { gruppe, vorschlag, name } = lage
  if (!vorschlag.length || gruppe.some((m) => m.befund === 'weg')) return null
  const p = gruppe.at(-1)!
  const nachAnbieter =
    p.plattform === 'netflix' ? nachStaffelliste(lage) : p.plattform === 'adn' ? nachAdnStaffel(lage) : p.plattform === 'primevideo' && p.seiten_kennung ? (nachFolgensumme(lage) ?? (await nachTeilen(lage))) : null
  const wahl = nachAnbieter ?? nachKatalog(lage)
  if (wahl) log(`„${name}“ (${p.url}${p.staffel ? `, Staffel ${p.staffel}` : ''}): ${wahl.art === 'offen' ? wahl.zuTun : `${wahl.art} ${wahl.ids.join(', ')}`}`)
  return wahl
}
