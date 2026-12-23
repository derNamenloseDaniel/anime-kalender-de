import { readJson, log } from '../lib/util.ts'
import { type OffenerBefund, gleicherBlock } from '../lib/cr-nein-ueberholt.ts'
import { zerlege } from '../lib/cr-staffel-nummer.ts'
import { blockJeFolge, fremdeFolge, fremderTitel, namensverzeichnis, type Namensverzeichnis, type SerieMitFolgen } from '../lib/cr-fremde-serie.ts'
import { blockNamenJeFolge, folgeAusAndererStaffel } from '../lib/cr-folge-staffel.ts'
import { vorDemStart } from '../lib/crunchyroll-vollstaendig.ts'
import { type Title } from '../../shared/types.ts'
import { crunchyrollKern } from '../../shared/adresse-kern.ts'

/**
 * **Der Befund des Sammlers kommt auch an Wegen an, die erst nach der Bauphase 09-4-3-3 entstehen** (N-414, Folge aus N-411).
 *
 * `beurteileOffeneCrVerweise` (09-4-3-3) wendet `data/crunchyroll-offene.json` an — aber nur auf Wege, die zu diesem Zeitpunkt schon am Titel
 * stehen. JustWatch-Wege (11-2) und Wege aus Terminen entstehen danach und blieben ohne `dub`, obwohl der Sammler sie mit
 * `dub: true` belegt hatte (K-On!! und K-On! The Movie, 14.12.2026: sie standen im Mängel-Register als „Sprachurteil offen").
 * Der Befund IST der Beleg; er muss nur ankommen. Läuft in Schritt 13 neben `schliesseSpaeteLuecken`.
 *
 * Nur ein Ja: Ein Nein entfernt Wege und gehört zur frühen Runde samt ihrer Gegenprobe (`neinUeberholt`); hier wird es gezählt.
 * Ein `tot` und ein Befund ohne Urteil tragen kein `dub` und setzen nichts, ebenso ein Befund vor dem Startdatum der Ankündigung (`vorDemStart`).
 *
 * **Geteilte Adresse** (mehrere Titel an einer Seite, `crunchyrollKern`, etwa zwei Staffeln unter einer Folgenadresse): Der Befund gilt für die Adresse,
 * nicht für jeden Titel daran. Er kommt nur an, wenn sein Staffelname genau einem der Titel an der Adresse entspricht
 * (`gleicherBlock`); nennt er eine Folge oder passt auf keinen oder mehrere, bleibt der Weg ohne Urteil und wird gemeldet.
 *
 * **Andere Schreibweise** (kein Befund unter der genauen Adresse, aber unter `/de/`, `www.` oder http derselben Seite): Er zählt nur, wenn die
 * Seite keinem anderen Titel gehört, sein Name ein Werk nennt, das zu diesem Titel passt, und weder der Name noch der Block der Folge einem
 * anderen Titel gehört (`cr-fremde-serie.ts`). Folgennamen und bloße Staffelnummern belegen nichts: `watch/GEVUZE9V9` ist Folge 1 der ersten
 * Takagi-Staffel und hängt an Staffel 2.
 */
export interface SpaeteBefunde {
  uebernommen: number
  /** Wege an geteilter Adresse, deren Befund keinem Titel eindeutig gehört. */
  mehrdeutig: { titleId: number; url: string }[]
  /** Wege, deren Ja nur unter anderer Schreibweise steht und diesem Titel nicht nachweislich gehört. */
  ungeprueft: { titleId: number; url: string }[]
  /** Wege mit einem Nein-Befund: nicht angewandt, nur gezählt. */
  neinOffen: number
}

const namenVon = (t: Title) => [t.titleDe, t.titleEn, t.titleRomaji].filter((n): n is string => Boolean(n))

/** `ja`: der Befund gehört diesem Titel; `anderer`: genau ein anderer Titel an der Adresse trägt die Staffel; `mehrdeutig`: keiner oder mehrere. */
function zuordnung(b: OffenerBefund, t: Title, teilende: Title[]): 'ja' | 'anderer' | 'mehrdeutig' {
  if (teilende.length < 2) return 'ja'
  const passt = (x: Title) => Boolean(b.titel) && namenVon(x).some((n) => gleicherBlock(b.titel!, n))
  const besitzer = teilende.filter(passt)
  if (besitzer.length !== 1) return 'mehrdeutig'
  return besitzer[0] === t ? 'ja' : 'anderer'
}

/** Je Seite (`crunchyrollKern`) der jüngste Befund mit Urteil; am selben Tag gilt das Nein. */
export function befundJeSeite<B extends { dub?: boolean; geprueftAm?: string }>(offene: Readonly<Record<string, B>>): Map<string, B> {
  const aus = new Map<string, B>()
  for (const [url, b] of Object.entries(offene)) {
    const kern = crunchyrollKern(url)
    if (typeof b.dub !== 'boolean') continue
    const bisher = aus.get(kern)
    const [tag, tagBisher] = [b.geprueftAm ?? '', bisher?.geprueftAm ?? '']
    if (!bisher || tag > tagBisher || (tag === tagBisher && !b.dub)) aus.set(kern, b)
  }
  return aus
}

/** Trägt der Name des Befunds oder der Block seiner Folge den Namen eines anderen Titels? Das Verzeichnis entsteht erst beim ersten Bedarf. */
function fremdPruefer(alle: readonly Title[], serien: () => readonly SerieMitFolgen[]): (b: OffenerBefund, t: Title, url: string) => boolean {
  let wissen: { block: ReadonlyMap<string, string>; namen: Namensverzeichnis } | undefined
  return (b, t, url) => {
    wissen ??= { block: blockJeFolge(serien()), namen: namensverzeichnis(alle) }
    return Boolean(fremderTitel(b.titel, t, wissen.namen) ?? fremdeFolge(url, t, wissen.block, wissen.namen))
  }
}

/** Gehört ein Befund unter anderer Schreibweise zu diesem Titel? Nur an ungeteilter Seite und mit dem Namen des Werks, nicht nur einer Nummer. */
const nachweislich = (b: OffenerBefund, t: Title, teilende: number): boolean =>
  teilende === 1 && Boolean(zerlege(b.titel ?? '').kern) && namenVon(t).some((n) => gleicherBlock(b.titel!, n))

export function befundAnSpaetenWegen(titles: Iterable<Title>, offene: Record<string, OffenerBefund>, serien: () => readonly SerieMitFolgen[] = () => []): SpaeteBefunde {
  const alle = [...titles]
  let gelesen: readonly SerieMitFolgen[] | undefined
  const abruf = () => (gelesen ??= serien())
  const fremd = fremdPruefer(alle, abruf)
  let bloecke: Map<string, Set<string>> | undefined
  /* Je Seite, nicht je Schreibweise (`/de/`, `www.`, http); ein Titel mit beiden Schreibweisen zählt einmal. */
  const jeAdresse = new Map<string, Set<Title>>()
  for (const t of alle)
    for (const s of t.streams ?? []) {
      if (s.platform !== 'crunchyroll') continue
      const kern = crunchyrollKern(s.url)
      jeAdresse.set(kern, (jeAdresse.get(kern) ?? new Set<Title>()).add(t))
    }
  const jeSeite = befundJeSeite(offene)
  const ergebnis: SpaeteBefunde = { uebernommen: 0, mehrdeutig: [], ungeprueft: [], neinOffen: 0 }
  for (const t of alle) {
    for (const s of t.streams ?? []) {
      if (s.platform !== 'crunchyroll' || s.dub !== undefined) continue
      const kern = crunchyrollKern(s.url)
      const teilende = [...(jeAdresse.get(kern) ?? [])]
      const b = offene[s.url] ?? jeSeite.get(kern)
      if (!b || typeof b.dub !== 'boolean' || vorDemStart(t, b.geprueftAm)) continue
      if (folgeAusAndererStaffel(s.url, t, (bloecke ??= blockNamenJeFolge(abruf())))) continue
      if (!b.dub) {
        ergebnis.neinOffen++
        continue
      }
      if (!offene[s.url] && (!nachweislich(b, t, teilende.length) || fremd(b, t, s.url))) {
        ergebnis.ungeprueft.push({ titleId: t.id, url: s.url })
        continue
      }
      const z = zuordnung(b, t, teilende)
      if (z === 'anderer') continue
      if (z === 'mehrdeutig') {
        ergebnis.mehrdeutig.push({ titleId: t.id, url: s.url })
        continue
      }
      s.dub = true
      /* Das gemessene Urteil schlägt den JustWatch-Hinweis; beides zugleich verbietet check-jw-vertrauen-bestand. */
      delete s.dubQuelle
      delete s.dubStand
      delete s.dubHintOnly
      ergebnis.uebernommen++
    }
  }
  return ergebnis
}

/** Schritt 13: liest den gespeicherten Befund und meldet im Bau-Protokoll, was ankam und was offen blieb. */
export function uebernehmeSpaeteBefunde(titles: Iterable<Title>): number {
  const offene = readJson<Record<string, OffenerBefund>>('data/crunchyroll-offene.json', {})
  const e = befundAnSpaetenWegen(titles, offene, () => readJson<{ serien?: SerieMitFolgen[] }>('data/crunchyroll-dub.json', {}).serien ?? [])
  if (e.uebernommen) log(`${e.uebernommen} spät entstandene Crunchyroll-Wege über den Befund des Sammlers belegt`)
  if (e.mehrdeutig.length)
    log(`${e.mehrdeutig.length} spät entstandene Crunchyroll-Wege an geteilter Adresse ohne Urteil: der Befund gehört keinem Titel eindeutig (${e.mehrdeutig.map((m) => m.titleId).join(', ')})`)
  if (e.ungeprueft.length)
    log(`${e.ungeprueft.length} spät entstandene Crunchyroll-Wege mit Ja nur unter anderer Schreibweise ohne Urteil: Zugehörigkeit zum Titel nicht belegt (${e.ungeprueft.map((m) => m.titleId).join(', ')})`)
  if (e.neinOffen) log(`${e.neinOffen} spät entstandene Crunchyroll-Wege mit Nein-Befund des Sammlers bleiben ohne Urteil (nicht angewandt)`)
  return e.uebernommen
}
