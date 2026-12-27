import { leseZugeordnet, adresseFremdBelegt, adresseVerneint } from '../lib/prime-meldung-riegel.ts'
import { type PlatformId, type Title } from '../../shared/types.ts'
import { dubKey, adressGleich, adressKern, type DubCheck } from '../lib/dub-confirmed.ts'
import { germanizeUrl } from '../../shared/mappings-anbieter.ts'
import { amazonAdresseRichten, amazonTitelAdresse } from '../lib/amazon-adresse.ts'
import { kanalAdresseGemerkt, kanalSeiteOhneAussage, kanalWissen } from '../lib/kanal-wissen.ts'
import { aboKennungen } from '../lib/kanal-namen.ts'
import { belegSeitenKern, rohDeutsch } from '../lib/kanal-titel.ts'
import { istSchwaechereSchwester } from '../lib/staerkste-seite.ts'
import { baueSeitenUrteil } from '../lib/prime-gelesene-seite.ts'
import type { GtiBelegt } from '../lib/prime-gleiche-gti.ts'
import { log, readJson } from '../lib/util.ts'

/**
 * **Was Daniel bei Prime gemeldet hat, wird zum Verweis.**
 *
 * `fetch-rohfolgen.ts` legt die gemeldeten Folgen über unsere Zählung und
 * schreibt das Ergebnis nach `data/prime-zugeordnet.json`. Diese Datei las
 * bis zum 29.08.2026 **niemand** — die ganze Kette von der Erweiterung über
 * den Briefkasten bis zur Zuordnung endete in einer Datei, die nirgends
 * ankam. Der Fund kam aus der ersten echten Messung mit `titel_id`: Zwei
 * Adressen waren sauber zugeordnet, und im Datensatz änderte sich nichts.
 *
 * Zwei Dinge entstehen daraus:
 *
 * - **Die Sprachangabe.** Nennt irgendeine gemeldete Folge „Deutsch", ist
 *   `dub: true` belegt — von einer angemeldeten Sitzung an der Seite selbst,
 *   also der stärkste Beleg, den dieses Projekt kennt.
 * - **Die Adresse.** Gemeldet wird oft von einer **Suchadresse**; die Meldung
 *   bringt die ASIN der Seite mit, auf der Daniel tatsächlich war. Daraus
 *   wird eine echte Titelseite, und die nächste Prüfung beginnt nicht wieder
 *   bei der Suche.
 *
 * **Ein Handbeleg schlägt das trotzdem.** Er ist dieselbe Quelle, nur
 * ausdrücklich eingetragen — und er kann ein Nein enthalten, das eine
 * automatische Ergänzung nicht überschreiben darf (CLAUDE.md, „ein Titel ohne
 * Verweis ist nicht dasselbe wie ein Titel ohne geprüften Verweis").
 */
interface PrimeMeldung {
  titleId: number
  asin: string | null
  /** Die gemeldete Seite (Migration 030), wenn die Rohfolgen sie tragen. */
  seite?: string | null
  /* Wer gemeldet hat. */
  plattform: string
  folgen: { unsere: number | null; sprachen: string[] }[]
}

interface PrimeMeldungenKontext {
  titles: Map<number, Title>
  checks: Map<string, DubCheck>
  alleChecks: DubCheck[]
  lautPruefungTot: (url: string) => boolean
  checksJePlattform: Map<string, DubCheck[]>
}

type MeldungsKontext = PrimeMeldungenKontext & { giltDerSeite: ReturnType<typeof baueSeitenUrteil> }

/** Was ein Lauf verbucht hat; `verarbeiteMeldung` und seine Helfer erhöhen die Felder. */
interface PrimeMeldungenZaehler {
  ausRoh: number
  adressen: number
  /** Meldungen, die einen dritten Prime-Verweis angelegt hätten — siehe `legeVerweisAn`. */
  uebersprungen: number
  /** Zuordnungen, deren Adresse ein Handbeleg einem anderen Titel zuschreibt. */
  fremdeAdresse: number
}

export function uebernehmePrimeMeldungen(kontext: PrimeMeldungenKontext) {
  const meldungen = leseZugeordnet<PrimeMeldung>()
  const zaehler: PrimeMeldungenZaehler = { ausRoh: 0, adressen: 0, uebersprungen: 0, fremdeAdresse: 0 }
  const giltDerSeite = baueSeitenUrteil(meldungen, kanalWissen(kontext.alleChecks), readJson<GtiBelegt>('data/amazon-gti-belegt.json', {}))
  const mitUrteil = { ...kontext, giltDerSeite }
  for (const [schluessel, eintrag] of Object.entries(meldungen)) {
    verarbeiteMeldung(mitUrteil, schluessel, eintrag, zaehler)
  }
  meldeZaehler(zaehler)
}

function meldeZaehler({ ausRoh, adressen, uebersprungen, fremdeAdresse }: PrimeMeldungenZaehler): void {
  if (ausRoh || adressen) {
    log(`${ausRoh} Prime-Verweise aus Daniels Meldungen belegt, ${adressen} Suchadresse(n) durch die Titelseite ersetzt`)
  }
  if (uebersprungen) {
    log(`${uebersprungen} Meldung(en) haetten einen dritten Prime-Verweis angelegt — uebersprungen`)
  }
  if (fremdeAdresse) log(`${fremdeAdresse} Zuordnung(en) übersprungen: die Adresse gehört laut Handbeleg einem anderen Titel`)
}

function verarbeiteMeldung(
  { titles, checks, alleChecks, lautPruefungTot, checksJePlattform, giltDerSeite }: MeldungsKontext,
  schluessel: string,
  eintrag: PrimeMeldung,
  zaehler: PrimeMeldungenZaehler,
): void {
  const title = titles.get(eintrag.titleId)
  if (!title) return
  /*
    **Ein Handbeleg gilt seiner Adresse, nicht der ganzen Plattform.**

    Der Riegel stand hier als `checks.has(<titel>|primevideo)` — `checks`
    hält je Titel und Anbieter den letzten Beleg, also sperrte
    eine geprüfte Ausgabe jede Meldung zur zweiten. Genau den Fall
    beschreibt der Kommentar unten seit dem 30.08.2026: „My First
    Girlfriend is a Gal" läuft bei Prime als Kauftitel mit elf Folgen (KAZÉ,
    FSK 16, deutsch) **und** über den Crunchyroll-Kanal mit zehn (FSK 18).
    Daniel hatte den Kanal-Titel am 30.08. geprüft; seine Meldung zum
    Kauftitel vom 01.09. lief deshalb ins Leere und lag am 05.09.2026 noch
    unverwertet im Briefkasten.

    **Was der Riegel schützen soll, bleibt geschützt:** Ein letzter Beleg **ohne**
    Adresse ist eine Aussage über den Anbieter — er sperrt weiter alles; ein früherer
    Nein ohne Adresse sperrt nichts (wie `check:handbelege`, Fall 900010 im Check).
    Einer **mit** Adresse sperrt genau diese Adresse. Ein Nein zur einen
    Ausgabe ist kein Nein zur anderen; sie haben verschiedene Verlage,
    verschiedene Preise und verschiedene Tonspuren.
  */
  /*
    **Der Verweis gehört dem Anbieter, der gemeldet hat.**

    Hier stand dreimal `'primevideo'` fest verdrahtet — aus der Zeit, als nur
    Prime Rohfolgen meldete. Netflix und Disney+ gehen dieselbe Route
    (seit 16.10.2026 erkennt `rohDeutsch` auch ihre Sprachformen), sonst wäre
    daraus ein Prime-Verweis auf eine Netflix-Adresse geworden.

    Alles Amazon-Eigene bleibt an Prime gebunden: die Seite aus der ASIN und
    der Rückfall auf eine vorhandene Suchadresse. Bei den übrigen Anbietern
    ist die gemeldete Adresse die Seite, und eine Suchadresse gibt es dort
    nicht.
  */
  const plattform = eintrag.plattform as PlatformId
  const beleg = checks.get(dubKey(eintrag.titleId, plattform))
  const gemeldeteAdresse = schluessel.split('#')[0]!
  let seite = gemeldeteSeite(plattform, gemeldeteAdresse, eintrag.asin)
  if (!fehltKanalWeg(title, alleChecks, beleg, eintrag, seite) && handbelegSperrt(alleChecks, beleg, eintrag, plattform, seite)) return
  const gewaehlt = waehleSeite(alleChecks, eintrag, plattform, seite)
  if (gewaehlt === 'fremd') {
    zaehler.fremdeAdresse++
    return
  }
  seite = gewaehlt
  const deutsch = rohDeutsch(eintrag.folgen, eintrag.titleId, plattform === 'primevideo' ? { seite: eintrag.seite, url: gemeldeteAdresse } : null, kanalWissen(alleChecks))
  if (deutsch === undefined) return
  /* Der Weg bleibt auch ohne Häkchen: Die Adresse ist gemeldet, nur ihre Sprache ist offen. */
  const belegt = deutsch && giltDerSeite(eintrag, seite)
  if (adresseAusgeschieden({ alleChecks, lautPruefungTot }, eintrag.titleId, plattform, seite)) return
  if (deutsch && plattform === 'primevideo' && !istTitelseite(gemeldeteAdresse)) seite = seiteStattFolge({ alleChecks, lautPruefungTot }, title, eintrag, seite)
  const da = findeVorhandenenVerweis(title, plattform, seite)
  if (da) {
    ergaenzeVerweis(da, belegt, seite, zaehler)
  } else if (seite && !folgeDerKanalSeite(title, alleChecks, eintrag, { gemeldeteAdresse, seite })) {
    legeVerweisAn({ title, plattform, seite, belegt, belegeDerPlattform: checksJePlattform.get(dubKey(eintrag.titleId, plattform)) ?? [] }, zaehler)
  }
}

/**
 * Kein Schreibzweig für eine Adresse, die irgendein Handbeleg verneint — `checks` kennt je Titel nur den letzten (Date A Live, 19.10.2026) —
 * oder die die Linkprüfung als tot kennt (17.09.2026), weder als neuer Weg noch als Ersatz einer Suchadresse (Fairy Tail, 05.11.2026).
 */
function adresseAusgeschieden({ alleChecks, lautPruefungTot }: Pick<PrimeMeldungenKontext, 'alleChecks' | 'lautPruefungTot'>, titleId: number, plattform: PlatformId, adresse: string | null): boolean {
  return adresseVerneint(alleChecks, titleId, plattform, adresse) || (adresse !== null && lautPruefungTot(adresse))
}

/**
 * Ausnahme vom Riegel: die am Titel fehlende Kanal-Seite, deren Beleg keine Sprachaussage trägt (25.12.2026).
 *
 * Ein solcher Beleg beantwortet nichts und legt neben einem anderen Prime-Weg auch keinen an. Sperrte er seine Seite, hing der Weg daran,
 * welcher Beleg zufällig der letzte war (Monster Rancher 13201: ohne den Fehlbeleg an B0CVLG57S5 fiel die eigene Seite B0CVKVFXYC heraus).
 * Die Meldung von genau dieser Seite legt ihn an, ohne Häkchen: `rohDeutsch` verneint die Kanal-Seite.
 */
function fehltKanalWeg(title: Title, alleChecks: DubCheck[], beleg: DubCheck | undefined, eintrag: PrimeMeldung, seite: string | null): boolean {
  if (!eintrag.seite || !seite || (beleg && !beleg.url)) return false
  if (!adressGleich(seite, amazonTitelAdresse(eintrag.seite)) || title.streams.some((s) => adressGleich(s.url, seite))) return false
  return kanalSeiteOhneAussage(alleChecks, eintrag.titleId, seite)
}

/** Der Riegel aus `verarbeiteMeldung`: Hat der letzte Handbeleg (oder die Kanal-Merkliste) diese Seite schon beantwortet? */
function handbelegSperrt(alleChecks: DubCheck[], beleg: DubCheck | undefined, eintrag: PrimeMeldung, plattform: PlatformId, seite: string | null): boolean {
  return beleg ? !beleg.url || adressGleich(beleg.url, seite ?? undefined) : kanalAdresseGemerkt(alleChecks, eintrag.titleId, plattform, seite)
}

/** Ist die aufgerufene Adresse selbst eine Titelseite, keine Suche und keine gti-Adresse? */
const istTitelseite = (adresse: string): boolean => /amazon\.[a-z.]+\/(?:dp|gp\/video\/detail)\//i.test(adresse)

/*
  **Die gemeldete Adresse ist die Seite — die ASIN je Zeile ist die Folge.**

  Der Schlüssel dieser Ablage trägt `url#asin`; `url` ist die Seite, auf
  der Daniel stand. `eintrag.asin` stammt dagegen aus der ersten Zeile der
  Gruppe, und bei einer Folgenliste gehört sie der **ersten Folge**: Die
  Meldung zu `dp/B0GPD4GNLL` (My First Girlfriend Is a Gal, Kauftitel)
  führte elf Zeilen mit elf verschiedenen ASINs, die erste `B0GSSL7BMZ`.
  Ein Verweis darauf führt auf eine einzelne Folge statt auf den Titel.

  Die ASIN bleibt der erste Anhalt für Meldungen von einer **Suche** oder
  gti-Adresse; kennt die Meldung die gelesene Seite, tritt sie danach an
  ihre Stelle (`seiteStattFolge`).
*/
function gemeldeteSeite(plattform: PlatformId, gemeldeteAdresse: string, asin: string | null): string | null {
  return plattform !== 'primevideo'
    ? germanizeUrl(plattform, gemeldeteAdresse)
    : istTitelseite(gemeldeteAdresse)
      ? amazonAdresseRichten(gemeldeteAdresse)
      : asin
        ? amazonTitelAdresse(asin)
        : null
}

/** Eine vollständige Seitenkennung: ASIN (10 Zeichen) oder lange Kennung (26). Die Meldung kürzt längere Angaben ab (`amzn1.dv.gti.…`, 40 Zeichen). */
const SEITENKENNUNG = /^(?:[A-Z0-9]{10}|[A-Z0-9]{26})$/

/**
 * **Meldung von der Suche oder einer gti-Adresse: der Weg zeigt auf die gelesene Seite, nicht auf die erste Folge** (26.12.2026).
 *
 * Beide gehören zu derselben Folgenliste, also zur selben Staffel; gelesen und belegt ist aber die Seite, und ist sie schon ein Weg des
 * Titels, war die erste Folge ein zweiter Weg zum selben Angebot (Sankarea 11499, Jujutsu Kaisen Staffel 3 172463). Die Riegel davor gelten
 * weiter der ersten Folge: Diese Regel legt keinen Weg an, den es ohne sie nicht gäbe.
 *
 * Es bleibt bei der ersten Folge, wo die Seite nicht taugt: Kennung unvollständig, laut Handbeleg (auch) die Seite eines anderen Titels
 * (Attack on Titan Staffel 3, zwei Teile auf B0HLSJNZNQ), verneint oder tot; ebenso, wo die Seite schon als Bezugsweg dasteht, der den Kanal
 * nennt und neben einem gleichen Weg entfiele („Amazon Prime (Crunchyroll)“, Ikki Tousen 1956). Eine Kanal-Seite ohne zweite Quelle kommt hier nicht an
 * (`deutsch` ist dort `false`): Ihr Deutsch belegt nichts, der Titel verlöre es mit dem Wechsel (Haikyu!! 153658).
 */
function seiteStattFolge(kontext: Pick<PrimeMeldungenKontext, 'alleChecks' | 'lautPruefungTot'>, title: Title, eintrag: PrimeMeldung, folge: string | null): string | null {
  if (!folge || !eintrag.seite || !SEITENKENNUNG.test(eintrag.seite)) return folge
  const gelesen = amazonTitelAdresse(eintrag.seite)
  const fremd = adresseFremdBelegt(kanalWissen(kontext.alleChecks), title.id, 'primevideo', gelesen)
  const bezugsweg = title.watchLinks?.some((w) => adressGleich(w.url, gelesen))
  return fremd || bezugsweg || adresseAusgeschieden(kontext, title.id, 'primevideo', gelesen) ? folge : gelesen
}

/** Was jeder mit Prime sieht, ohne einen Kanal dazuzubuchen. */
const OHNE_KANAL = new Set(['prime', 'fvod'])

/** Führt die Seite laut Notiz den Titel nur im Abo eines Zusatzkanals, weder im Prime-Abo noch zum Kauf? Ohne beide Angaben ist es nicht gewusst. */
function nurImKanalAbo(note: string | undefined): boolean {
  const abos = aboKennungen(note)
  return abos.length > 0 && !abos.some((a) => OHNE_KANAL.has(a)) && /zugang=abo(?!_)/.test(note ?? '')
}

/**
 * **Die erste Folge einer reinen Kanal-Seite ist kein zweites Angebot** (27.12.2026, The Detective Is Already Dead Staffel 2, 152677).
 *
 * Kommt die Meldung von der Suche oder einer gti-Adresse und steht die gelesene Seite (oder die aufgerufene Adresse) schon am Titel, wäre ein Weg
 * auf die erste Folge derselbe noch einmal, nur ohne Kanalnamen: Die Pille verspräche den Titel im Prime-Abo. Ist die Seite auch zu kaufen
 * (`zugang=abo_und_kauf`), bleibt der zweite Weg: Er steht für den Kauf. Zeigt der neue Weg auf die gelesene Seite selbst, trägt er ihre Kanäle
 * und bleibt auch (To Love-Ru: Trouble 3455).
 */
function folgeDerKanalSeite(title: Title, alleChecks: DubCheck[], eintrag: PrimeMeldung, { gemeldeteAdresse, seite }: { gemeldeteAdresse: string; seite: string }): boolean {
  if (!eintrag.seite || istTitelseite(gemeldeteAdresse)) return false
  const gelesen = amazonTitelAdresse(eintrag.seite)
  if (adressGleich(seite, gelesen)) return false
  if (!title.streams.some((s) => adressGleich(s.url, gelesen) || adressGleich(s.url, gemeldeteAdresse))) return false
  const belege = alleChecks.filter((c) => c.anilistId === title.id && belegSeitenKern(c) === adressKern(gelesen))
  return belege.length > 0 && belege.every((c) => nurImKanalAbo(c.note))
}

/**
 * **Gehört die Adresse laut Handbeleg einem anderen Titel, gilt die Meldung nicht ihr.**
 *
 * Rohfolgen tragen die Adresse der Prüfliste, nicht die der Seite, auf der
 * gemeldet wurde (die ASIN hier ist die der ersten Folge). Nach einem
 * Staffelwechsel landete so die deutsche Staffel 2 von „Vinland Saga"
 * unter `B0C55SJB1W` — der Seite von Staffel 1, die laut Meldung vom
 * 17.09.2026 nur japanischen Ton hat. Im Panel stand „24 Fg. 🇩🇪 ✓" an
 * einer Seite ohne Deutsch. Gemessen: sieben Zuordnungen widersprechen so
 * einem Handbeleg. Übersprungen statt umgebogen — welche Seite die
 * richtige ist, sagt die Rohfolge nicht.
 */
function waehleSeite(alleChecks: DubCheck[], eintrag: PrimeMeldung, plattform: PlatformId, gemeldet: string | null): string | null | 'fremd' {
  const fremdBelegt = (adresse: string | null): boolean => adresseFremdBelegt(kanalWissen(alleChecks), eintrag.titleId, plattform, adresse)
  let seite = gemeldet
  /* Seit Migration 030 kennt die Rohfolge die gemeldete Seite — dann gilt die Meldung ihr. */
  if (fremdBelegt(seite) && plattform === 'primevideo' && eintrag.seite) {
    seite = amazonTitelAdresse(eintrag.seite)
  }
  return fremdBelegt(seite) ? 'fremd' : seite
}

/**
 * **Zwei Ausgaben desselben Titels sind zwei Wege, keine Dublette.**
 *
 * Prime führt „My First Girlfriend is a Gal" als Kauftitel mit 11 Folgen
 * und FSK 16 — die KAZÉ-Fassung samt OVA, mit deutscher Synchro — und
 * über den Crunchyroll-Kanal mit 10 Folgen und FSK 18, mit völlig anderen
 * Folgentiteln, weil zwei Verlage unabhängig übersetzt haben (Daniel,
 * 30.08.2026, mit Bildern; Verlagsangaben bei Anime2You und
 * AnimeNachrichten nachgeschlagen).
 *
 * Bis hierher nahm der Bau je Titel **einen** Prime-Verweis, und die
 * zweite Meldung überschrieb die erste. Für einen Besucher sind es aber
 * zwei Angebote mit verschiedenem Inhalt und verschiedenem Preis — genau
 * die Frage, für die er die Seite aufruft.
 *
 * Gesucht wird deshalb nach **dieser** Adresse. Nur wenn es sie noch nicht
 * gibt, greift der Rückfall auf einen vorhandenen Prime-Verweis mit
 * Suchadresse: Der ist keine eigene Ausgabe, sondern eine offene Frage,
 * und wird von der Titelseite abgelöst.
 *
 * Die Oberfläche trennt beide schon: Sie gruppiert nach Zugangsart, also
 * steht der Kauftitel unter „Kaufen oder leihen" und der Kanal-Titel unter
 * „Im Abo".
 */
function findeVorhandenenVerweis(title: Title, plattform: PlatformId, seite: string | null): Title['streams'][number] | undefined {
  return (
    (seite ? title.streams.find((x) => x.platform === plattform && germanizeUrl(plattform, x.url) === seite) : null) ??
    (plattform === 'primevideo'
      ? title.streams.find((x) => x.platform === 'primevideo' && /amazon\.[a-z.]+\/s\?/i.test(x.url))
      : undefined)
  )
}

function ergaenzeVerweis(da: Title['streams'][number], belegt: boolean, seite: string | null, zaehler: PrimeMeldungenZaehler): void {
  if (belegt && da.dub !== true) {
    da.dub = true
    zaehler.ausRoh++
  }
  /* Eine Titelseite schlägt eine Suchadresse — nie umgekehrt. */
  if (seite && /amazon\.[a-z.]+\/s\?/i.test(da.url)) {
    da.url = seite
    zaehler.adressen++
  }
}

/**
 * **Zwei Ausgaben sind zwei Wege — zweiundfünfzig sind ein Fehler.**
 *
 * Ein zweiter Prime-Verweis je Titel ist bewusst erlaubt (`findeVorhandenenVerweis`).
 * Wie schnell daraus etwas anderes wird, zeigt der Verlauf von
 * `data/prime-zugeordnet.json`: Über alle Fassungen zusammengenommen
 * stehen dort **3.136 Adressen**, und die Verteilung sagt, was sie sind
 * — 52 für „Niklaas, ein Junge aus Flandern", 51 für „Fullmetal
 * Alchemist", 50 für „Digimon Frontier". Eine je Folge, aus der Zeit vor
 * dem 02.09.2026, als Prime jeder Folge eine eigene ASIN gab und die
 * Gruppierung ihr darin folgte.
 *
 * Der Gruppierungsfehler ist behoben, aber die Zahl bleibt der Maßstab:
 * Ein Titel hat bei Prime zwei Wege, die ein Besucher unterscheiden kann
 * — im Abo und zum Kauf. Genau danach gruppiert die Oberfläche. Ein
 * dritter Verweis beantwortet keine Frage mehr, die der zweite offen
 * gelassen hätte, und ist viel eher ein Artefakt als eine dritte
 * Ausgabe.
 *
 * **Der Deckel gilt nur für das Anlegen.** Eine Sprachangabe an einem
 * vorhandenen Verweis (`ergaenzeVerweis`) und ein Handbeleg gehen ihn nichts an.
 */
function legeVerweisAn(
  { title, plattform, seite, belegt, belegeDerPlattform }: { title: Title; plattform: PlatformId; seite: string; belegt: boolean; belegeDerPlattform: DubCheck[] },
  zaehler: PrimeMeldungenZaehler,
): void {
  /* Die schwächere Schwester einer vorhandenen Seite bringt keinen zweiten Weg neben ihr. */
  const vorhandene = title.streams.filter((x) => x.platform === plattform)
  if (vorhandene.some((v) => istSchwaechereSchwester(belegeDerPlattform, v.url, seite))) return
  if (vorhandene.length >= 2) {
    zaehler.uebersprungen++
    return
  }
  /*
    Tote Adressen sind vorher schon ausgeschieden (`lautPruefungTot`): Gemeldete
    Folgen belegen die Sprache der Seite, nicht ihren Fortbestand („Your Name.",
    17.09.2026).
  */
  title.streams.push({ platform: plattform, url: seite, dub: belegt || undefined })
  zaehler.ausRoh++
}
