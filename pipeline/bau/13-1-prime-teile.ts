import type { StreamLink, Title } from '../../shared/types.ts'
import { anbieterWegMitJa, geerbteWege } from '../../shared/kanal-anbieter.ts'
import type { IstTot } from '../lib/adresse-tot.ts'
import { amazonTitelAdresse, kanalAusNotiz, zugangAusNotiz } from '../lib/amazon-adresse.ts'
import { gtiAusNotiz } from '../lib/amazon-gti.ts'
import { staffelBereiche } from '../lib/cartoon-wege.ts'
import { adressKern, ladeHandbelege, neinHandbelege, roheHandbelege, wegVerneint, type DubCheck } from '../lib/dub-confirmed.ts'
import { gruppiereJeKennung } from '../lib/je-kennung.ts'
import { istKanalTitel } from '../lib/kanal-titel.ts'
import { primeGti, type GtiBelegt } from '../lib/prime-gleiche-gti.ts'
import { adresseVerneint, leseZugeordnet } from '../lib/prime-meldung-riegel.ts'
import { messungJeSeite, type SammelBeleg, type SeitenMessung } from '../lib/prime-sammelseite.ts'
import { gezeigteSeiten, seiteDesBelegs } from '../lib/prime-seite-andere-staffel.ts'
import { teileDesTitels, type Grund, type Teil } from '../lib/prime-teile.ts'
import { folgenLeser, type FolgenEintrag, type GemesseneSeite, type SeitenEintrag } from '../lib/prime-teile-folgen.ts'
import { log, readJson } from '../lib/util.ts'
import { setzePrimeZugaenge } from './13-1-prime-kanal-abos.ts'

type Bereiche = NonNullable<StreamLink['dubRanges']>
type PrimeBeleg = Omit<SammelBeleg, 'dubRanges'> & { platform?: string; dubRanges?: Bereiche; zweiteQuelle?: string }

export interface TeileQuellen {
  /** Die Zeilen aus `data/dub-confirmed.yaml`, unverschmolzen. */
  belege: readonly PrimeBeleg[]
  /** Dieselben Belege, wie sie der Lader herausgibt (für das Nein am Titel und die Kanäle der Seite). */
  checks: DubCheck[]
  folgen: Readonly<Record<string, FolgenEintrag>>
  zugeordnet: Readonly<Record<string, SeitenEintrag>>
  gtiBelegt: GtiBelegt
  istTot: IstTot
  /** Cartoons, deren Staffeln nicht belegt sind (Prüfliste): Ihre Wege nennen nur Folgen. */
  staffelnOffen?: ReadonlySet<number>
}

/** Warum eine Seite keinen Weg bekommt: kein belegter Folgenbereich, oder einer der Gründe des Baus. */
type OhneGrund = Grund | 'Deutsch nicht belegt' | 'tot oder verneint' | 'weniger als zwei Teile mit deutschem Weg'

/** Was eine Runde getan hat; jede Seite eines Titels mit mehreren Seiten landet in genau einem Zähler. */
export interface TeileBilanz {
  /** „Titel Seite 13–24“ je neuem Weg. */
  neu: string[]
  /** Gezeigte Wege, die jetzt ihre Folgen nennen. */
  beschriftet: string[]
  /** Gezeigte Wege mit eigener Angabe aus einem Beleg oder ohne Urteil: Sie bleiben, wie sie sind. */
  unveraendert: string[]
  /** „Titel Seite“ je Grund, warum eine Seite draußen bleibt. */
  ohne: Map<OhneGrund, string[]>
}

interface Seite extends GemesseneSeite {
  /** Die gti, sonst die Seite selbst: Zwei Seiten derselben Ausgabe sind ein Teil. */
  ausgabe: string
  note: string
  /** Ein Beleg dieser Seite sagt Deutsch; bei einem Kanal-Titel nur mit zweiter Quelle, sonst ist es Amazons Angabe zum ganzen Kanal. */
  deutsch: boolean
}

const merke = (z: TeileBilanz, grund: OhneGrund, zeile: string): unknown => z.ohne.set(grund, [...(z.ohne.get(grund) ?? []), zeile])
const primeWege = (t: Title): StreamLink[] => t.streams.filter((s) => s.platform === 'primevideo' && !s.entferntAm)
const bereicheVon = (teil: Teil): Bereiche => teil.spannen.map(({ von, bis }) => ({ from: von, to: bis, dub: true }))
const alsText = (teil: Teil): string => teil.spannen.map(({ von, bis }) => (von === bis ? `${von}` : `${von}–${bis}`)).join(', ')

/** Ein Cartoon führt alle Staffeln in einem Titel: Ist der Teil genau eine davon, nennt sein Weg sie zusätzlich als `teilBereich` (`cartoon-wege.ts`), und das Panel sagt „Staffel 2“. */
function nenneStaffeln(t: Title, wege: readonly StreamLink[]): void {
  const staffeln = staffelBereiche(t.staffeln ?? [])
  for (const s of wege) {
    const [r, ...weitere] = s.dubRanges ?? []
    const staffel = weitere.length ? undefined : staffeln.find((b) => b.von === r?.from && b.bis === r.to)
    if (staffel) s.teilBereich = { von: staffel.von, bis: staffel.bis }
  }
}

/** Die Folgen, die ein Handbeleg der Seite zuschreibt; nur, wenn es genau so viele sind, wie sie hat (ein Nein darunter macht die Seite schon „gemischt“). Nicht für Cartoons: Dort zählen Meldungen je Seite ab 1 (Blaze, B0CD3129X6). */
function handFolgenAus(belege: readonly PrimeBeleg[], folgen: number): number[] | undefined {
  const bereiche = belege.findLast((b) => b.dubRanges?.length)?.dubRanges
  const nummern = (bereiche ?? []).flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i))
  return nummern.length === folgen ? nummern : undefined
}

/** Die Seiten mit deutschem Ton in jeder Folge, die nur einen Teil der Folgen führen; je Ausgabe eine, gezeigte zuerst. `ohneTon` sammelt die übrigen Teile. */
function teilSeiten(t: Title, belege: readonly PrimeBeleg[], messungen: ReadonlyMap<string, SeitenMessung>, gtiBelegt: GtiBelegt, ohneTon: string[]): Seite[] {
  const gezeigt = new Set(gezeigteSeiten(t))
  const seiten = [...gruppiereJeKennung(belege, seiteDesBelegs)].flatMap(([seite, liste]): Seite[] => {
    const m = messungen.get(seite)
    if (!m || m.folgen >= t.episodes!) return []
    const nachTag = liste.toSorted((a, b) => String(a.checkedAt ?? '').localeCompare(String(b.checkedAt ?? '')))
    const handFolgen = t.westlich ? undefined : handFolgenAus(nachTag, m.folgen)
    /* Ein Handbeleg in eigenen Worten nennt keine Tonspuren und gälte sonst als „ohne“ (Captain Tsubasa). */
    if (m.ton === 'gemischt' || (m.ton === 'ohne' && !handFolgen)) {
      ohneTon.push(seite)
      return []
    }
    const note = nachTag.at(-1)!.note ?? ''
    const ausgabe = gtiAusNotiz(note) ?? primeGti({ url: amazonTitelAdresse(seite) }, gtiBelegt) ?? seite
    return [{ seite, folgen: m.folgen, tage: new Set(liste.map((b) => String(b.checkedAt ?? ''))), handFolgen, ausgabe, note, deutsch: liste.some((b) => b.dub === true && (!istKanalTitel(b) || Boolean(b.zweiteQuelle))) }] // dub-lesart: handbeleg – gemessenes Ja des Belegs, nicht abgeleitet
  })
  seiten.sort((a, b) => Number(gezeigt.has(b.seite)) - Number(gezeigt.has(a.seite)))
  const ausgaben = new Set<string>()
  return seiten.filter((s) => !ausgaben.has(s.ausgabe) && ausgaben.add(s.ausgabe))
}

/**
 * Der Weg zu einer Seite, die noch keinen hat, mit Kanal und Zugang aus ihrem Beleg; `undefined`, wenn dort kein Deutsch belegt ist.
 * `eigene`: nur die Belege dieses Titels, denn `setzePrimeZugaenge` liest die ganze Liste (109 Wege: 5 s mit allen Belegen, 0,1 s mit den eigenen).
 */
function neuerWeg(t: Title, teil: Teil, seite: Seite, eigene: readonly DubCheck[]): StreamLink | undefined {
  const kanal = kanalAusNotiz(seite.note)
  const weg: StreamLink = { platform: 'primevideo', url: amazonTitelAdresse(seite.seite), zugang: zugangAusNotiz(seite.note) ?? 'abo', ...(kanal ? { kanal } : {}) }
  setzePrimeZugaenge([{ ...t, streams: [weg] }], eigene)
  const quelle = seite.deutsch ? undefined : anbieterWegMitJa(weg, t.streams)
  if (!seite.deutsch && !quelle) return undefined
  weg.dub = true
  weg.dubRanges = bereicheVon(teil)
  if (quelle) {
    weg.dubAbgeleitet = 'kanal-erbt'
    geerbteWege.add(weg)
  }
  return weg
}

/** Die Quellen, die Prime-Belege je Titel und die Nein-Belege, einmal je Runde gebaut. */
type Quellen = TeileQuellen & { checksJe: ReadonlyMap<string, DubCheck[]>; nein: ReadonlySet<string> }

interface Ergebnis {
  teil: Teil
  seite: Seite
  da: StreamLink[]
  neu?: StreamLink
}

/** Zugang und Kanäle fehlen an den Wegen der Cartoons; neben einem neuen Teil stünde derselbe Kauf sonst einmal unter „Kaufen“ und einmal unter „Abo“. */
function ergaenzeZugang(t: Title, wege: StreamLink[], note: string, eigene: readonly DubCheck[]): void {
  const zugang = zugangAusNotiz(note)
  for (const s of wege) if (zugang && !s.zugang) s.zugang = zugang
  setzePrimeZugaenge([{ ...t, streams: wege }], eigene)
}

/** Je Teil die vorhandenen Wege, sonst der neue; ohne beides steht der Grund in der Bilanz. */
function wegeDerTeile(t: Title, teile: readonly Teil[], seiten: readonly Seite[], q: Quellen, z: TeileBilanz): Ergebnis[] {
  return teile.flatMap((teil) => {
    const seite = seiten.find((s) => s.seite === teil.seite)!
    const url = amazonTitelAdresse(teil.seite)
    const da = primeWege(t).filter((s) => [s.url, s.seite].some((u) => u && adressKern(u) === adressKern(url)) || primeGti(s, q.gtiBelegt) === seite.ausgabe)
    if (da.length) return [{ teil, seite, da }]
    const tot = q.istTot(url) || wegVerneint(q.nein, t.id, 'primevideo', url) || adresseVerneint(q.checks, t.id, 'primevideo', url)
    const neu = tot ? undefined : neuerWeg(t, teil, seite, q.checksJe.get(String(t.id)) ?? [])
    if (neu) return [{ teil, seite, da, neu }]
    merke(z, tot ? 'tot oder verneint' : 'Deutsch nicht belegt', `${t.id} ${teil.seite}`)
    return []
  })
}

/** Nennt ein Weg Folgen, die auf der Seite eines anderen Teils liegen (Hyouka: 1–22 an der ersten von zwei Seiten)? */
const greiftUeber = (s: StreamLink, andere: readonly Ergebnis[]): boolean =>
  (s.dubRanges ?? []).some((r) => andere.some(({ teil }) => teil.spannen.some(({ von, bis }) => r.from <= bis && von <= r.to)))

/** Ein vorhandener Weg nennt seine Folgen, für die übrigen Teile entsteht einer. Ein eigener Bereich bleibt, außer er greift auf einen anderen Teil über; ein vom Anbieter geerbter gilt der ganzen Serie. */
function trageEin(t: Title, wege: readonly Ergebnis[], eigene: readonly DubCheck[], z: TeileBilanz): void {
  for (const ergebnis of wege) {
    const { teil, seite, da, neu } = ergebnis
    ergaenzeZugang(t, da, seite.note, eigene)
    const andere = wege.filter((w) => w !== ergebnis)
    const zeile = `${t.id} ${teil.seite} ${alsText(teil)}`
    if (neu) {
      t.streams.push(neu)
      z.neu.push(zeile)
    }
    for (const s of da) {
      const eigeneAngabe = s.dubRanges?.length && s.dubAbgeleitet !== 'kanal-erbt' && !greiftUeber(s, andere)
      if (s.dub !== true || eigeneAngabe) z.unveraendert.push(zeile)
      else {
        s.dubRanges = bereicheVon(teil)
        z.beschriftet.push(zeile)
      }
    }
  }
}

/** Die Teile stehen in der Reihenfolge ihrer Folgen auf den Plätzen, die sie zusammen haben: Wer den ersten Weg des Anbieters nimmt, landet am Anfang der Serie. */
function ordneTeile(t: Title, wege: readonly Ergebnis[]): void {
  const teile = wege.flatMap(({ da, neu }) => (neu ? [neu] : da))
  const plaetze = teile.map((s) => t.streams.indexOf(s)).sort((a, b) => a - b)
  plaetze.forEach((platz, i) => (t.streams[platz] = teile[i]!))
}

/**
 * **Jeder Teil, den Amazon einzeln verkauft, ist ein eigener Weg mit seinen Folgen** (02.01.2027, Nana: 12 von 47 Folgen gezeigt).
 *
 * Nur Titel mit mindestens zwei Teilen, deren Folgen belegt sind (`prime-teile.ts`) und die einen deutschen Weg haben oder bekommen; die Folgen stehen als
 * `dubRanges` am Weg, in unserer Zählung, wie bei einem Handbeleg (Captain Tsubasa). Läuft nach den Terminen und dem Ton der Kanal-Wege: Ein Termin
 * ohne Adresse bekommt sie vom einzigen Prime-Weg (`adresseDesWegs`), und ein Kanal-Teil ist so deutsch wie sein Anbieter. Für die Cartoons läuft
 * derselbe Schritt beim Schreiben ihrer Datei (`nebendateien.ts`), nach der Verteilung auf Staffeln.
 */
export function setzePrimeTeile(titles: Iterable<Title>, quellen: TeileQuellen): TeileBilanz {
  const messungen = messungJeSeite(quellen.belege)
  const titelVon = (b: { platform?: string; anilistId?: number }): string | undefined => (b.platform === 'primevideo' ? String(b.anilistId) : undefined)
  const jeTitel = gruppiereJeKennung(quellen.belege, titelVon)
  const arbeit = [...titles].flatMap((t) => {
    const belege = t.episodes ? jeTitel.get(String(t.id)) : undefined
    const ohneTon: string[] = []
    const seiten = belege ? teilSeiten(t, belege, messungen, quellen.gtiBelegt, ohneTon) : []
    return seiten.length > 1 ? [{ t, seiten, ohneTon }] : []
  })
  const lies = folgenLeser(quellen.folgen, quellen.zugeordnet, [...messungen].map(([seite, m]) => ({ seite, folgen: m.folgen })))
  const q = { ...quellen, checksJe: gruppiereJeKennung(quellen.checks, titelVon), nein: neinHandbelege(quellen.checks) }
  const z: TeileBilanz = { neu: [], beschriftet: [], unveraendert: [], ohne: new Map() }
  for (const { t, seiten, ohneTon } of arbeit) {
    for (const s of ohneTon) merke(z, 'Deutsch nicht belegt', `${t.id} ${s}`)
    const { teile, ohne } = teileDesTitels(t.id, t.episodes!, seiten, lies)
    for (const o of ohne) merke(z, o.grund, `${t.id} ${o.seite}`)
    const wege = wegeDerTeile(t, teile, seiten, q, z)
    if (wege.filter((w) => w.neu || w.da.some((s) => s.dub === true)).length >= 2) { // dub-lesart: irgendwie – jeder Weg mit Ja zählt (Menge/Weiche), auch ein abgeleiteter
      trageEin(t, wege, q.checksJe.get(String(t.id)) ?? [], z)
      ordneTeile(t, wege)
      if (t.westlich && !quellen.staffelnOffen?.has(t.id)) nenneStaffeln(t, wege.flatMap(({ da, neu }) => neu ?? da))
    } else for (const w of wege) merke(z, 'weniger als zwei Teile mit deutschem Weg', `${t.id} ${w.teil.seite}`)
  }
  return z
}

/** Der Bau-Schritt mit den Dateien des Repos. */
export function setzePrimeTeileImBau(titles: readonly Title[], istTot: IstTot, staffelnOffen?: ReadonlySet<number>): void {
  const z = setzePrimeTeile(titles, {
    belege: roheHandbelege(),
    checks: ladeHandbelege(),
    folgen: readJson<Record<string, FolgenEintrag>>('data/folgen-zuordnung.json', {}),
    zugeordnet: leseZugeordnet<SeitenEintrag>(),
    gtiBelegt: readJson<GtiBelegt>('data/amazon-gti-belegt.json', {}),
    istTot,
    staffelnOffen,
  })
  log(`Prime-Teile: ${z.neu.length} neue Wege (${z.neu.join('; ') || 'keiner'})`)
  log(`Prime-Teile: ${z.beschriftet.length} gezeigte Wege nennen jetzt ihre Folgen (${z.beschriftet.join('; ') || 'keiner'}), ${z.unveraendert.length} bleiben, wie sie sind`)
  for (const [grund, seiten] of z.ohne) log(`Prime-Teile ohne Weg, ${grund}: ${seiten.length} Seiten (${seiten.join('; ')})`)
}
