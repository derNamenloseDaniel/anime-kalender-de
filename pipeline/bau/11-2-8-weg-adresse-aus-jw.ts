import { type IstTot } from '../lib/adresse-tot.ts'
import { log, readJson } from '../lib/util.ts'
import { handVerweisSchluessel } from '../lib/verweise-von-hand.ts'
import { type StreamLink, type Title } from '../../shared/types.ts'
import { stripAffiliate } from '../../shared/mappings-anbieter.ts'
import { adressePasst } from '../../shared/adresse-passt.ts'
import { adressGleich } from '../../shared/adresse-kern.ts'
import { moeglicheStaffeln } from '../lib/jw-staffel-des-titels.ts'
import { staffelDesTitels } from './widerlegung-staffel.ts'
import { amazonKanal } from './11-2-3-abo-wege.ts'
import { type JwAngebot, type JwEintrag } from './11-2-2-wege-ohne-weg.ts'

export type AdresseBilanz = {
  /** Kennungen der Titel, deren Weg eine Adresse bekam (ein Eintrag je Weg). */
  gefuellt: number[]
  /** Mehr als eine Adresse passt zum Weg: nichts eingetragen. */
  mehrdeutig: number[]
  /** JustWatch führt mehrere Staffeln, und der Titel lässt sich keiner zuordnen: nichts eingetragen. */
  staffelzweifel: number[]
  /** Die Plattformen der Wege mit Staffelzweifel (ein Eintrag je Weg), für die Logzeile. */
  staffelzweifelPlattformen: string[]
  /** JustWatch kennt zum Weg kein Abo-Angebot (oder keinen Eintrag zum Titel). */
  keinAngebot: number
  /** Die Adresse gilt als tot, steht schon bei einem anderen Weg des Titels, oder ein Handverweis deckt den Weg. */
  tot: number
  doppelt: number
  hand: number
}

const ABO = new Set(['FLATRATE', 'FREE', 'ADS'])

/**
 * Die Angebote, aus denen der Weg seine Adresse nehmen darf: bei einer Serie mit mehreren JustWatch-Staffeln nur die der einen
 * Staffel, die der Titel sein kann (`moeglicheStaffeln`); bleibt mehr als eine übrig, ist das ein Staffelzweifel (`undefined`). Mit `weg`
 * (N-387) gilt zuletzt: trägt von den möglichen Staffeln nur eine ein passendes Angebot für den Weg, gilt diese.
 */
export function angebotePool(e: JwEintrag, title: Title, titles: Iterable<Title>, weg?: StreamLink): JwAngebot[] | undefined {
  if ((e.staffeln ?? []).length < 2) return e.angebote ?? []
  const nummer = staffelDesTitels(title, titles)
  const moegliche = moeglicheStaffeln(e, title.episodes, nummer)
  if (moegliche.length === 1) return (moegliche[0]!.angebote ?? []) as JwAngebot[]
  const laufende = laufendeStaffel(e, title.episodes, nummer)
  if (laufende) return (laufende.angebote ?? []) as JwAngebot[]
  const mit = weg ? moegliche.filter((st) => passendeAngebote(weg, (st.angebote ?? []) as JwAngebot[]).length > 0) : []
  return mit.length === 1 ? ((mit[0]!.angebote ?? []) as JwAngebot[]) : undefined
}

/** Alle Angebote des Eintrags: die der Serie und die jeder Staffel. */
function alleAngebote(e: JwEintrag): JwAngebot[] {
  return [...(e.angebote ?? []), ...(e.staffeln ?? []).flatMap((st) => (st.angebote ?? []) as JwAngebot[])]
}

/**
 * Die letzte JustWatch-Staffel mit der Nummer des Titels, wenn sie weniger Folgen führt als der Titel: Eine laufende Staffel zählt bei JustWatch
 * nur die bisher erschienenen Folgen (152677: Staffel 2 mit 6 von 13). Eine mittlere Staffel oder eine mit mehr Folgen als der Titel bleibt Zweifel.
 */
function laufendeStaffel(e: JwEintrag, episodes: number | null | undefined, nummer: number | undefined): NonNullable<JwEintrag['staffeln']>[number] | undefined {
  const alle = e.staffeln ?? []
  const letzte = alle.reduce((m, s) => Math.max(m, s.nr ?? 0), 0)
  const treffer = alle.filter((s) => nummer && s.nr === nummer)
  const s = treffer.length === 1 ? treffer[0] : undefined
  return s && s.nr === letzte && !!episodes && !!s.folgen && s.folgen < episodes ? s : undefined
}

/** Die Abo-Angebote desselben Anbieters bzw. Prime-Kanals wie der Weg; Kauf und Leihe geben keinem Stream-Weg eine Adresse. */
export function passendeAngebote(s: StreamLink, pool: JwAngebot[]): JwAngebot[] {
  return pool.filter((a) => {
    if (!a.url || (a.art && !ABO.has(a.art))) return false
    const kanal = amazonKanal(a.anbieter)
    /* Alle Aniverse-Wege im Bestand führen zu Amazon (164 von 164, N-384): dort gilt der Aniverse-Kanal, nicht der Host. */
    if (s.platform === 'aniverse') return kanal?.toLowerCase() === 'aniverse'
    /* Sonst trägt der Host den Anbieter des Wegs: ein Amazon-Kanal-Angebot gibt dem Weg „crunchyroll“ keine Adresse. */
    if (!adressePasst(stripAffiliate(a.url), s.platform)) return false
    if (s.platform === 'primevideo') {
      if (s.kanal) return kanal?.toLowerCase() === s.kanal.toLowerCase()
      return s.zugang !== 'kauf' && /^Amazon Prime Video/i.test(a.anbieter)
    }
    return true
  })
}

/**
 * **Ein vorhandener Weg ohne Adresse (`url: ''`) bekommt sie aus JustWatch, wenn sie eindeutig ist** (N-385, 14.12.2026).
 *
 * Die Runden davor legen nur Wege an, die der Titel noch nicht hat, und überspringen Dienste mit eigener Sprachquelle bei
 * Titeln mit Wegen (`ohneBelegDeutsch`): Ein Weg, der als Termin- oder Handweg ohne Adresse entstand, blieb leer, obwohl
 * `data/justwatch-audio.json` sie kennt (Mangel `weg-ohne-adresse`). Eindeutig heißt: bei einer Serie mit mehreren JustWatch-Staffeln
 * eine einzige mögliche Staffel, und genau eine Adresse desselben Anbieters bzw. Prime-Kanals. Die Regel urteilt nicht über den Ton
 * (`dub`, `dubRanges` bleiben); ein Handverweis (`data/verweise-von-hand.yaml`) für denselben Titel und Anbieter geht ihr vor.
 * Jeder Fall, der nichts einträgt, wird gezählt und im Log genannt. `nur` begrenzt auf diese Titel; die übrigen dienen der Staffelzählung.
 */
export function fuelleWegAdressen({ titles, jw, tmdbMehrdeutig, istTot, handVerweise, nur }: {
  titles: Map<number, Title>
  jw: Record<string, JwEintrag>
  tmdbMehrdeutig: ReadonlySet<string>
  istTot: IstTot
  handVerweise: ReadonlySet<string>
  nur?: { has: (id: number) => boolean }
}): AdresseBilanz {
  const b: AdresseBilanz = { gefuellt: [], mehrdeutig: [], staffelzweifel: [], staffelzweifelPlattformen: [], keinAngebot: 0, tot: 0, doppelt: 0, hand: 0 }
  for (const title of titles.values()) {
    if (nur && !nur.has(title.id)) continue
    for (const s of title.streams ?? []) {
      if (s.url) continue
      const e = jw[String(title.id)]
      if (!e || e.ohneTreffer || tmdbMehrdeutig.has(String(title.id))) {
        b.keinAngebot++
        continue
      }
      if (handVerweise.has(`${title.id}|${s.platform}`)) {
        b.hand++
        continue
      }
      /* Erst fragen, ob JustWatch den Anbieter des Wegs überhaupt führt (N-387): sonst zählt die Staffelwahl einen Zweifel, den es nicht gibt. */
      if (!passendeAngebote(s, alleAngebote(e)).length) {
        b.keinAngebot++
        continue
      }
      const pool = angebotePool(e, title, titles.values(), s)
      if (!pool) {
        b.staffelzweifel.push(title.id)
        b.staffelzweifelPlattformen.push(s.platform)
        continue
      }
      const urls = [...new Set(passendeAngebote(s, pool).map((a) => stripAffiliate(a.url!)))]
      if (!urls.length) b.keinAngebot++
      else if (urls.length > 1) b.mehrdeutig.push(title.id)
      else if (istTot(urls[0]!)) b.tot++
      else if ((title.streams ?? []).some((x) => x.url && adressGleich(x.url, urls[0]!))) b.doppelt++
      else {
        s.url = urls[0]!
        b.gefuellt.push(title.id)
      }
    }
  }
  return b
}

/** Die Bilanz als Logzeile: auch die Fälle ohne Eintrag stehen darin, mit Kennungen, wo ein Mensch hinsehen soll. */
export function adresseZeile(b: AdresseBilanz): string {
  const ids = (l: number[]) => (l.length ? ` (${l.join(', ')})` : '')
  const plattformen = b.staffelzweifelPlattformen.length ? ` [Plattform: ${[...new Set(b.staffelzweifelPlattformen)].sort().join(', ')}]` : ''
  return `${b.gefuellt.length} Wege ohne Adresse aus JustWatch gefüllt${ids(b.gefuellt)}; ohne Eintrag: ${b.mehrdeutig.length} mehrdeutig${ids(b.mehrdeutig)}, ${b.staffelzweifel.length} Staffelzweifel${ids(b.staffelzweifel)}${plattformen}, ${b.keinAngebot} ohne passendes Angebot, ${b.tot} tot, ${b.doppelt} doppelt, ${b.hand} durch Handverweis gedeckt`
}

export function ergaenzeWegAdressen(args: Parameters<typeof fuelleWegAdressen>[0]): AdresseBilanz {
  const b = fuelleWegAdressen(args)
  if (b.gefuellt.length || b.mehrdeutig.length || b.staffelzweifel.length) log(adresseZeile(b))
  return b
}

/** Der Bau-Schritt: liest den JustWatch-Abruf und die Handverweise aus `data/` und füllt die leeren Adressen (N-385). */
export function ergaenzeWegAdressenAusAudio({ titles, tmdbMehrdeutig, istTot }: {
  titles: Map<number, Title>
  tmdbMehrdeutig: ReadonlySet<string>
  istTot: IstTot
}): AdresseBilanz {
  const jw = readJson<Record<string, JwEintrag>>('data/justwatch-audio.json', {})
  return ergaenzeWegAdressen({ titles, jw, tmdbMehrdeutig, istTot, handVerweise: handVerweisSchluessel() })
}
