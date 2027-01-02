/**
 * **Nichts verschwindet stillschweigend**.
 *
 * Als „Die Tagebücher der Apothekerin" Staffel 3 ohne Erklärung aus dem Kalender
 * fiel, war die Nachricht dazu einfach weg: „keine Entfernung von News einträgen.
 * Sie müssen aktualisiert werden statt entfernt, und sichtbar machen was passiert
 * ist."
 *
 * Der Bau vergleicht deshalb jeden Termin mit dem, was zuletzt zu ihm dastand:
 *
 * - **Verschoben** (derselbe Release, dieselbe Art, anderer Tag): Die alte
 *   Meldung bleibt, durchgestrichen, mit `ersetzt` auf den neuen Tag und dessen
 *   Quelle.
 * - **Zurückgezogen** (dieselbe Art gibt es gar nicht mehr): sichtbar mit Grund.
 *
 * Je Release wird eine **Liste** geführt, nicht ein einzelner Wert: Ein Release
 * kann gleichzeitig „angekündigt" und „nicht erschienen" melden, und ein einzelner
 * Wert verlor die erste Meldung.
 *
 * Beim ersten Lauf mit diesem Verfahren ist das Gedächtnis leer — dann wird es
 * aus dem zuvor ausgelieferten `news.json` gespeist (`vorherige`), sonst wäre
 * gerade der Fall unsichtbar, der es ausgelöst hat.
 *
 * Liegt in einer eigenen Datei, weil `baueNews` die Längengrenze reißt.
 */
import { buendelKennung } from '../../shared/film-kennung.ts'
import { addDays } from '../../shared/time.ts'
import { belegZumStand } from './news-beleg-termin.ts'
import { traegtFestgehaltenesWeiterer } from './news-einfrieren.ts'
import { verschobeneDiscs } from './news-verschoben.ts'
import { fassungAn, istTermin, nachfolgerVon, ohneWiederholung, synchroBleibtAngekuendigt, wurdeGesendet } from './news-rueckzug.ts'
import { GRUND_NUR_ORIGINALTON } from '../../shared/news-typen.ts'
import { istNurUntertitel } from '../../shared/nur-deutsch.ts'
import { hostVon } from '../../shared/quelle.ts'
import type { NewsArt, NewsEintrag, NewsMeldung, PlatformId, Release, Title } from '../../shared/types.ts'

/** Was zuletzt zu einem Termin auf der Nachrichtenseite stand. */
export interface TerminVerlauf {
  datum: string
  art: NewsArt
  titelId: number
  /** Anzeigename zum Zeitpunkt der Meldung — trägt den Verlauf auch ohne Titel im Bestand. */
  name: string
  cover?: string
  /** Reihenkopf (`franchiseId ?? id`), unter dem gebündelt wird. */
  wurzel: number
  platform?: PlatformId
  quelle?: string
  /** Der Termin war unsere eigene Schätzung — er trägt keinen Quellenlink (01.10.2026). */
  geschaetzt?: boolean
  /** Nur Art `rhythmus`: ohne die Spanne sagte die überholte Fassung „wöchentlich 0 neue Folgen“. */
  proWoche?: [number, number]
  /** Nur Art `takt`: Fall, Folgen und Abstand — ohne sie ließe sich der Satz der abgelösten Meldung nicht mehr bilden. */
  taktAngaben?: Pick<NewsMeldung, 'takt' | 'von' | 'bis' | 'anzahl' | 'abstand'>
  /** Tag, an dem die Meldung zuerst dastand. */
  am: string
  /** Nur in `vergangen`: Tag des Baus, in dem der Termin fehlte. */
  wegAm?: string
}

/** Das Gedächtnis des Verlaufs — Teil von `NewsHistorie`. */
export interface TerminGedaechtnis {
  /** Release → zuletzt ausgelieferte Termin-Meldungen. */
  termine?: Record<string, TerminVerlauf[]>
  /** Release → abgelöste Fassungen, in Reihenfolge des Ablösens. */
  vergangen?: Record<string, TerminVerlauf[]>
  /** Festgehaltenes `weiterer` je Meldungsschlüssel (`news-einfrieren.ts`). */
  weiterer?: Record<string, boolean>
}

/** Eine terminierte Meldung mit ihrem Schlüssel — die Form, mit der `baueNews` arbeitet. */
export type DatiertNews = NewsMeldung & { am: string; titel: Title; schluessel: string }

const tag = (d: string | undefined) => (d ?? '').slice(0, 10)

const taktAngabenVon = (m: NewsMeldung) => ({ takt: m.takt, von: m.von, bis: m.bis, anzahl: m.anzahl, abstand: m.abstand })

/** Der gespeicherte Stand einer ausgelieferten Meldung. */
function ausMeldung(m: DatiertNews, name: (t: Title) => string, wurzel: (t: Title) => number): TerminVerlauf {
  return {
    datum: m.datum!,
    art: m.art,
    titelId: m.titel.id,
    name: name(m.titel),
    cover: m.titel.coverImage,
    wurzel: wurzel(m.titel),
    platform: m.platform,
    quelle: m.quelle ?? m.belege?.[0]?.url,
    geschaetzt: m.geschaetzt,
    ...(m.proWoche ? { proWoche: m.proWoche } : {}),
    ...(m.art === 'takt' ? { taktAngaben: taktAngabenVon(m) } : {}),
    am: m.am,
  }
}

/** Kennungen, die in diesem Baulauf in einem anderen Termin aufgegangen sind (`bau/doppelter-start.ts`). */
export const zusammengelegteTermine = new Set<string>()

/** Den Verlauf aus dem zuvor ausgelieferten `news.json` speisen (nur beim ersten Lauf). */
function seedAusVorherige(
  vorherige: NewsEintrag[],
  nachId: Map<number, Title>,
  verlauf: Record<string, TerminVerlauf[]>,
): void {
  for (const e of vorherige) {
    for (const m of e.meldungen) {
      if (!m.release || !m.datum || m.ersetzt || m.zurueckgezogen) continue
      const titelId = m.teilId ?? e.titelId
      const v: TerminVerlauf = {
        datum: m.datum,
        art: m.art,
        titelId,
        name: e.titel,
        cover: e.cover,
        wurzel: buendelKennung(nachId.get(titelId) ?? { id: titelId }),
        platform: m.platform,
        quelle: m.quelle,
        geschaetzt: m.geschaetzt,
        ...(m.proWoche ? { proWoche: m.proWoche } : {}),
        ...(m.art === 'takt' ? { taktAngaben: taktAngabenVon(m) } : {}),
        am: e.am,
      }
      verlauf[m.release] = [...(verlauf[m.release] ?? []), v]
    }
  }
}

export function pflegeTerminverlauf({
  datiert,
  nachId,
  historie,
  vorherige,
  name,
  wurzel,
  grenze,
  heute,
  nurOriginalton,
  releases,
}: {
  datiert: DatiertNews[]
  nachId: Map<number, Title>
  historie: TerminGedaechtnis
  vorherige: NewsEintrag[]
  name: (t: Title) => string
  wurzel: (t: Title) => number
  grenze: string
  heute: string
  /** Adressen von Meldungen, die nur Originalton nennen (`nurOriginaltonMeldungen`) — Grund des Rückzugs. */
  nurOriginalton: ReadonlySet<string>
  /** Alle Termine: ihre Quellen belegen, wohin eine Disc unter neuer Kennung verschoben wurde. */
  releases?: readonly Release[]
}): DatiertNews[] {
  const jetztProRelease = new Map<string, DatiertNews[]>()
  for (const m of datiert) if (m.release) jetztProRelease.set(m.release, [...(jetztProRelease.get(m.release) ?? []), m])

  const verlauf = (historie.termine ??= {})
  const vergangen = (historie.vergangen ??= {})
  if (!Object.keys(verlauf).length && vorherige.length) seedAusVorherige(vorherige, nachId, verlauf)
  /* Zusammengelegt ist weder verschoben noch zurückgezogen: Der Start steht unter der anderen Kennung. */
  for (const release of zusammengelegteTermine) {
    delete verlauf[release]
    delete vergangen[release]
  }

  for (const [release, alte] of Object.entries(verlauf)) {
    const neue = jetztProRelease.get(release) ?? []
    const behalten: TerminVerlauf[] = []
    for (const alt of alte) {
      /* Wird eine Ankündigung rückwirkend zum Eintrag, ist sie nicht zurückgezogen, sondern dieselbe Linie. */
      const treffer = neue.find((n) => (n.art === alt.art || (n.art === 'nachgetragen' && alt.art === 'angekuendigt')) && tag(n.datum) === tag(alt.datum))
      if (treffer) behalten.push(ausMeldung(treffer, name, wurzel))
      else vergangen[release] = [...(vergangen[release] ?? []), { ...alt, wegAm: heute }]
    }
    for (const n of neue) {
      const v = ausMeldung(n, name, wurzel)
      if (!behalten.some((b) => b.art === v.art && tag(b.datum) === tag(v.datum))) behalten.push(v)
    }
    if (behalten.length) verlauf[release] = behalten
    else delete verlauf[release]
  }
  for (const [release, neue] of jetztProRelease) {
    if (verlauf[release]) continue
    verlauf[release] = neue.map((n) => ausMeldung(n, name, wurzel))
  }
  for (const [release, kette] of Object.entries(vergangen)) vergangen[release] = ohneWiederholung(kette)
  const jeSlug = new Map((releases ?? []).map((r) => [r.slug, r]))
  const nurOmu = new Set((releases ?? []).filter(istNurUntertitel).map((r) => r.slug))
  return verlaufsKette({ zugesagt: synchroBleibtAngekuendigt(datiert, vergangen), vergangen, verlauf, jetztProRelease, nachId, grenze, heute, nurOriginalton, nurOmu, kennungen: new Set((releases ?? []).map((r) => r.slug)), verschoben: verschobeneDiscs(releases ?? []) }).map((m) => belegZumStand(traegtFestgehaltenesWeiterer(historie.weiterer, m), jeSlug))
}

/**
 * **Dieselbe Aussage unter einem anderen Release ist kein Rückzug.** Bekommt ein Termin eine neue Kennung (Handeintrag löst den automatischen ab,
 * Disc-Ausgabe zusammengelegt), stehen Titel, Anbieter und Tag weiter da; „zurückgezogen“ daneben wäre falsch (23.12.2026: 16 von 49 Meldungen).
 * Nur Terminaussagen: Takt, Rhythmus, Verspätung sagen mehr als den Tag.
 */
function terminAussage(titelId: number, platform: PlatformId | undefined, art: NewsArt, datum: string | undefined): string {
  return istTermin(art) && platform ? `${titelId}|${platform}|${tag(datum)}` : ''
}

/**
 * **Hängt derselbe Termin jetzt am richtigen Titel derselben Reihe, ist er nicht zurückgezogen** (27.12.2026, THE ONE PIECE: der Artikel zum Reboot hing
 * an der Serie von 1999): gleiche Reihe, gleicher Anbieter, gleicher Tag, gleicher Artikel. Die Ankündigung steht dann am anderen Titel, mit dem Tag, an dem sie zuerst dastand.
 */
function artikelAussage(wurzel: number, m: { platform?: PlatformId; art: NewsArt; datum?: string; quelle?: string }): string {
  return istTermin(m.art) && m.platform && m.quelle ? `${wurzel}|${m.platform}|${tag(m.datum)}|${m.quelle}` : ''
}

/**
 * **Die Kette ausliefern.** Jede abgelöste Fassung zeigt auf die nächste
 * Meldung derselben Art — bei der letzten auf den geltenden Stand, sonst auf
 * „zurückgezogen". Altes jenseits des Fensters fällt aus dem Gedächtnis.
 */
function verlaufsKette({
  vergangen,
  verlauf,
  jetztProRelease,
  nachId,
  grenze,
  heute,
  nurOriginalton,
  nurOmu,
  kennungen,
  verschoben,
  zugesagt,
}: {
  vergangen: Record<string, TerminVerlauf[]>
  verlauf: Record<string, TerminVerlauf[]>
  jetztProRelease: Map<string, DatiertNews[]>
  nachId: Map<number, Title>
  grenze: string
  heute: string
  nurOriginalton: ReadonlySet<string>
  /** Kennungen der Termine, die nur Originalton mit Untertiteln sind. */
  nurOmu: ReadonlySet<string>
  /** Kennungen aller Termine dieses Baus. */
  kennungen: ReadonlySet<string>
  verschoben: ReturnType<typeof verschobeneDiscs>
  /** Die Synchro ist beim selben Anbieter weiter angekündigt. */
  zugesagt: (alt: TerminVerlauf) => boolean
}): DatiertNews[] {
  const raus: DatiertNews[] = []
  const geltend = new Set([...jetztProRelease.values()].flat().map((n) => terminAussage(n.titel.id, n.platform, n.art, n.datum)))
  geltend.delete('')
  const imArtikel = new Map([...jetztProRelease.values()].flat().map((n) => [artikelAussage(buendelKennung(n.titel), n), n]))
  imArtikel.delete('')
  for (const [release, kette] of Object.entries(vergangen)) {
    const aktuell = jetztProRelease.get(release) ?? []
    for (let i = 0; i < kette.length; i++) {
      const alt = fassungAn(kette, i, aktuell)
      if (!alt || alt.am < grenze) continue
      const titel = nachId.get(alt.titelId) ?? titelAusStand(alt)
      const nachfolger = nachfolgerVon(alt, [...kette.slice(i + 1), ...aktuell])
      /* „Nachgereicht“ unter einer Kennung, die es nicht mehr gibt, zählt wie ihr Termin: Die neue Ankündigung nennt den Tag (Black Clover). */
      const art = alt.art === 'nachgereicht' && !kennungen.has(release) ? 'angekuendigt' : alt.art
      if (!nachfolger && geltend.has(terminAussage(alt.titelId, alt.platform, art, alt.datum))) continue
      const umgehaengt = nachfolger ? undefined : imArtikel.get(artikelAussage(alt.wurzel, alt))
      if (umgehaengt) {
        umgehaengt.am = alt.am < umgehaengt.am ? alt.am : umgehaengt.am
        continue
      }
      const verschwunden = !nachfolger && !kennungen.has(release)
      if (verschwunden && zugesagt(alt)) continue
      if (verschwunden && wurdeGesendet(alt)) {
        raus.push(gesendet(alt, release, titel))
        continue
      }
      const umgezogen = !nachfolger && alt.platform === 'disc' && istTermin(alt.art) ? verschoben(alt.titelId, tag(alt.datum)) : undefined
      const ersetzt = nachfolger ? { datum: nachfolger.datum, release, quelle: nachfolger.quelle } : umgezogen
      raus.push({
        art: alt.art,
        platform: alt.platform,
        datum: alt.datum,
        release,
        quelle: alt.quelle,
        geschaetzt: alt.geschaetzt,
        ...(alt.proWoche ? { proWoche: alt.proWoche } : {}),
        ...(alt.taktAngaben ? alt.taktAngaben : {}),
        am: alt.am,
        titel,
        schluessel: `verlauf:${release}:${alt.art}:${tag(alt.datum)}:${i}`,
        ersetzt,
        zurueckgezogen: ersetzt ? undefined : { grund: nurOmu.has(release) || nurOriginalton.has(alt.quelle ?? '') ? GRUND_NUR_ORIGINALTON : 'Der Termin wurde zurückgezogen.' },
      })
    }
  }
  vergissAltes(vergangen, heute)
  vergissAltes(verlauf, heute)
  return raus
}

/** Der Titel einer Meldung, wenn der Bestand ihn nicht mehr führt. */
const titelAusStand = (alt: TerminVerlauf): Title => ({ id: alt.titelId, franchiseId: alt.wurzel, titleDe: alt.name, coverImage: alt.cover }) as unknown as Title

/** Die Meldung zu einer gelaufenen Sendung, wie sie dastand. Ohne `release`: Der Termin ist nicht mehr im Bestand, der Verweis ginge ins Leere. */
function gesendet(alt: TerminVerlauf, release: string, titel: Title): DatiertNews {
  return {
    art: alt.art,
    platform: alt.platform,
    datum: alt.datum,
    quelle: alt.quelle,
    ...(alt.quelle ? { belege: [{ url: alt.quelle, name: hostVon(alt.quelle) }] } : {}),
    am: alt.am,
    titel,
    schluessel: `${alt.art}:${release}:${alt.datum}`,
  }
}

/** Was älter als 400 Tage ist, fällt aus dem Gedächtnis. */
function vergissAltes(gedaechtnis: Record<string, TerminVerlauf[]>, heute: string): void {
  for (const [release, liste] of Object.entries(gedaechtnis)) {
    const rest = liste.filter((v) => v.am >= addDays(heute, -400))
    if (rest.length) gedaechtnis[release] = rest
    else delete gedaechtnis[release]
  }
}
