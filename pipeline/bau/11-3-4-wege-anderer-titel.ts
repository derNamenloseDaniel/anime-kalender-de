import { type StreamLink, type Title } from '../../shared/types.ts'
import { istSammelKern, seitenKern } from '../../shared/adresse-kern.ts'
import { belegteVerweisKerne, seitenKerne, staffelAusName, wegVonAnderemTitel, type FremderWeg, type Geschwister } from '../../shared/weg-anderer-titel.ts'
import { loadWatchLinks } from '../lib/curated.ts'
import { log, readJson } from '../lib/util.ts'
import { folgenVorDemTitel, reihenVon } from './11-2-9-folgenlage.ts'

/** „Amazon Prime (Aniverse)“: Prime-Kanal-Wege hat ein eigener Auftrag, dieser Schritt fasst sie nicht an. */
const PRIME_KANAL_WEG = /^(?:Amazon Prime|Prime Video) \(.+\)$/i

/** Was dieser Schritt von JustWatch liest: je Titelkennung die Staffeln mit Folgenzahl und Angeboten (`data/justwatch-audio.json`). */
export type JwStaffelnBestand = Record<string, { jwId?: string; geprueftAm?: string; staffeln?: JwStaffel[] }>
type JwStaffel = { nr?: number; folgen?: number; angebote?: { url?: string }[] }

/**
 * Die Staffeln je JustWatch-Serie (`jwId`) aus dem jüngsten Befund: Alle Titel einer Serie tragen dieselbe Staffelliste, abgerufen aber an
 * verschiedenen Tagen (Fruits Basket: Pluto TV am 23.11. nur Staffel 1, am 10.12. Staffel 1 und 2). Es gilt der neueste Abruf.
 */
function neuesteStaffeln(jw: JwStaffelnBestand): Map<string, JwStaffel[]> {
  const stand = new Map<string, string>()
  const aus = new Map<string, JwStaffel[]>()
  for (const e of Object.values(jw)) {
    if (!e.jwId || !e.staffeln?.length || (stand.get(e.jwId) ?? '') > (e.geprueftAm ?? '')) continue
    stand.set(e.jwId, e.geprueftAm ?? '')
    aus.set(e.jwId, e.staffeln)
  }
  return aus
}

/**
 * Führt JustWatch diese Seite **in der Staffel dieses Titels**? Nur wenn die Staffelnummer des Titelnamens bei JustWatch dieselbe Folgenzahl trägt
 * wie der Titel (My Hero Academia Staffel 2: 25 gegen 25, Pluto TV steht dort) und deren Angebote die Seite nennen. Eine Serienseite trägt oft
 * mehrere Staffeln; dann gehört der Weg dazu, auch wenn der Pfad (`/season/1/episode/…`) nur die erste Folge nennt. Ohne bekannte Folgenzahl
 * (Black Clover Staffel 2: JustWatch-Nummer 2 ist dort die alte Staffel 2) bleibt es beim Entfernen: die Nummer allein belegt nichts.
 */
function jwFuehrtSeiteInStaffel(staffeln: readonly JwStaffel[], t: Title, staffel: number | undefined, kern: string): boolean {
  if (staffel === undefined || !t.episodes) return false
  const serie = serieKern(kern)
  return staffeln.some((s) => s.nr === staffel && s.folgen === t.episodes && (s.angebote ?? []).some((a) => a.url && serieKern(seitenKern(a.url)) === serie))
}

/** Die Serie hinter einer Folgenadresse: Pluto TV führt je Staffel `…/series/x/season/2/episode/…`, dieselbe Serie trägt alle Staffeln. */
const serieKern = (kern: string): string => kern.replace(/\/season\/\d{1,2}(?:\/.*)?$/, '')

/**
 * **Ein Weg, der zu einem anderen Titel der Reihe gehört, steht an diesem nicht als „Sprache offen“** (Daniel, 19.12.2026, Black Clover
 * Staffel 2: Netflix, Pluto TV und Amazon Video zeigten Staffel-1-Inhalt). JustWatch führt eine Serie als einen Eintrag; jede Staffel der Reihe
 * bekam dessen Angebote. Entfernt wird nur, was eine Quelle widerlegt (`wegVonAnderemTitel`): der Pfad nennt eine andere Staffel, oder die Seite
 * trägt laut Folgenbereichen eines Geschwisters nur dessen Folgen und dieser Titel hat dort keinen Verweis. Nie der Haken des Geschwisters.
 * Von Hand eingetragene Wege (`data/watch-links.yaml`) bleiben, ebenso eine Seite, die JustWatch in der Staffel dieses Titels führt. Gibt die Zahl der entfernten Wege je Grund zurück (und meldet sie).
 */
export function entferneWegeAndererTitel(
  titles: Map<number, Title>,
  handAdressen: ReadonlySet<string> = seitenKerne(loadWatchLinks().flatMap((e) => (e.links ?? []).map((l) => l.url))),
  jw: JwStaffelnBestand = readJson<JwStaffelnBestand>('data/justwatch-audio.json', {}),
): Record<FremderWeg, number> {
  const jeReihe = new Map<number, Title[]>()
  for (const t of titles.values()) if (t.franchiseId !== undefined) jeReihe.set(t.franchiseId, [...(jeReihe.get(t.franchiseId) ?? []), t])
  const zaehler: Record<FremderWeg, number> = { adresse: 0, staffel: 0 }
  const neueste = neuesteStaffeln(jw)
  entferneStreamsAndererTitel(titles, jw, neueste) /* vor den Wegen: danach zählt der entfernte Stream nicht mehr als eigener Verweis */
  for (const t of titles.values()) {
    if (!t.watchLinks?.length) continue
    const geschwister: Geschwister[] = (jeReihe.get(t.franchiseId ?? -1) ?? [])
      .filter((g) => g.id !== t.id)
      .map((g) => ({
        id: g.id,
        adressen: seitenKerne([...(g.streams ?? []).map((s) => s.url), ...(g.watchLinks ?? []).map((w) => w.url)]),
        verweise: belegteVerweisKerne(g.streams ?? []),
      }))
    const eigene = seitenKerne((t.streams ?? []).map((s) => s.url))
    const staffel = staffelAusName(t)
    const eintrag = jw[String(t.id)]
    const jwStaffeln = (eintrag?.jwId ? neueste.get(eintrag.jwId) : undefined) ?? eintrag?.staffeln ?? []
    t.watchLinks = t.watchLinks.filter((w) => {
      if (handAdressen.has(seitenKern(w.url)) || PRIME_KANAL_WEG.test(w.name)) return true
      if (jwFuehrtSeiteInStaffel(jwStaffeln, t, staffel, seitenKern(w.url))) return true
      const grund = wegVonAnderemTitel(w.url, eigene, staffel, geschwister)
      if (grund) zaehler[grund]++
      return !grund
    })
  }
  const summe = zaehler.adresse + zaehler.staffel
  if (summe) log(`${summe} Bezugswege entfernt, die zu einem anderen Titel der Reihe gehören (${zaehler.staffel} Pfad nennt andere Staffel, ${zaehler.adresse} Seite trägt laut Folgenbereich nur das Geschwister)`)
  return zaehler
}

/** Ein Stream ohne eigenes Urteil: weder `dub`, `dubRanges` noch `dubBeleg`, nur die Kennzeichnung „laut JustWatch“ (auch als `dubHintOnly`). */
const istStreamNurJustwatch = (s: StreamLink): boolean => s.dub === undefined && !s.dubRanges?.length && !s.dubBeleg && s.dubQuelle === 'justwatch' && !s.entferntAm

/**
 * **Ein Stream, den nur JustWatch nennt, fällt weg, wenn die Seite laut Folgenbereichen nur frühere Staffeln trägt** (Daniel, 20.12.2026, Black Clover
 * Staffel 2: Disney+ zeigte die Seite von Staffel 1, deren Beleg Folge 1-51 trägt, als „laut JustWatch“, obwohl JustWatch Disney+ bei Staffel 2 nicht führt).
 * Bedingung: Ein Titel der Reihe mit niedrigerer Staffelnummer trägt dieselbe Seite als Verweis mit Folgenbereichen, die vor der ersten Folge dieses Titels enden
 * (`folgenVorDemTitel`), dieser Titel hat dort keinen Verweis mit Bereichen, und JustWatch führt die Seite nicht in der Staffel dieses Titels (`jwFuehrtSeiteInStaffel`).
 * Streams mit eigenem Urteil bleiben. Der Hinweis ohne jede Quelle (`13-0-stand-vor-hinweis.ts`) ist ein anderer Fall: dort fehlt `dubQuelle`.
 * Gibt die Zahl der entfernten Streams zurück (und meldet jeden).
 */
export function entferneStreamsAndererTitel(titles: Map<number, Title>, jw: JwStaffelnBestand, neueste: Map<string, JwStaffel[]> = neuesteStaffeln(jw)): number {
  const reihen = reihenVon(titles)
  const funde: string[] = []
  for (const t of titles.values()) {
    if (!t.streams?.some(istStreamNurJustwatch) || reihen.reihe(t).length < 2) continue
    const nummer = reihen.nummer(t)
    const vor = nummer ? folgenVorDemTitel(t, reihen) : undefined
    if (!nummer || vor === undefined) continue
    const eigene = belegteVerweisKerne(t.streams)
    const eintrag = jw[String(t.id)]
    const jwStaffeln = (eintrag?.jwId ? neueste.get(eintrag.jwId) : undefined) ?? eintrag?.staffeln ?? []
    t.streams = t.streams.filter((s) => {
      if (!istStreamNurJustwatch(s)) return true
      const kern = seitenKern(s.url)
      if (istSammelKern(kern) || eigene.has(kern) || jwFuehrtSeiteInStaffel(jwStaffeln, t, staffelAusName(t), kern)) return true
      const frueher = reihen.reihe(t).find((g) => g.id !== t.id && (reihen.nummer(g) ?? Infinity) < nummer && endetVorFolge(g.streams ?? [], kern, vor))
      if (frueher) funde.push(`${t.id} ${s.platform} (Seite trägt nur Folgen bis ${vor} an Titel ${frueher.id})`)
      return !frueher
    })
  }
  if (funde.length) log(`${funde.length} Stream(s) nur laut JustWatch entfernt, die Seite trägt nur frühere Staffeln: ${funde.join('; ')}`)
  return funde.length
}

/** Trägt ein Verweis dieser Seite Folgenbereiche, die alle spätestens bei Folge `vor` enden? */
function endetVorFolge(streams: readonly StreamLink[], kern: string, vor: number): boolean {
  const bereiche = streams.filter((x) => seitenKern(x.url) === kern).flatMap((x) => x.dubRanges ?? [])
  return bereiche.length > 0 && Math.max(...bereiche.map((r) => r.to)) <= vor
}
