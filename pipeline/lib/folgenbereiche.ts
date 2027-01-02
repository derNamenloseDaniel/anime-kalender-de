/**
 * Aus einzelnen Folgenmeldungen zusammenhängende Bereiche bilden.
 *
 * Daniel am 22.08.2026: „melden von 1,3,4,13 müsste reichen, um daraus die
 * infos zu ziehen das 1-3 keine und 4-13 eine synchro haben." Genau das
 * passiert hier — vorher schrieb jede Meldung ein `dub: true/false` für die
 * **ganze** Reihe, und sieben Meldungen zu einer Serie hoben einander auf.
 *
 * **Interpoliert wird nur zwischen zwei gleichen Befunden.** Aus „1 nein" und
 * „3 nein" wird 1–3, weil Synchrongrenzen zusammenhängen. Aus „3 nein" und
 * „6 ja" wird dagegen **nicht** 3–5 nein: Wo die Grenze zwischen 4 und 6 genau
 * liegt, weiß niemand, also bleibt sie offen. Eine geratene Grenze wäre
 * schlimmer als eine fehlende — sie sieht aus wie ein Befund.
 */
import { SUMMEN_TOLERANZ } from './cartoon-staffeln.ts'

/** Eine einzelne Meldung: Folge X hat deutschen Ton, oder eben nicht. */
export interface Folgenmeldung {
  folge: number
  dub: boolean
}

/** Ein zusammenhängender Bereich mit einheitlichem Befund. */
export interface Folgenbereich {
  von: number
  bis: number
  dub: boolean
  /** Die Folgen, für die eine echte Meldung vorliegt — der Rest ist gefolgert. */
  belegt: number[]
}

/**
 * Meldungen zu Bereichen zusammenfassen.
 *
 * Doppelte Meldungen zur selben Folge: die **letzte** gewinnt, weil sie die
 * jüngere Beobachtung ist. Widersprechen sie einander, steht das in
 * `widersprueche` — stillschweigend eine Seite zu wählen wäre falsch.
 */
export function bildeBereiche(meldungen: Folgenmeldung[]): {
  bereiche: Folgenbereich[]
  widersprueche: number[]
} {
  const jeFolge = new Map<number, boolean>()
  const widersprueche: number[] = []
  for (const m of meldungen) {
    if (!Number.isFinite(m.folge) || m.folge < 1) continue
    const vorher = jeFolge.get(m.folge)
    if (vorher !== undefined && vorher !== m.dub && !widersprueche.includes(m.folge)) {
      widersprueche.push(m.folge)
    }
    jeFolge.set(m.folge, m.dub)
  }

  const sortiert = [...jeFolge.entries()].sort((a, b) => a[0] - b[0])
  const bereiche: Folgenbereich[] = []
  for (const [folge, dub] of sortiert) {
    const letzter = bereiche[bereiche.length - 1]
    if (letzter && letzter.dub === dub) {
      letzter.bis = folge
      letzter.belegt.push(folge)
    } else {
      bereiche.push({ von: folge, bis: folge, dub, belegt: [folge] })
    }
  }
  return { bereiche, widersprueche }
}

/**
 * Erst ab so vielen Folgen über der Folgenzahl des Titels wird gekappt. Die AniList-Zahl widerlegt keine Synchro-Folge: Eine Sonderfolge
 * hinter der Staffel oder eine zu niedrige Zahl ergibt Überschreitungen um 1–2 (Messung 20.10.2026 an der Meldungskopie: 14 von 24 Gruppen
 * um höchstens 2), die bleiben stehen und laufen in den Bestandswächter. Eine Summenseite liegt weit darüber (12 und mehr).
 */
export const KAPPUNG_AB_UEBERSCHREITUNG = 3

/**
 * Kappt Bereiche auf die Folgenzahl des Titels, wenn sie sie um `KAPPUNG_AB_UEBERSCHREITUNG` oder mehr überschreiten: Eine Summenseite
 * (Haikyu!! Staffel 4, 27 Folgen) zählt durch, für einen Titel allein wäre „Folge 14–25" bei 13 Folgen eine Aussage über fremde Folgen.
 * Ein Nein hinter der Folgenzahl fällt immer weg: Prime führt eine Zusatzfolge als letzte Nummer der Staffel („OVA (OmU)“ als Folge 13 von
 * 12, Die rothaarige Schneeprinzessin 2, 24.12.2026), und ohne Deutsch sagt sie nichts über den Titel. Ein Ja bleibt stehen (oben).
 * Ohne bekannte Folgenzahl bleibt alles stehen.
 */
export function begrenzeAufFolgenzahl(bereiche: Folgenbereich[], folgen: number | null | undefined): Folgenbereich[] {
  if (!folgen || folgen < 1) return bereiche
  const summenseite = bereiche.some((b) => b.bis >= folgen + KAPPUNG_AB_UEBERSCHREITUNG)
  const kappen = (b: Folgenbereich) => b.bis > folgen && (summenseite || !b.dub)
  if (!bereiche.some(kappen)) return bereiche
  return bereiche
    .filter((b) => b.von <= folgen || !kappen(b))
    .map((b) => (kappen(b) ? { ...b, bis: folgen, belegt: b.belegt.filter((f) => f <= folgen) } : b))
}

/**
 * Die Bereiche als ein Satz, den ein Mensch lesen kann.
 *
 * Die Lücken werden benannt, nicht verschwiegen: „4–5 ungeprüft" ist eine
 * Angabe, „1–3 ohne, 6–13 mit" allein sähe nach Vollständigkeit aus.
 */
export function beschreibeBereiche(bereiche: Folgenbereich[]): string {
  const teile: string[] = []
  let vorheriges = 0
  for (const b of bereiche) {
    if (vorheriges && b.von > vorheriges + 1) {
      teile.push(`${vorheriges + 1}–${b.von - 1} ungeprüft`)
    }
    const spanne = b.von === b.bis ? `Folge ${b.von}` : `Folgen ${b.von}–${b.bis}`
    teile.push(`${spanne} ${b.dub ? 'mit deutschem' : 'ohne deutschen'} Ton`)
    vorheriges = b.bis
  }
  return teile.join(', ')
}

/**
 * Ein Eintrag unseres Datensatzes, wie ihn die Zuordnung braucht.
 *
 * `folgen` ist die Folgenzahl **dieser** Staffel, nicht die der Reihe.
 */
export interface Staffeleintrag {
  id: number
  titel: string
  folgen: number
}

/**
 * Eine durchgezählte Anbieternummer auf unsere Staffeln umrechnen.
 *
 * Netflix zählt Jujutsu Kaisen durch: Folge 59 heißt dort „Die Sendai-Barriere"
 * (Daniel, 22.08.2026, mit Bild). Unser Datensatz führt dieselbe Adresse an
 * drei AniList-Einträgen mit 24, 23 und 12 Folgen — 24 + 23 + 12 = 59. Die 59
 * gehört also in die dritte Staffel, als deren zwölfte Folge.
 *
 * **Die Reihenfolge der Staffeln muss stimmen**, sonst rechnet das hier
 * zuverlässig falsch. Sie kommt von außen (nach Erstausstrahlung sortiert),
 * nicht aus der AniList-Kennung — die steigt zwar meistens mit der Zeit, aber
 * eben nur meistens.
 *
 * Fällt die Nummer hinter die letzte bekannte Folge, kommt `null` zurück: Dann
 * kennt der Anbieter mehr Folgen als wir, und raten hilft niemandem.
 */
export function ordneFolgeZu(
  folge: number,
  staffeln: Staffeleintrag[],
): { staffel: Staffeleintrag; folgeInStaffel: number; index: number } | null {
  let gezaehlt = 0
  for (let i = 0; i < staffeln.length; i++) {
    const s = staffeln[i]!
    if (folge <= gezaehlt + s.folgen) {
      return { staffel: s, folgeInStaffel: folge - gezaehlt, index: i }
    }
    gezaehlt += s.folgen
  }
  return null
}

/**
 * Einen Folgenbereich auf die Staffeln verteilen, die er berührt.
 *
 * Black Clover auf Netflix: 1–155 deutsch, 156–171 nicht. Unser Datensatz kennt
 * vier Staffeln — der erste Bereich deckt drei davon ganz und die vierte
 * teilweise. Genau diese Teilung steht hier: je Staffel, wie viele Folgen des
 * Bereichs in ihr liegen und ob sie **ganz** darin liegt.
 *
 * Nur eine vollständig abgedeckte Staffel darf einen Befund für die ganze
 * Staffel bekommen. Bei einer angeschnittenen wäre „hat deutschen Ton" eine
 * Aussage über Folgen, die niemand geprüft hat.
 */
export function verteileAufStaffeln(
  bereich: { von: number; bis: number; dub: boolean },
  staffeln: Staffeleintrag[],
): Array<{ staffel: Staffeleintrag; von: number; bis: number; ganz: boolean; dub: boolean }> {
  const ergebnis: Array<{ staffel: Staffeleintrag; von: number; bis: number; ganz: boolean; dub: boolean }> = []
  let gezaehlt = 0
  for (const s of staffeln) {
    const erste = gezaehlt + 1
    const letzte = gezaehlt + s.folgen
    const von = Math.max(bereich.von, erste)
    const bis = Math.min(bereich.bis, letzte)
    if (von <= bis) {
      ergebnis.push({
        staffel: s,
        von: von - gezaehlt,
        bis: bis - gezaehlt,
        ganz: von === erste && bis === letzte,
        dub: bereich.dub,
      })
    }
    gezaehlt = letzte
  }
  return ergebnis
}

/** Eine Staffel, wie der Anbieter sie selbst meldet. */
export interface AnbieterStaffel {
  seq: number
  name: string
  folgen: number
  /** Die Nummer der ersten Folge — 1, wenn der Anbieter je Staffel neu zählt. */
  erste: number
}

/** Ergebnis der Zuordnung einer Anbieter-Staffelliste auf unsere Einträge. */
interface Zuordnung {
  paare: Array<{
    anbieter: AnbieterStaffel
    unser: Staffeleintrag
    /**
     * Alle unsere Titel, die in **dieser** Staffel des Anbieters liegen.
     *
     * Steht hier mehr als einer, entscheidet die Folgennummer, welcher gemeint
     * ist — dasselbe wie bei `zusammengefasst`, nur je Staffel statt für die
     * ganze Adresse. Gebraucht, seit die kumulative Verteilung auch dann greift,
     * wenn der Anbieter mehrere Staffeln führt.
     */
    teile?: Staffeleintrag[]
    /** Wie viele Folgen unseres einen Titels vor diesem Block des Anbieters liegen (Buch 2 von Avatar: 20). */
    versatz?: number
  }>
  /** Unsere Einträge, für die der Anbieter gar keine Staffel führt. */
  ohneEntsprechung: Staffeleintrag[]
  /**
   * Der Block des Anbieters umfasst **mehrere** unserer Einträge.
   *
   * Dann sagt das Paar nur, **welcher Block** gemeint ist — welcher unserer
   * Titel eine einzelne Folge bekommt, entscheidet erst ihre Nummer. Ohne
   * dieses Feld landeten alle 26 Folgen von „Tokyo Revengers" bei „Christmas
   * Showdown", der nur 13 hat (26.08.2026).
   */
  zusammengefasst?: Staffeleintrag[]
  /** Warum keine Zuordnung zustande kam — leer, wenn alles passt. */
  problem?: string
}

/** Bei einer Reihe aus drei Teilen wäre derselbe Abstand ein anderer Titel. */
export const MIN_FOLGEN = 5

/** Ein einzelner Titel ohne bekannte Folgenzahl trägt 0 oder `MAX_SAFE_INTEGER` (`staffelnDerAdresse`). */
const folgenzahlUnbekannt = (folgen: number): boolean => !folgen || folgen === Number.MAX_SAFE_INTEGER

/** Zählt der Anbieter über seine Staffeln durch (One Piece: 1, 62, 78), steht die Gesamtnummer schon in seiner Liste. */
function zaehltDurch(sortiert: AnbieterStaffel[]): boolean {
  let davor = 0
  return sortiert.every((a) => {
    const passt = a.erste === davor + 1
    davor += a.folgen
    return passt
  })
}

/**
 * **Ein Titel von uns, mehrere Blöcke beim Anbieter, Summe gleich: die Blöcke folgen aufeinander.**
 *
 * Netflix teilt „Avatar – Der Herr der Elemente" in drei Bücher zu 20, 20 und 21 Folgen; wir führen eine Serie mit 61.
 * Folge 1 von Buch 2 ist unsere Folge 21, nicht 1 (Daniel, 11.10.2026). Der Versatz ist die Summe der Blöcke davor.
 *
 * **Passt die Summe nicht, ist der Versatz unbekannt** (02.01.2027): Bis dahin ging die Nummer des Anbieters trotzdem an den Titel, und
 * Staffel 3 von Beat Bugs (26 Folgen) stand auf 1–26 statt 53–78. Den Versatz belegen dann nur noch Folgentitel (`titel-bloecke.ts`) oder die
 * einzelne Staffel (`staffel-abschnitt.ts`). Ohne beides steht fest, was `ohneVersatz` nennt. Ist unsere Folgenzahl unbekannt, gilt die
 * Gesamtnummer eines Anbieters, der durchzählt.
 */
function paareEinesTitels(sortiert: AnbieterStaffel[], unser: Staffeleintrag): Zuordnung {
  if (sortiert.length < 2) return { paare: sortiert.map((anbieter) => ({ anbieter, unser })), ohneEntsprechung: [] }
  const summe = sortiert.reduce((n, a) => n + a.folgen, 0)
  const unbekannt = folgenzahlUnbekannt(unser.folgen)
  if (unbekannt ? !zaehltDurch(sortiert) : Math.abs(summe - unser.folgen) > SUMMEN_TOLERANZ) {
    const wir = unbekannt ? 'unsere Folgenzahl ist unbekannt' : `wir ${unser.folgen}`
    return {
      paare: ohneVersatz(sortiert, unser).map((anbieter) => ({ anbieter, unser })),
      ohneEntsprechung: [],
      problem: `Der Anbieter führt ${sortiert.length} Staffeln mit zusammen ${summe} Folgen, ${wir}: Welche unserer Folgen gemeint sind, ist offen`,
    }
  }
  let davor = 0
  const paare = sortiert.map((anbieter) => {
    const versatz = davor
    davor += anbieter.folgen
    return { anbieter, unser, versatz }
  })
  return { paare, ohneEntsprechung: [] }
}

/**
 * Welche Staffeln des Anbieters beginnen sicher bei unserer Folge 1, obwohl die Summe nicht passt?
 *
 * - Hat genau eine so viele Folgen wie der Titel, ist er diese Staffel (Mission: Yozakura Family, Staffel 2 bei Disney+: 27 und 12, wir 12).
 * - Ist er länger, ist es Staffel 1 (Naruto Shippuden: 53, 59, 54 von 500). Nicht bei einem Cartoon: Seine Staffel 1 zählen wir selbst, und
 *   sie ist oft doppelt so lang (Peppa Wutz: 13 gegen 52 kurze Folgen).
 */
function ohneVersatz(sortiert: AnbieterStaffel[], unser: Staffeleintrag): AnbieterStaffel[] {
  const genau = sortiert.filter((a) => a.folgen === unser.folgen)
  const gleichLang = genau.length ? genau : sortiert.filter((a) => a.folgen >= MIN_FOLGEN && Math.abs(a.folgen - unser.folgen) <= SUMMEN_TOLERANZ)
  if (gleichLang.length) return gleichLang.length === 1 ? gleichLang : []
  const erste = sortiert[0]!
  return unser.id > 0 && erste.folgen < unser.folgen ? [erste] : []
}

/**
 * Die Staffelliste des Anbieters auf unsere Einträge legen.
 *
 * **Das schlägt jede Rechnung.** Bis zum 22.08.2026 rechnete `ordneFolgeZu` die
 * Folgennummer über die Staffelgrenzen hinweg um, weil Netflix bei Jujutsu
 * Kaisen durchzählt (bis 59). Bei Sword Art Online tut es das **nicht**: Die
 * gemeldete Liste ist `[{seq:1, folgen:25, erste:1}, {seq:2, folgen:24,
 * erste:1}]` — jede Staffel fängt wieder bei 1 an. Die Zählweise ist je Serie
 * verschieden, und geraten hätte hier eine Meldung an die falsche Staffel
 * geschrieben.
 *
 * Liegt die Liste vor, wird also nicht mehr gerechnet, sondern gelesen.
 *
 * **Die Folgenzahl ist die Kontrolle**, nicht bloß Beiwerk: Stimmt sie bei
 * einem Paar nicht überein, ist die Reihenfolge falsch, und dann wird gar
 * nichts zugeordnet. Ein falsch zugeordneter Befund sieht aus wie ein geprüfter.
 */
function ordneNachStaffellisteAbEins(
  anbieter: AnbieterStaffel[],
  unsere: Staffeleintrag[],
): Zuordnung {
  const sortiert = [...anbieter].sort((a, b) => a.seq - b.seq)

  const kumulativ = verteileKumulativ(sortiert, unsere)
  if (kumulativ) {
    return {
      paare: kumulativ.map(({ st, drin }) => ({
        anbieter: st,
        unser: drin[0]!,
        teile: drin.length > 1 ? drin : undefined,
      })),
      ohneEntsprechung: [],
    }
  }

  /**
   * Der Reihe nach paaren geht nur in **einer** Richtung.
   *
   * Führt der Anbieter **weniger** Staffeln als wir, sind seine die ersten
   * unserer Reihe: Netflix zeigt von Sword Art Online zwei Staffeln (25 und 24
   * Folgen), unsere ersten beiden haben genau diese Zahlen, die übrigen zwei
   * laufen dort nicht. Paaren von vorn ist richtig.
   *
   * Führt er **mehr**, stimmt die Reihenfolge nicht mehr. Bei „My Hero
   * Academia" führt Netflix sieben Staffeln, an unserer Adresse hängen nur zwei
   * Einträge — Staffel 1 und Staffel **6**, weil für die vier dazwischen nie
   * jemand einen Verweis eingetragen hat. Von vorn gepaart
   * würde Netflix' zweite Staffel mit unserer sechsten verheiratet; beide haben
   * 25 Folgen, und die Folgenzahl-Kontrolle merkt nichts davon.
   *
   * Dann wird gar nicht gepaart. Die fehlenden Verweise sind das eigentliche
   * Ergebnis — sie stehen im Problemtext und gehören von Hand ergänzt.
   */
  const einzige = eineStaffelGegenMehrere(sortiert, unsere)
  if (einzige) return einzige

  if (unsere.length === 1) return paareEinesTitels(sortiert, unsere[0]!)

  if (sortiert.length > unsere.length) {
    return {
      paare: [],
      ohneEntsprechung: [],
      problem:
        `Der Anbieter führt ${sortiert.length} Staffel(n), unser Datensatz nur ${unsere.length} an dieser Adresse — ` +
        `uns fehlen Verweise, und ohne sie ist keine Zuordnung sicher`,
    }
  }

  return entscheideNachReihe(sortiert, unsere)
}

/** Position gegen Position paaren und entscheiden, ob die Reihe eine Zuordnung trägt. */
function entscheideNachReihe(sortiert: AnbieterStaffel[], unsere: Staffeleintrag[]): Zuordnung {
  const { paare, abweichungen } = paareNachReihe(sortiert, unsere)

  /**
   * Eine einzelne Abweichung kippt die Reihenfolge nicht — mehrere schon.
   *
   * Bei „My Hero Academia" meldet Netflix 13, 25, 25, 25, 25, 25, 25; unsere
   * sieben Staffeln haben 13, 25, 25, 25, 25, 25, **21**. Sechs Zahlen in Folge
   * treffen exakt — dass die siebte abweicht, liegt an unterschiedlicher
   * Zählung (Netflix rechnet dort Folgen mit, die AniList nicht führt), nicht
   * an einer falschen Reihenfolge.
   *
   * Weichen dagegen **zwei oder mehr** ab, ist die Reihe verschoben, und dann
   * wird gar nichts zugeordnet: Ein falsch zugeordneter Befund sieht aus wie
   * ein geprüfter.
   *
   * **Und die Nachsicht braucht Rückhalt.** Bei einer einzigen Staffel, deren
   * Zahl nicht stimmt, bestätigt nichts die Reihenfolge — dann ist die
   * Abweichung nicht die Ausnahme, sondern der ganze Befund. Erst ab zwei
   * exakten Treffern trägt die Reihe eine Ausnahme.
   */
  const exakt = paare.length - abweichungen.length
  if (abweichungen.length > 1 || (abweichungen.length === 1 && exakt < 2)) {
    return zusammenfassungNachSumme(sortiert, unsere, exakt) ?? { paare: [], ohneEntsprechung: [], problem: abweichungen.join('; ') }
  }
  return {
    paare,
    ohneEntsprechung: unsere.slice(sortiert.length),
    problem: abweichungen[0],
  }
}

/**
 * **Der Anbieter zählt lückenlos — dann ist die Verteilung Arithmetik.**
 *
 * Daniel am 10.09.2026 an „Haikyu!! Lev ist hier!": Die OVA liegt bei Netflix
 * als **Staffel 1, Folge 26** — sie ist dort keine eigene Staffel, sondern
 * hängt am Ende der Staffel, zu der sie gehört. Dasselbe bei den drei anderen
 * Haikyu!!-Nebenausgaben, bei „Hi Score Girl: Extra Stage" (S1 E13–15) und bei
 * „Dorohedoro: Teuflische Anekdoten" (S1 E13).
 *
 * Die Paarung danach läuft Position gegen Position und prüft die
 * Folgenzahlen nur auf „Abstand höchstens 3". Bei Haikyu!! passte **keine**
 * Position (25↔26, 25↔26, 10↔11, 13↔27); drei fast-Treffer deckten die
 * vierte Abweichung, und der überzählige fünfte Eintrag bekam ein
 * `available: false` — obwohl er in Staffel 4 steckt (27 = 13 + 2 + 12).
 *
 * Hier wird stattdessen aufgefüllt: unsere Titel der Reihe nach in die
 * Staffeln des Anbieters. Geht **jede** Staffel exakt auf und bleibt keiner
 * übrig, ist die Zuordnung belegt — und zwar besser als jede Paarung, denn
 * sie erklärt jede einzelne Folge.
 *
 * **Nur bei exaktem Aufgehen.** Ein Titel, der über eine Staffelgrenze
 * hinausragt, bricht die Rechnung ab; dann bleibt es beim bisherigen Weg.
 */
function verteileKumulativ(
  sortiert: AnbieterStaffel[],
  unsere: Staffeleintrag[],
): Array<{ st: AnbieterStaffel; drin: Staffeleintrag[] }> | null {
  if (!sortiert.length || unsere.length <= sortiert.length) return null
  const raus: Array<{ st: AnbieterStaffel; drin: Staffeleintrag[] }> = []
  let i = 0
  for (const st of sortiert) {
    const drin: Staffeleintrag[] = []
    let summe = 0
    while (i < unsere.length && summe < st.folgen) {
      const u = unsere[i]!
      if (!u.folgen || summe + u.folgen > st.folgen) break
      drin.push(u)
      summe += u.folgen
      i++
    }
    if (summe !== st.folgen || !drin.length) return null
    raus.push({ st, drin })
  }
  return i === unsere.length ? raus : null
}

/**
 * Führt der Anbieter **eine** Staffel und wir mehrere, entscheidet die Summe.
 *
 * Netflix zeigt BAKI-DOU als eine Staffel mit 25 Folgen, AniList als zwei mit
 * 13 und 12 — zusammen genau 25. Dann ist klar, dass es
 * dieselbe Sache ist, nur anders geschnitten. Alles gehört zur ersten unserer
 * Staffeln; wo genau die Grenze liegt, sagt die Folgennummer der Meldung.
 */
function eineStaffelGegenMehrere(sortiert: AnbieterStaffel[], unsere: Staffeleintrag[]): Zuordnung | null {
  if (sortiert.length !== 1 || unsere.length <= 1) return null
  const summe = unsere.reduce((n, u) => n + u.folgen, 0)
  if (Math.abs(summe - sortiert[0]!.folgen) > 3) return null
  return {
    paare: [{ anbieter: sortiert[0]!, unser: unsere[0]! }],
    ohneEntsprechung: [],
    zusammengefasst: unsere,
  }
}

/** Position gegen Position paaren und die Folgenzahlen abgleichen; Abweichungen als Texte. */
function paareNachReihe(
  sortiert: AnbieterStaffel[],
  unsere: Staffeleintrag[],
): { paare: Array<{ anbieter: AnbieterStaffel; unser: Staffeleintrag }>; abweichungen: string[] } {
  const paare: Array<{ anbieter: AnbieterStaffel; unser: Staffeleintrag }> = []
  const abweichungen: string[] = []
  for (let i = 0; i < sortiert.length; i++) {
    const a = sortiert[i]!
    const u = unsere[i]!
    /**
     * Ein paar Folgen Unterschied sind keine Abweichung, sondern OVAs.
     *
     * Der Anbieter rechnet Specials und Bonusfolgen der Staffel zu, AniList
     * führt sie getrennt: KONOSUBA hat bei Netflix 11, 11 und 13 Folgen, bei
     * uns 10, 10 und 11 — jedes Mal genau die eine OVA am Ende (22.08.2026).
     * Bei drei solchen Differenzen verweigerte sich die Zuordnung, obwohl sie
     * offensichtlich richtig war.
     *
     * Drei Folgen Spielraum, und nur bei Staffeln ab fünf Folgen: Bei einer
     * Reihe mit drei Teilen wäre derselbe Abstand ein völlig anderer Titel.
     */
    const abstand = Math.abs(a.folgen - u.folgen)
    const kleinereZahl = Math.min(a.folgen, u.folgen)
    if (abstand > 0 && (abstand > SUMMEN_TOLERANZ || kleinereZahl < MIN_FOLGEN)) {
      abweichungen.push(`Staffel ${a.seq}: Anbieter ${a.folgen} Folgen, wir ${u.folgen} (${u.titel})`)
    }
    paare.push({ anbieter: a, unser: u })
  }
  return { paare, abweichungen }
}

/**
 * **Bevor aufgegeben wird: Passt eine seiner Staffeln auf unsere Summe?**
 *
 * Disney+ zeigt „Tokyo Revengers" unter einer Adresse mit zwei Staffeln, 24
 * und 26 Folgen. Unser Bestand führt dort nur die zweite, aufgeteilt in
 * „Christmas Showdown" und „Tenjiku Arc" mit je 13 — zusammen genau 26. Die
 * erste hängt bei uns an einer anderen Adresse.
 *
 * Der Reihe nach gepaart trifft unsere 13 auf seine 24, beide Zahlen weichen
 * ab, und 50 Meldungen blieben liegen (26.08.2026). Über die Summe ist der
 * Fall dagegen eindeutig.
 *
 * **Nur bei genau einem Kandidaten**, und nur wenn unsere Staffeln zusammen
 * wirklich eine seiner ergeben. Führt er zwei mit derselben Zahl, ist nicht
 * zu entscheiden, welche gemeint ist — dann bleibt es beim Aufgeben (`null`).
 */
function zusammenfassungNachSumme(sortiert: AnbieterStaffel[], unsere: Staffeleintrag[], exakt: number): Zuordnung | null {
  const summe = unsere.reduce((n, u) => n + u.folgen, 0)
  /*
    Erst exakt, dann mit Spielraum. Bei Tokyo Revengers ergeben unsere
    13 + 13 genau 26 — und der Nachbarblock hat 24, liegt also ebenfalls in
    der Drei-Folgen-Toleranz. Wer gleich mit Spielraum sucht, findet zwei
    Kandidaten und gibt auf, obwohl einer exakt trifft.
  */
  const genau = sortiert.filter((a) => a.folgen === summe)
  const passende = genau.length ? genau : sortiert.filter((a) => Math.abs(summe - a.folgen) <= 3)
  /*
    **Nur wenn keine einzelne Staffel passt.**

    Trifft schon eine der Reihe nach exakt, ist die Reihenfolge im Kern
    richtig, und die eine Abweichung ist der Befund — nicht ein Hinweis auf
    eine andere Aufteilung. Der Fall steht als Zusicherung in check-logic:
    Anbieter [13, 25] gegen unsere [13, 12] ordnet nichts zu, obwohl 13+12
    seine 25 ergeben. Die 13 passt bereits.

    Bei Tokyo Revengers passt dagegen keine einzelne: 13 gegen 24, 13 gegen
    26. Erst dann ist die Summe die bessere Erklärung.
  */
  if (passende.length !== 1 || unsere.length <= 1 || exakt !== 0) return null
  return {
    paare: [{ anbieter: passende[0]!, unser: unsere[0]! }],
    ohneEntsprechung: [],
    zusammengefasst: unsere,
    problem: `Zusammengefasst: ${unsere.length} Einträge (${summe} Folgen) entsprechen Staffel ${passende[0]!.seq} des Anbieters (${passende[0]!.folgen})`,
  }
}

/**
 * Die Staffelliste auf unsere Einträge legen (Beschreibung bei `ordneNachStaffellisteAbEins`), nur wenn sie bei Staffel 1 beginnt.
 * Beginnt sie später (Beyblade X: nur Netflix-Staffel 2, 49 Folgen), fehlen uns die Vorstaffeln; die Paarung
 * Position gegen Position hielte Staffel 2 für unsere erste und schriebe Netflix-Nummern als unsere.
 */
export function ordneNachStaffelliste(anbieter: AnbieterStaffel[], unsere: Staffeleintrag[]): ReturnType<typeof ordneNachStaffellisteAbEins> {
  const erste = Math.min(...anbieter.map((a) => a.seq))
  if (anbieter.length && erste !== 1) {
    return { paare: [], ohneEntsprechung: [], problem: `Die Liste des Anbieters beginnt bei Staffel ${erste}: die Folgen davor sind unbekannt` }
  }
  return ordneNachStaffellisteAbEins(anbieter, unsere)
}

/**
 * Eine gemeldete Folge auf unseren Eintrag bringen — der ganze Weg auf einmal.
 *
 * Kennt der Anbieter seine Staffeln, entscheidet seine Liste. Sonst bleibt die
 * Umrechnung über die Folgenzahlen, und die trägt nur, wo durchgezählt wird.
 */
export function ordneMeldungZu(
  meldung: { folge: number; staffel?: number | null },
  unsere: Staffeleintrag[],
  anbieter?: AnbieterStaffel[],
): { staffel: Staffeleintrag; folgeInStaffel: number } | null {
  if (anbieter?.length && meldung.staffel) {
    const { paare, zusammengefasst } = ordneNachStaffelliste(anbieter, unsere)
    const paar = paare.find((p) => p.anbieter.seq === meldung.staffel)
    if (!paar) return null
    /*
      Fasst der Block mehrere unserer Einträge zusammen, entscheidet die
      Folgennummer, welcher gemeint ist: Bei „Tokyo Revengers" gehören die
      Folgen 1–13 zu „Christmas Showdown", 14–26 zu „Tenjiku Arc".
    */
    /*
      **Die Teile dieser Staffel schlagen die Zusammenfassung der Adresse.**

      `zusammengefasst` gilt für alle Staffeln gemeinsam — das trägt nur, wo der
      Anbieter eine einzige führt. `teile` sagt es je Staffel, und genau das
      braucht „Haikyu!!": Folge 26 der Staffel 1 ist die OVA, Folge 26 der
      Staffel 2 das Special.
    */
    if (paar.teile && paar.teile.length > 1) {
      const inBlock = meldung.folge - paar.anbieter.erste + 1
      if (inBlock < 1 || inBlock > paar.anbieter.folgen) return null
      const treffer = ordneFolgeZu(inBlock, paar.teile)
      return treffer ? { staffel: treffer.staffel, folgeInStaffel: treffer.folgeInStaffel } : null
    }
    if (zusammengefasst && zusammengefasst.length > 1) {
      const inBlock = meldung.folge - paar.anbieter.erste + 1
      if (inBlock < 1 || inBlock > paar.anbieter.folgen) return null
      const treffer = ordneFolgeZu(inBlock, zusammengefasst)
      return treffer ? { staffel: treffer.staffel, folgeInStaffel: treffer.folgeInStaffel } : null
    }
    // `erste` sagt, wo die Zählung dieser Staffel beginnt — bei 1, wenn der
    // Anbieter je Staffel neu zählt, sonst beim Fortlauf.
    const inStaffel = meldung.folge - paar.anbieter.erste + 1
    // Gegen die Folgenzahl des **Anbieters** geprüft, nicht gegen unsere: Wie
    // viele Folgen seine Staffel hat, weiß er besser. Bei My Hero Academia
    // zählt Netflix in Staffel 7 fünfundzwanzig Folgen, AniList einundzwanzig —
    // Daniels Folge 170 ist dort die 25. und läge außerhalb unserer Zählung.
    if (inStaffel < 1 || inStaffel > paar.anbieter.folgen) return null
    return { staffel: paar.unser, folgeInStaffel: inStaffel + (paar.versatz ?? 0) }
  }
  const ergebnis = ordneFolgeZu(meldung.folge, unsere)
  return ergebnis ? { staffel: ergebnis.staffel, folgeInStaffel: ergebnis.folgeInStaffel } : null
}
