/**
 * **Der JustWatch-Eintrag je Titel** (`data/justwatch-audio.json`, Schlüssel Titelkennung) — die eine Beschreibung für Schreiber
 * und Leser. Wahrheit ist, was `pipeline/fetch-justwatch-audio.ts` schreibt (Befund, `angeboteVon`, `staffelnVon`); gemessen am
 * eingecheckten Bestand (17.12.2026, 3977 Einträge): dieselben Schlüssel, nichts darüber hinaus.
 *
 * Leser deklarieren keine eigenen Feldnamen mehr, sondern wählen aus diesen Typen (`Pick`): ein verschriebener Name
 * (DD-17, `titleId` statt `titelId`) scheitert dann in `tsc`, statt still `undefined` zu lesen.
 * Nur Typen, keine Laufzeit.
 */
import type { Staffel } from './jw-staffeln.ts'
import type { NamensTreffer } from './jw-namenstreffer.ts'

export type { Staffel as JwDateiStaffel } from './jw-staffeln.ts'

/** Ein Angebot am Titelknoten (alle Arten: Abo, Werbung, Gratis, Leihe, Kauf, Kino). */
export interface JwDateiAngebot {
  anbieter: string
  /** `FLATRATE`, `ADS`, `FREE`, `FAST`, `RENT`, `BUY`, `CINEMA` (so im Bestand). */
  art: string
  audio: string[]
  untertitel: string[]
  /** Fehlt, wenn JustWatch keine Adresse nennt (3 von 12371 Angeboten am Titelknoten). */
  url?: string
}

/**
 * Ein Namenstreffer ohne Zuordnung. `jahr` und `typ` fehlen an 5 von 545 älteren Einträgen (Bestand 17.12.2026), obwohl
 * `NamensTreffer` sie verlangt; hier deshalb optional.
 */
export type JwDateiNamenTreffer = Omit<NamensTreffer, 'jahr' | 'typ'> & Partial<Pick<NamensTreffer, 'jahr' | 'typ'>>

/** Der Befund zu einem Titel, wie ihn der Abruf schreibt. */
export interface JwDateiEintrag {
  geprueftAm: string
  jwId?: string
  tmdbId?: number
  jwPfad?: string
  /** Roh wie geliefert („12", „16", auch ""); `null` = JustWatch nennt keine; fehlt = nie gefragt. */
  altersangabe?: string | null
  /** Ton und Adresse je Staffel (Serien, seit 11.10.2026); fehlt bei Filmen und älteren Befunden. */
  staffeln?: Staffel[]
  angebote: JwDateiAngebot[]
  /** Plattform → Tag, seit dem JustWatch dort durchgehend deutschen Ton im Abo nennt (`jw-deutsch-seit.ts`, seit 24.12.2026). */
  deutschSeit?: Record<string, string>
  /** Kein Treffer bei JustWatch. */
  ohneTreffer?: boolean
  erstAm?: string
  /** Die letzte Suche fand den Titel nicht; die Angebote stammen von der Antwort davor. */
  verfehltAm?: string
  /** Nur bei `ohneTreffer`: bester Namenstreffer mit abweichender TMDB-Kennung, nie zugeordnet. */
  namenTreffer?: JwDateiNamenTreffer
  jahr?: number | null
  /** Zugeordnet über Namen, Jahr und Art statt über eine TMDB-Kennung (`lib/jw-namenssuche.ts`). */
  ueberName?: boolean
}

/** Der ganze Bestand: Schlüssel Titelkennung. */
export type JwDateiBestand = Record<string, JwDateiEintrag>

/** Hilfstyp für Leser: Pflichtfelder `P`, optionale Felder `O` — Namen und Wertarten stammen vom Schreiber. */
export type JwDateiTeil<T, P extends keyof T, O extends keyof T = never> = Pick<T, P> & Partial<Pick<T, O>>
