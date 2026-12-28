/**
 * **Aus den gespeicherten TV-Guides werden Sendungen** (N170): Titel zuordnen, Zählung prüfen, gegen die Programmseiten halten.
 *
 * Die Programmseite geht immer vor: Führt sie auf demselben Platz schon eine Sendung, fällt die des Guides weg. Der gemeinsame Zeitraum zeigt auch, ob
 * beide gleich zählen. Tun sie es nicht (Detektiv Conan: Der Guide zählt jeden Teil eines Mehrteilers, unsere Liste den Fall einmal, 13 von 13
 * Sendungen verschieden), gilt vom Guide nur Tag und Uhrzeit, keine Folgennummer. Jeder Widerspruch und jede ausgelassene Sendung steht im Bauprotokoll.
 */
import type { Title } from '../../shared/types.ts'
import { berlinVersatz, namensKern, type TvSendung } from '../fetch-tv-programm.ts'
import { staffelReihe } from './staffel-reihe.ts'
import type { Guides } from './tv-guide-abruf.ts'
import { staffelDerNummer, type GuideEintrag } from './tv-guide-anime2you.ts'
import { nummerFuer, nummernNachTitel, type WikiListen } from './tv-termine.ts'

/** So nah beieinander meinen Guide und Programmseite denselben Sendeplatz. */
const GLEICH_MINUTEN = 10
/** Zeigen beide dieselbe Folge an zwei Tagen in diesem Abstand, widersprechen sie sich; später ist es eine neue Ausstrahlung. */
const WIDERSPRUCH_TAGE = 7

/** Namen des Guides (als `namensKern`), die zwei Staffeln gehören oder die der Bestand anders schreibt; der Guide zählt über die Staffeln durch, es gilt die erste. */
export const GUIDE_NAMEN: Record<string, number> = {
  'yashahime princess half demon': 118399,
  'frieren nach dem ende der reise': 154587,
  'magical girl special ops asuka': 103222,
  'tranen der erinnerung': 1029,
  'stimme des herzens': 585,
  'detektiv conan das 1 million dollar pentagram': 169754,
  'oshi no ko mein star': 150672,
  'pokemon reisen': 112153,
}

/**
 * Staffelnamen, unter denen der Guide wieder bei 1 zählt, während unser Titel durchzählt: `davor` sind die Folgen der Staffeln davor
 * (`data/curated/horizonte-staffeln.yaml`, `pokemon-staffeln.yaml`). Geprüft an den Guides KW 45 bis 52/2026: jede Folge gleich dem Programm von RTL+.
 */
export const GUIDE_STAFFELN: Record<string, { titleId: number; davor: number }> = {
  'pokemon horizonte gute aussichten': { titleId: 158871, davor: 89 },
  'pokemon horizonte wunder in sicht': { titleId: 158871, davor: 136 },
  'pokemon meister reisen': { titleId: 112153, davor: 48 },
}

/**
 * Titel und Sender, die der Guide anders zählt als unsere Folgenliste. Der Bau merkt es selbst, solange die Programmseite Sendungen aus demselben Zeitraum
 * führt; hier steht es fest, weil sie nach 120 Tagen aus dem Bestand fallen. Belege: tv.de gegen TV-Guide KW 45 bis 47/2026.
 */
export const ZAEHLT_ANDERS = new Set(['235|ProSieben MAXX', '101347|ProSieben FUN'])

export interface GuideKontext {
  titles: Map<number, Title>
  wiki: WikiListen
  zuordnen: (titel: string) => number | undefined
}

export interface GuideErgebnis {
  sendungen: TvSendung[]
  /** Sendungen, die die Programmseite auf demselben Platz schon führt. */
  doppelt: number
  meldungen: string[]
}

interface Kandidat extends GuideEintrag {
  gelesenAm: string
  link: string
  start: string
  /** Titel laut Namen; die Staffel kann eine spätere sein (`ziel`). */
  basisId: number
  ziel: { titleId: number; nr?: number }
}

const zeitpunkt = (tag: string, zeit: string): string => `${tag}T${zeit}:00${berlinVersatz(tag)}`
const schluessel = (k: Kandidat): string => `${k.basisId}|${k.sender}`
const kurz = (k: GuideEintrag): string => `${k.titel}${k.nr === undefined ? '' : ` ${k.nr}`} (${k.sender} ${k.tag} ${k.zeit})`
const zeile = (was: string, liste: string[]): string[] => (liste.length ? [`TV-Guide: ${liste.length} ${was}: ${liste.join(', ')}`] : [])

/** Alle Einträge mit Titel und Staffel; was sich nicht zuordnen lässt, wird gemeldet. */
function kandidaten(guides: Guides, { titles, zuordnen }: GuideKontext, meldungen: string[]): Kandidat[] {
  const fremd = new Set<string>()
  const jenseits: string[] = []
  const aus: Kandidat[] = []
  for (const g of Object.values(guides)) {
    for (const e of g.eintraege) {
      const kern = namensKern(e.titel)
      const staffel = GUIDE_STAFFELN[kern]
      const basisId = staffel?.titleId ?? GUIDE_NAMEN[kern] ?? zuordnen(e.titel)
      const titel = basisId === undefined ? undefined : titles.get(basisId)
      /* Ein Film und eine Serie können gleich heißen: Nur ein Film-Eintrag ohne Nummer gehört zu einem Film. */
      if (!titel || (titel.format === 'MOVIE') !== (e.nr === undefined)) {
        fremd.add(e.titel)
        continue
      }
      const ziel = e.nr === undefined ? { titleId: titel.id } : staffelDerNummer(titel.id, e.nr + (staffel?.davor ?? 0), titles)
      if (ziel) aus.push({ ...e, gelesenAm: g.gelesenAm, link: g.link, start: zeitpunkt(e.tag, e.zeit), basisId: titel.id, ziel })
      else jenseits.push(kurz(e))
    }
  }
  meldungen.push(...zeile('Titel ohne Eintrag im Bestand', [...fremd]), ...zeile('Folgen jenseits der letzten Staffel', jenseits))
  return aus
}

interface Gesehen {
  s: TvSendung
  ms: number
  /** Staffel und Folge, wenn eine Folgenliste die Sendung führt. */
  ziel?: { titleId: number; nr: number }
}

/** Die Programmsendungen der Sender im Guide mit ihrer belegten Nummer, in derselben Staffelzählung wie der Guide. */
function programmJeSender(programm: TvSendung[], sender: ReadonlySet<string>, { titles, wiki }: GuideKontext): Map<string, Gesehen[]> {
  const listen = new Map<number, Map<string, number> | undefined>()
  const nummern = (id: number) => {
    const l = wiki[String(id)]
    if (!listen.has(id)) listen.set(id, l?.folgen.length ? nummernNachTitel(l.folgen, !l.url) : undefined)
    return listen.get(id)
  }
  const je = new Map<string, Gesehen[]>()
  for (const s of programm) {
    if (!sender.has(s.sender)) continue
    const nr = s.staffelFolge ?? (s.folge ? nummerFuer(nummern(s.titleId), s.folge) : undefined)
    const liste = je.get(s.sender) ?? je.set(s.sender, []).get(s.sender)!
    liste.push({ s, ms: Date.parse(s.start), ziel: nr === undefined ? undefined : staffelDerNummer(s.titleId, nr, titles) })
  }
  return je
}

interface Vergleich {
  frei: Kandidat[]
  doppelt: number
  /** Sendeplätze mit beiden Nummern je Titel und Sender. */
  zaehlung: Map<string, { gleich: number; anders: string[] }>
  fremderPlatz: string[]
}

/** Hält jeden Eintrag gegen den Sendeplatz der Programmseite; übrig bleibt, was sie nicht führt. */
function vergleiche(liste: Kandidat[], je: Map<string, Gesehen[]>, titles: Map<number, Title>): Vergleich {
  const aus: Vergleich = { frei: [], doppelt: 0, zaehlung: new Map(), fremderPlatz: [] }
  const reihe = (id: number) => titles.get(id)?.franchiseId ?? id
  for (const k of liste) {
    const ms = Date.parse(k.start)
    const da = (je.get(k.sender) ?? []).filter((g) => Math.abs(g.ms - ms) <= GLEICH_MINUTEN * 60_000)
    const selbe = da.find((g) => reihe(g.s.titleId) === reihe(k.basisId))
    if (!da.length) aus.frei.push(k)
    else if (!selbe) aus.fremderPlatz.push(`${kurz(k)} gegen ${da[0]!.s.titel}`)
    else {
      aus.doppelt++
      if (k.ziel.nr === undefined || !selbe.ziel) continue
      const z = aus.zaehlung.get(schluessel(k)) ?? aus.zaehlung.set(schluessel(k), { gleich: 0, anders: [] }).get(schluessel(k))!
      if (selbe.ziel.titleId === k.ziel.titleId && selbe.ziel.nr === k.ziel.nr) z.gleich++
      else z.anders.push(`${k.tag} Guide ${k.nr}, Programm ${selbe.ziel.nr}`)
    }
  }
  return aus
}

/** Dieselbe Folge an zwei nahen Tagen: Es bleibt der Tag der Programmseite (`mitGuideTerminen`), der Guide-Tag wird gemeldet. */
function andererTag(k: Kandidat, je: Map<string, Gesehen[]>): string | undefined {
  const g = (je.get(k.sender) ?? []).find(
    (x) => x.ziel?.titleId === k.ziel.titleId && x.ziel.nr === k.ziel.nr && Math.abs(x.ms - Date.parse(k.start)) <= WIDERSPRUCH_TAGE * 864e5,
  )
  return g && `${kurz(k)}, Programmseite am ${g.s.start.slice(0, 10)}`
}

const alsSendung = (k: Kandidat, nr: number | undefined): TvSendung => ({
  titleId: k.ziel.titleId,
  titel: k.titel,
  sender: k.sender,
  start: k.start,
  ...(k.ende ? { ende: zeitpunkt(k.ende.tag, k.ende.zeit) } : {}),
  gesehenAm: k.gelesenAm,
  bleibt: true,
  ...(nr === undefined ? {} : { staffelFolge: nr }),
  quelle: k.link,
})

/** Die Sendungen der Guides, die die Programmseiten nicht führen, samt den Meldungen fürs Bauprotokoll. Reine Funktion. */
export function guideSendungen(guides: Guides, programm: TvSendung[], kontext: GuideKontext): GuideErgebnis {
  const meldungen: string[] = []
  const liste = kandidaten(guides, kontext, meldungen)
  const je = programmJeSender(programm, new Set(liste.map((k) => k.sender)), kontext)
  const { frei, doppelt, zaehlung, fremderPlatz } = vergleiche(liste, je, kontext.titles)
  const anders = new Set(ZAEHLT_ANDERS)
  for (const [k, z] of zaehlung) {
    if (!z.anders.length) continue
    if (ZAEHLT_ANDERS.has(k)) {
      meldungen.push(`TV-Guide zählt ${k} anders (bekannt, ${z.anders.length} von ${z.anders.length + z.gleich} Sendungen), nur Tag und Uhrzeit gelten`)
      continue
    }
    const ganz = z.anders.length > z.gleich
    if (ganz) anders.add(k)
    const folge = ganz ? 'anders, nur Tag und Uhrzeit gelten; in ZAEHLT_ANDERS eintragen (pipeline/lib/tv-guide-sendungen.ts), sonst gilt die Nummer nach 120 Tagen wieder' : 'an einzelnen Tagen anders'
    meldungen.push(`TV-Guide zählt ${k} ${folge}: ${z.anders.join('; ')}`)
  }
  const offeneStaffel: string[] = []
  const tage: string[] = []
  const sendungen: TvSendung[] = []
  for (const k of frei) {
    const ohneNummer = anders.has(schluessel(k))
    /* Ohne verlässliche Nummer ist bei mehreren Staffeln auch die Staffel offen. */
    if (ohneNummer && staffelReihe(kontext.titles.get(k.basisId)!, kontext.titles).length > 1) offeneStaffel.push(kurz(k))
    else sendungen.push(alsSendung(k, ohneNummer ? undefined : k.ziel.nr))
    const streit = ohneNummer || k.nr === undefined ? undefined : andererTag(k, je)
    if (streit) tage.push(streit)
  }
  meldungen.push(
    ...zeile('Sendungen auf einem Platz mit anderem Programm, es gilt die Programmseite', fremderPlatz),
    ...zeile('Folgen an einem anderen Tag als auf der Programmseite', tage),
    ...zeile('Sendungen ohne sichere Staffel', offeneStaffel),
  )
  return { sendungen, doppelt, meldungen }
}
