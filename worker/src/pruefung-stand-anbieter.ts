/**
 * **Ein Anbieter des Prüfstands, abzüglich dessen, was schon gemeldet ist.**
 *
 * Aus `pruefung-stand.ts` ausgelagert (11.10.2026): die Rechnung je Anbieter, ohne Datenbank.
 */
import { ohneZwillinge } from './pruefung-zwillinge.ts'
import { primeUebersicht } from '../../shared/prime-uebersicht.ts'

/** Was der Briefkasten zu den Adressen weiß; Schlüssel der äußeren Maps ist die Plattform. */
export type Gemeldet = {
  /** Offen im Briefkasten (`uebernommen = 0`): was der nächste Datenlauf noch abholt. */
  unterwegs: Map<string, Set<string>>
  /** Adressen, zu denen seit dem Prüfstand gemeldet wurde. */
  seitPruefstand: Map<string, Set<string>>
  /** Je Adresse die Staffeln, zu denen seit dem Prüfstand gemeldet wurde (22.09.2026). */
  staffeln: Map<string, Set<number>>
  /** Je Adresse die Staffeln der Meldungen, die auf die Übernahme warten. */
  wartendeStaffeln: Map<string, Set<number>>
  /** Je Adresse die jüngste wartende Meldung (ISO); fehlt in Tests und in alten Cache-Einträgen. */
  wartendeZeiten?: Map<string, string>
  /** Ziele, deren offene Staffeln der Briefkasten deckt (`pruefung-gedeckt.ts`, Netflix); fehlt in Tests. */
  gedeckt?: Set<string>
  /**
   * Suchadressen mit bestätigter Auswahl (`such_erwartung`): die Erweiterung blendet sie aus
   * (`suchOffen()`: `!erwartungZu(u)`), ihre gewählten Treffer stehen dort als eigene Zeilen. Fehlt in Tests.
   */
  erwartet?: Set<string>
  /**
   * Die gewählten Karten (`such_erwartung`: Suchadresse → Kennungen) und die Kennungen, die je gemeldet wurden
   * (`gemeldeteKarten`, ohne Zeitgrenze). Daraus das Feld `karten` (06.12.2026). Fehlt in Tests.
   */
  karten?: { erwartungen: Record<string, string[]>; gemeldet: Set<string> }
}

/** Wessen Karten es gibt: Auswahlen kennt nur Prime. */
const KARTEN_PLATTFORM = 'primevideo'

/**
 * **Offene gewählte Karten — eine Zeile je (Suche, Kennung), wie die Prüfliste der Erweiterung** (`akPrimeAuswahlZeilen`).
 * Offen ist eine Karte, solange keine Meldung ihre Kennung trägt, gleich wie alt (Daniel, 06.12.2026: „laufstatus app sagt
 * nur 5 offen für amazon, obwohl es 36 sind"). Nur im Browser bekannt und hier unsichtbar: die eigene frische Wahl.
 */
export function offeneKarten(karten: Gemeldet['karten']): number {
  let offen = 0
  for (const kennungen of Object.values(karten?.erwartungen ?? {})) {
    if (!Array.isArray(kennungen)) continue
    for (const k of kennungen) if (!karten?.gemeldet.has(k)) offen++
  }
  return offen
}

type Ziel = { url: string; titel: string; staffeln?: number[]; seit?: string; erneut?: string }

/** Ein Anbieter, wie der Prüfstand ihn schickt (nur die hier gelesenen Felder). */
type AnbieterRoh = {
  name: string
  plattform: string
  offen: number
  gesamt: number
  gemeldet: number
  ohneSeite?: number
  suchAdressen?: string[]
  ziele?: Ziel[]
}

type ErledigtPruefung = (url: string, seit?: string) => boolean

/**
 * **Eine Amazon-Seite hat zwei Adressen** (27.12.2026). Der Durchgang der Erweiterung meldet aus seinen Frames `/dp/<ASIN>`, die Prüfliste
 * führt `/gp/video/detail/<ASIN>`. Verglichen wurde der Text: Nach einem vollständigen Durchgang standen zehn gemeldete Seiten weiter offen.
 */
function schreibweisen(url: string): string[] {
  const asin = /^https:\/\/www\.amazon\.de\/(?:dp|gp\/video\/detail)\/([A-Z0-9]{10})$/.exec(url)?.[1]
  return asin ? [`https://www.amazon.de/gp/video/detail/${asin}`, `https://www.amazon.de/dp/${asin}`] : [url]
}

/**
 * **Dieselbe Regel wie `istErledigt()` in `extension/disney.js`** (11.10.2026). Erledigt ist eine
 * Adresse, unter der seit dem Prüfstand gemeldet wurde, oder die im Briefkasten auf die Übernahme
 * wartet — der Bau kennt diese Meldung noch nicht. Eine Wiedervorlage (`seit`) braucht dagegen eine
 * Meldung seit dem Prüfstand (die Erweiterung rechnet mit `pruefstandAm`, `akGemeldetSeit`); eine
 * ältere Meldung hat sie ja gerade erst wieder aufgemacht („7 statt 9").
 *
 * **Eine wartende Meldung nach `seit` beantwortet die Wiedervorlage** (13.12.2026). Der Prüfstand entsteht stündlich, die
 * Übernahme später: Eine Antwort von 13 Uhr lag nach dem Bau von 14 Uhr vor der Prüfstand-Zeit, noch nicht übernommen, und die
 * Wiedervorlage stand wieder als Ziel da (Daniel: „schon gemeldet“). Ältere wartende Meldungen bleiben ohne Wirkung („7 statt 9“).
 */
function adresseErledigtRegel(unterwegs: Set<string>, schonGemeldet: Set<string>, zeiten?: Map<string, string>): ErledigtPruefung {
  const wartet = (url: string, seit?: string) => unterwegs.has(url) && (!seit || (zeiten?.get(url) ?? '') >= seit)
  return (url, seit) => schreibweisen(url).some((u) => schonGemeldet.has(u) || wartet(u, seit))
}

/**
 * **Nennt das Ziel seine offenen Staffeln, ist es erst erledigt, wenn jede gemeldet ist**
 * (22.09.2026). Sonst verschwand Dr. STONE nach der Meldung von Staffel 1 bis zur nächsten
 * Übernahme aus der Prüfliste, obwohl Staffel 2 offen war. Ziele ohne Staffelangabe bleiben bei der Adresse.
 */
function offeneTitelseiten(ziele: Ziel[], gemeldet: Gemeldet, adresseErledigt: ErledigtPruefung): Ziel[] {
  return ziele.filter((z) => {
    if (gemeldet.gedeckt?.has(z.url)) return false
    if (!adresseErledigt(z.url, z.seit)) return true
    if (!z.staffeln?.length) return false
    const gemeldeteStaffeln = schreibweisen(z.url).flatMap((u) => [...(gemeldet.staffeln.get(u) ?? []), ...(gemeldet.wartendeStaffeln.get(u) ?? [])])
    return !z.staffeln.every((nr) => gemeldeteStaffeln.includes(nr))
  })
}

/*
  Die Adressen dieses Anbieters, die als erledigt zählen — nur solche, die auch in der Zahl `offen` stecken.
  Suchadressen stecken nicht darin (`offen` zählt Staffeln der Paketliste, die Suchen kommen aus einer eigenen Liste);
  sie von `offen` abzuziehen mischte zwei Einheiten (Daniel, 05.12.2026: „22 offen · 3 Titel · 20 Suchen“).
*/
function erledigteAdressenVon(a: AnbieterRoh, adresseErledigt: ErledigtPruefung): Set<string> {
  const erledigteAdressen = new Set<string>()
  for (const z of a.ziele ?? []) {
    if (adresseErledigt(z.url, z.seit)) erledigteAdressen.add(z.url)
  }
  return erledigteAdressen
}

/**
 * **Eine Suchadresse ist auch ein Ziel.**
 *
 * Daniel am 31.08.2026: „pill click in status app doesn't open next
 * item in prüfliste, it just opens storefront." Zu Recht — bei Prime
 * waren alle 100 offenen Aufträge Suchadressen, und die standen nur als
 * **Zahl** in `ohneSeite`. `ziele` blieb leer, `ziel` null, und die
 * Anzeige fiel auf die Startseite zurück.
 *
 * Die Adressen liegen längst vor — der Prüfstand schickt sie seit dem
 * 30.08.2026 als `suchAdressen` mit, damit hier die gemeldeten
 * abgezogen werden können. Sie hinten anzuhängen kostet nichts und gibt
 * der Pille ein Ziel: die nächste Suche, die noch niemand erledigt hat.
 *
 * Titelseiten stehen davor: Dort liest die Erweiterung selbst, bei
 * einer Suche muss der Treffer erst herausgesucht werden.
 */
function offeneSuchen(a: AnbieterRoh, gemeldet: Gemeldet, adresseErledigt: ErledigtPruefung): Ziel[] {
  return suchenOffen(a.suchAdressen ?? [], gemeldet.erwartet, adresseErledigt).map((u) => ({ url: u, titel: '' }))
}

/**
 * **Eine offene Suche ist, was die Erweiterung als offen zeigt** (`suchOffen()` in `extension/amazon.js`:
 * `!erwartungZu(u) && !istGemeldet(u)`) — eine Rechnung für Zahl, Ziele und Pille (05.12.2026). Eine Suche mit
 * bestätigter Auswahl ist erledigt, auch wenn ihre gewählten Treffer noch zu prüfen sind (die stehen dort als Karten
 * in der Liste). Nur im Browser bekannt und hier unsichtbar: die eigene frische Wahl und lokal Abgehaktes.
 * Diese Karten stehen in keiner der Zahlen `offen`/`titel`/`ohneSeite`; sie liefert das eigene Feld `karten` (06.12.2026).
 */
export function suchenOffen(suchAdressen: string[], erwartet: Set<string> | undefined, adresseErledigt: ErledigtPruefung): string[] {
  return suchAdressen.filter((u) => !erwartet?.has(u) && !adresseErledigt(u))
}

export function rechneAnbieter(roh: unknown, gemeldet: Gemeldet) {
  const a = roh as AnbieterRoh
  const unterwegs = gemeldet.unterwegs.get(a.plattform) ?? new Set<string>()
  const schonGemeldet = gemeldet.seitPruefstand.get(a.plattform) ?? new Set<string>()
  const adresseErledigt = adresseErledigtRegel(unterwegs, schonGemeldet, gemeldet.wartendeZeiten)
  /* Zwillinge (Prime) zählen einmal und sind nie `ziel`; sie bleiben am Ende von `ziele`, die Erweiterung liest daraus „offen“. */
  const { zaehlen: offeneZiele, still: zwillinge } = ohneZwillinge(offeneTitelseiten(a.ziele ?? [], gemeldet, adresseErledigt), a.ziele ?? [], a.plattform)
  const erledigteAdressen = erledigteAdressenVon(a, adresseErledigt)
  const offeneSuchAdressen = offeneSuchen(a, gemeldet, adresseErledigt)
  const alleZiele = [...offeneZiele, ...offeneSuchAdressen, ...zwillinge.map((z) => ({ ...z, zwilling: true as const }))]
  const ohneSeite = a.suchAdressen ? offeneSuchAdressen.length : (a.ohneSeite ?? 0)
  return {
    name: a.name,
    plattform: a.plattform,
    gesamt: a.gesamt,
    /**
     * Staffeln, zu denen weder der Datensatz noch eine Meldung etwas hat.
     *
     * Abgezogen wird, was **jemals** gemeldet wurde, nicht nur das
     * Offene: Sonst wächst die Zahl nach jedem Datenlauf wieder an, weil
     * die übernommenen Meldungen aus dem Briefkasten verschwinden, bevor
     * der nächste Datenbau sie einarbeitet (30.08.2026).
     */
    /* Mit Suchliste (Prime) ist `offen` die Summe der Teile: Titel + Suchen, eine Rechnung wie die Erweiterung. */
    offen: a.suchAdressen ? offeneZiele.length + ohneSeite : Math.max(0, a.offen - erledigteAdressen.size),
    /** Adressen, die noch niemand gemeldet hat. */
    titel: offeneZiele.length,
    /**
     * Offene gewählte Karten (Prime): eigene Zahl neben `titel`, nicht in `offen` und nicht in `titel` (Einheit „Treffer").
     * Die Statusanzeige addiert sie selbst: „5 Titel · 31 Treffer". 0 bei Anbietern ohne Auswahl.
     */
    karten: a.plattform === KARTEN_PLATTFORM ? offeneKarten(gemeldet.karten) : 0,
    /** Was davon schon unterwegs ist. */
    unterwegs: unterwegs.size,
    /**
     * Verweise, für die niemand eine Titelseite kennt.
     *
     * Bei Prime sind das 117 Suchadressen — weder AniList noch aniSearch
     * führen für diese Titel eine Produktseite, und weder MOTN noch TMDB
     * kennen eine. Die Erweiterung zeigt auf der Suchseite, welcher Titel
     * gemeint ist; gesucht werden muss er trotzdem von Hand.
     *
     * Der Prüfstand zählt sie seit jeher, der Worker reichte sie nicht
     * weiter — die Anzeige schrieb deshalb „alles geprüft" für einen
     * Anbieter mit dreistelliger offener Arbeit (Daniel, 27.08.2026:
     * „wieso steht in status app oben keine klickbare pill?").
     */
    /*
      Abgezogen wird, was schon gemeldet ist — sonst zählt die Anzeige Arbeit mit, die längst getan ist.

      Am 30.08.2026 stand in der Statusanzeige „58 Suchen", in der
      Erweiterung im selben Moment „122 von 176 offen". Zwei Ursachen hintereinander:
      Der Prüfstand rechnete die Suchaufträge selbst nach, statt die Liste
      zu zählen, die Daniel abarbeitet — und hier wurde nichts abgezogen.

      Beide sind behoben — `suchAdressen` trägt die Liste, `suchOffen()` ebenso.
    */
    ohneSeite,
    /* Nur die Ausgabe trägt `autoplay=0` (F177): die Laufstatus-App öffnet `ziel`, Amazons Fortsetzen startet sonst den Player. `ziele` bleibt Schlüssel ohne Zusatz. Zwillinge sind nie `ziel`. */
    ziel: primeUebersicht(alleZiele.find((z) => !('zwilling' in z))?.url ?? null),
    /*
      **Alle Ziele, nicht die ersten 25** (19.09.2026). Die Erweiterung hält für erledigt, was
      hier nicht steht (`fertig()` → `standZiele`). Mit `slice(0, 25)` zeigte sie bei 37 offenen
      Titeln „25 offen", die Statusanzeige 36 — und ein eben gemeldeter Titel rückte nach dem
      Abzug aus der Liste, ein anderer nach (Daniel). Selbst 384 Ziele wären einige Dutzend KB.
    */
    ziele: alleZiele,
  }
}
