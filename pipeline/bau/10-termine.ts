import { type ReleaseEvent, type Title, type Release } from '../../shared/types.ts'
import { expandEvents } from '../../shared/logic.ts'
import { istPremiere, istStaffelfinale, istStaffelstart } from '../../shared/tv-signale.ts'
import { primeKanalAnbieter, schreibeZweitanbieter } from '../../shared/zweitanbieter.ts'
import { istFrueherBelegt, loeseFolgenzahlBeiWiederholung } from '../../shared/wiederholung.ts'
import { schreibeStreamingVorher } from '../../shared/streaming-vorher.ts'
import { ladeKatalogBelegEintraege, katalogBeobachtungen, schreibeKatalogReleaseVonHand } from '../lib/katalog-belege.ts'
import { loeseFolgenzahlAnnahmen, loeseStarttagVermutungen, vermutungenMitBeleg } from '../../shared/vermutung-beleg.ts'
import { schreibeCoursHinweise } from '../lib/cours.ts'
import { bestaetigeFaellige, widerlegeDurchZweiteQuelle } from '../lib/faellig-bestaetigung.ts'
import { ladeHandbelege } from '../lib/dub-confirmed.ts'
import { FOLGENTAGE_DATEI, setzeFolgentage } from '../lib/prime-folgentage.ts'
import { adresseDesWegs } from './13-1-termin-adressen.ts'
import { befundeJeStaffel } from './faellig-befunde.ts'
import { log, readJson, warn } from '../lib/util.ts'
import { pruefeErgebnis } from '../lib/pruefung.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'
import { schreibePremiereMitMeldung } from '../lib/premiere.ts'
import { premiereBelegtTv } from '../../shared/premiere.ts'
import { todayIso } from '../../shared/time.ts'
import { terminKostenlos } from '../../shared/kostenlos.ts'
import { sprecherRollen } from './sprecher-anisearch.ts'
import { leiteJoynAusTv } from './13-1-joyn-aus-tv.ts'
import { widerlegeDeutscheTermine } from './widerlegung-woche.ts'
import { entferneWiderlegte } from '../../shared/anbieter-stand.ts'
import { loadDubChecks } from '../lib/dub-confirmed.ts'
import { ohneVerschobene, verschiebeHinterToggle } from './hinter-toggle.ts'
import { urteilSchliesstLuecken } from './urteil-schliesst-luecken.ts'
import { hinweiseAnVerworfenen } from './omu-ohne-termin.ts'
import { veralteteSynchroHinweise } from '../lib/veraltete-hinweise.ts'
import { schreibeStaffelFolgen } from './staffel-folge-termine.ts'
import { schreibeStaffelVersatz } from './staffel-versatz-termine.ts'
import { ladeTvStaffelEingaben, meldeTvStaffelFolgen, schreibeTvStaffelFolgen } from './staffel-folge-tv.ts'
import { ladeStaffelGrenzen, staffelListen } from '../lib/pokemon-staffeln.ts'

/**
 * **Die zwei Auskünfte an den Termin schreiben** (28.09.2026, `shared/tv-signale.ts`).
 *
 * Der Newsletter entsteht im **Worker**, und der hat den Datensatz nicht — er sieht nur die
 * Termine. Damit die Mail nicht „Premiere" behauptet, während die Seite „Wiederholung" schreibt,
 * wird hier einmal gerechnet (mit denselben Funktionen, die die Oberfläche benutzt) und das
 * Ergebnis an den Termin geschrieben.
 *
 * Gemessen an den Zahlen vom 28.09.2026: 139 TV-Termine, 16 TV-Releases — die Rechnung ist
 * billig. 32 TV-Termine sind `sichtung` (keine belegte Folgennummer); sie bekommen keine
 * Premieren-Auskunft, weil für sie keine Folge feststeht.
 */
export function schreibeTvAuskunft(events: ReleaseEvent[], releases: Release[], titles: Map<number, Title>): void {
  const releaseBySlug = new Map(releases.map((r) => [r.slug, r]))
  /* Wie die Oberfläche: Die Auskunft sieht nur die Releases des eigenen Titels. */
  const releasesJeTitel = new Map<number, Release[]>()
  for (const r of releases) releasesJeTitel.set(r.titleId, [...(releasesJeTitel.get(r.titleId) ?? []), r])
  let premier = 0
  let wiederholungen = 0
  let ohneAussage = 0
  let finale = 0
  for (const ev of events) {
    const release = releaseBySlug.get(ev.releaseSlug)
    const title = titles.get(ev.titleId)
    if (release && title && ev.platform === 'tv' && ev.episode && !ev.sichtung) {
      const istEs = istPremiere(ev.episode, ev.date, title, releasesJeTitel.get(ev.titleId) ?? [], release.ersteDeutsch, ev.time, premiereBelegtTv(release))
      if (istEs === undefined) ohneAussage++
      else {
        ev.tvPremiere = istEs
        if (istEs) premier++
        else wiederholungen++
      }
    }
    if (title) markiereWiederholung(ev, title, releasesJeTitel.get(ev.titleId) ?? [], releaseBySlug)
    if (istStaffelfinale(ev, { releaseBySlug })) {
      ev.staffelfinale = true
      finale++
    }
    if (istStaffelstart(ev, { releaseBySlug })) ev.staffelstart = true
  }
  log(`TV-Auskunft an den Terminen: ${premier} Premieren, ${wiederholungen} Wiederholungen, ${ohneAussage} ohne Aussage (kein Beleg), ${finale} Staffelfinale`)
  log(`Katalog-Release: ${schreibeKatalogReleaseVonHand(events, releases)} Termine`)
  meldeVermutungenMitBeleg(events, releases)
  schreibePremiereMitMeldung(events, releases, titles)
  schreibeZweitanbieterMitMeldung(events, releases, titles)
}

/**
 * Würde der Termin Staffelstart oder -finale heißen, führt aber ein anderer Anbieter die Folge schon vorher belegt auf Deutsch, ist es eine Wiederholung:
 * die erste Folge trägt „Neu bei {Anbieter}“ (`imAngebot`). Die eine Entscheidung für Seite, Newsletter und Kalender-Abo.
 */
function markiereWiederholung(ev: ReleaseEvent, title: Title, releases: Release[], releaseBySlug: Map<string, Release>): void {
  const start = istStaffelstart(ev, { releaseBySlug })
  if (!start && !istStaffelfinale(ev, { releaseBySlug })) return
  if (!istFrueherBelegt(ev, title, releases)) return
  ev.wiederholung = true
  if (start) ev.imAngebot = true
}

/** Wächter über den erzeugten Datensatz: jede Vermutung, deren Beleg vorliegt, ist eine Warnung (`shared/vermutung-beleg.ts`). */
function meldeVermutungenMitBeleg(events: ReleaseEvent[], releases: Release[]): void {
  const b = vermutungenMitBeleg(releases, events, katalogBeobachtungen(ladeKatalogBelegEintraege()))
  for (const z of b.zeilen) warn(z)
  log(`Vermutungen: Katalog ≈ ${b.katalog.marker} (${b.katalog.aufloesbar} mit Beleg), angenommene Folgenzahl ${b.folgenzahl.marker} (${b.folgenzahl.aufloesbar} mit Beleg), Starttag abgeleitet ${b.starttag.marker} (${b.starttag.aufloesbar} mit Beleg)`)
}

/** Die Marke „Zweitanbieter“ nach den Handbelegen schreiben; ein widersprechender Premiere-Beleg ist eine Warnung. */
function schreibeZweitanbieterMitMeldung(events: ReleaseEvent[], releases: Release[], titles: Map<number, Title>): void {
  const kanalAnbieter = primeKanalAnbieter(titles.values())
  const { anzahl, kollisionen } = schreibeZweitanbieter(events, releases, kanalAnbieter)
  for (const k of kollisionen) warn(k)
  log(`Zweitanbieter: ${anzahl} Termine`)
  log(`Streaming vorher (Disc): ${schreibeStreamingVorher(events, releases, kanalAnbieter)} Termine`)
}

/** Reihenfolge in `events.json`: nach Tag, am Tag nach Uhrzeit (ohne Uhrzeit zuletzt). */
export function nachTagUndZeit(a: ReleaseEvent, b: ReleaseEvent): number {
  return a.date === b.date ? (a.time ?? '99').localeCompare(b.time ?? '99') : a.date.localeCompare(b.date)
}

export function rolleTermineAus({ releases, titles, jpStart }: {
  releases: Release[]
  titles: Map<number, Title>
  jpStart: Map<number, string>
}) {
  /* Erst widerlegen, dann auffalten: Ein widerlegter Termin erzeugt kein Ereignis (02.10.2026). */
  widerlegeDeutscheTermine(releases, titles)
  const ohneAngebot = entferneWiderlegte(releases, loadDubChecks(), titles)
  if (ohneAngebot.length) log(`${ohneAngebot.length} gemeldete(r) Termin(e) widerlegt, der Anbieter führt den Titel nicht: ${ohneAngebot.map((r) => r.slug).join(', ')}`)
  for (const r of veralteteSynchroHinweise(releases, todayIso())) {
    warn(`Hinweis an „${r.slug}“ entfällt: Die deutsche Folge ist schon erschienen, der Ankündigungs-Hinweis gilt nicht mehr (data/ bereinigen).`)
    delete r.hinweis
  }
  const befunde = befundeJeStaffel(releases, readJson('data/justwatch-audio.json', {}), titles)
  const jetztBelegt = bestaetigeFaellige(releases, befunde, todayIso(), ladeHandbelege())
  if (jetztBelegt.length) log(`${jetztBelegt.length} Termin(e) durch eine zweite Quelle (JustWatch oder Handbeleg) bestätigt: ${jetztBelegt.join(', ')}`)
  const jetztWiderlegt = widerlegeDurchZweiteQuelle(releases, befunde, todayIso())
  if (jetztWiderlegt.length) log(`${jetztWiderlegt.length} Neuzugang/-zugänge durch die zweite Quelle widerlegt: ${jetztWiderlegt.join(', ')}`)
  const joynAusTv = leiteJoynAusTv(releases)
  if (joynAusTv.length) log(`${joynAusTv.length} Joyn-Termin(e) aus TV-Sendeplan oder TV-Pause abgeleitet: ${joynAusTv.join(', ')}`)
  const mitFolgentagen = setzeFolgentage(releases, readJson(FOLGENTAGE_DATEI, {}), (r) => adresseDesWegs(r, titles.get(r.titleId)) ?? r.platformUrl)
  if (mitFolgentagen.length) log(`${mitFolgentagen.length} Prime-Wochenserie(n) mit gemessenen Folgentagen: ${mitFolgentagen.join(', ')}`)
  const folgenzahlBelegt = loeseFolgenzahlAnnahmen(releases)
  if (folgenzahlBelegt.length) log(`${folgenzahlBelegt.length} Folgenzahl(en) nicht mehr angenommen (letzte Folge beobachtet): ${folgenzahlBelegt.join(', ')}`)
  const starttagBelegt = loeseStarttagVermutungen(releases, katalogBeobachtungen(ladeKatalogBelegEintraege()))
  if (starttagBelegt.length) log(`${starttagBelegt.length} Starttag(e) nicht mehr abgeleitet (Beobachtung am Starttag oder davor): ${starttagBelegt.join(', ')}`)
  const ausCours = schreibeCoursHinweise(releases)
  log(`${ausCours.length} Folgenzahl(en) aus einer Cours-Aussage geschätzt${ausCours.length ? `: ${ausCours.join(', ')}` : ''}`)
  const ausWiederholung = loeseFolgenzahlBeiWiederholung(releases, titles)
  if (ausWiederholung.length) log(`${ausWiederholung.length} Folgenzahl(en) durch die Wiederholung eines belegten Anbieters gesichert: ${ausWiederholung.join(', ')}`)
  const events: ReleaseEvent[] = releases
    .flatMap(expandEvents)
    .sort(nachTagUndZeit)

  urteilSchliesstLuecken(titles, releases)
  /**
   * Gegenprobe, bevor irgendetwas geschrieben wird.
   *
   * Sie steht hier und nicht in `validate.ts`, weil dort nur die kuratierten
   * Dateien geprüft werden — also ausgerechnet der Teil, den ohnehin ein Mensch
   * durchdacht hat. Der Fehler vom 12.08.2026 (196 erfundene Termine) entstand
   * vollständig in diesem Skript und wäre dort nie aufgefallen.
   *
   * Ein Widerspruch bricht den Lauf ab. Das kostet im schlimmsten Fall eine
   * Nacht ohne frische Daten — ein Kalender, der eine Folge ankündigt, die es
   * nicht gibt, kostet das Vertrauen in jeden anderen Termin.
   */
  const pruefung = pruefeErgebnis(releases, events, titles, todayIso())
  for (const w of pruefung.warnungen) warn(w)
  for (const w of hinweiseAnVerworfenen(titles, releases)) warn(w)
  brichAbBeiWiderspruch(pruefung.fehler, 'Widersprüche im erzeugten Datensatz — nichts geschrieben.', { titles, releases })

  // Welche Titel haben deutsche Sprechrollen? Nur der Merker wandert in den
  // Datensatz — die Rollen selbst holt die Oberfläche beim Aufklappen aus
  // `public/data/voices/<id>.json`. Das Verzeichnis füllen `data:voices` und
  // `data:ann:voices`; `sprecherRollen` legt die aniSearch-Besetzung darüber.
  // Fehlt das Verzeichnis, bleibt der Merker aus und die Oberfläche zeigt den Bereich schlicht nicht an.
  const mitStimmen = sprecherRollen({ titles })
  const verschoben = verschiebeHinterToggle({ titles, releases, jpStart, mitStimmen, heuteIso: todayIso() })
  schreibeTvAuskunft(events, releases, titles)
  schreibeKostenlosAuskunft(events, titles)
  log(`Staffel und Folge: ${schreibeStaffelFolgen(events, staffelListen(ladeStaffelGrenzen()))} Termine`)
  meldeTvStaffelFolgen(schreibeTvStaffelFolgen(events, ladeTvStaffelEingaben()))
  log(`Staffelversatz (Anbieter zählt durch): ${schreibeStaffelVersatz(events, new Map(releases.map((r) => [r.slug, r])), titles)} Termine`)
  return { events: ohneVerschobene(events, verschoben), mitStimmen, verschoben, ohneAngebot }
}

/**
 * **„Heute kostenlos" an den Termin schreiben** (29.09.2026, Daniel zum Newsletter: „heute
 * kostenlos" als Abzeichen).
 *
 * Der Worker hat den Datensatz nicht — er sieht nur die Termine. Ob ein Titel gerade frei zu sehen
 * ist, rechnet `shared/kostenlos.ts` (dieselbe Rechnung wie der Filter der Oberfläche). Geschrieben
 * wird es **nur an Termine von heute**: Die offenen TOGGO-Fenster sind das, was *jetzt* offen ist;
 * für einen Termin in drei Wochen wäre dieselbe Auskunft geraten. Und **nur an Termine, deren Anbieter
 * und Folge der freie Weg selbst abdeckt** (`terminKostenlos`, PR 6371): Die Akibapass-Vorschau von
 * Folge 1 macht keinen Netflix-Abo-Termin frei (Daniel, 09.12.2026: „preview folgen sollen nicht zählen
 * als bereits im stream“).
 */
export function schreibeKostenlosAuskunft(events: ReleaseEvent[], titles: Map<number, Title>): void {
  const heute = todayIso()
  let frei = 0
  for (const ev of events) {
    if (ev.date !== heute) continue
    const title = titles.get(ev.titleId)
    if (!title || !terminKostenlos(title, ev)) continue
    ev.kostenlos = true
    frei++
  }
  if (frei) log(`${frei} Termin(e) heute kostenlos schaubar`)
}
