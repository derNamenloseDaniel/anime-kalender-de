/**
 * **Ein Befund gehört der Seite, nicht ihrer Schreibweise** (29.09.2026).
 *
 * Dieselbe Amazon-Seite wird unter zwei Adressformen gemessen — `/dp/<ASIN>` und
 * `/gp/video/detail/<ASIN>` — und beide können **verschiedene** Ergebnisse tragen. Bei „The Dragon
 * Dentist" (87539) stand `/dp/B0FXJQFN8R` als 200 vom 20.09. und `/gp/video/detail/B0FXJQFN8R` als
 * „region" vom 28.09.: Der Bau sah den älteren Eintrag, die Prüfung den jüngeren — dieselbe Seite,
 * zwei Urteile.
 *
 * Deshalb gibt es **eine** Stelle, die den Befund je Seite bestimmt: `adressKern` fasst zusammen,
 * der **jüngste** Messwert entscheidet. Bau und `check:tote-adressen` benutzen beide diese Funktion,
 * damit die Regel nicht wieder auseinanderläuft.
 */
import { adressGleich, adressKern, type DubCheck } from './dub-confirmed.ts'

/**
 * Eine jüngere Handprüfung derselben Adresse schlägt den Linkbefund (22.09.2026, Fairy Tail): Der Beleg nennt genau diese
 * Adresse, ist jünger als `linkAm` und meldet die Seite nicht selbst als weg; oder der Weg ist in
 * `verweise-von-hand.yaml` jünger bestätigt (`vonHandBelegtAm`: Adresskern → belegtAm). Bau und Wache nutzen diese eine Regel.
 */
export function handStichtGegenLink(
  check: Pick<DubCheck, 'available' | 'url' | 'checkedAt'> | undefined,
  linkAm: string,
  streamUrl: string,
  vonHandBelegtAm: ReadonlyMap<string, string>,
): boolean {
  if (check?.available === false) return false
  const belegJuenger = Boolean(check?.url && adressGleich(check.url, streamUrl)) && String(check?.checkedAt ?? '') > linkAm
  return belegJuenger || (vonHandBelegtAm.get(adressKern(streamUrl)) ?? '') > linkAm
}

export interface LinkBefund {
  status: number | string
  prime?: boolean
  geprueftAm?: string
  /** Amazon: Der Regionssatz stand nur in einzelnen Folgenkacheln; die Seite selbst läuft (Status wie bei 200). */
  regionFolgen?: true
  /** Netflix: Tag des ersten 404 einer Folge; solange nur dieses eine gemessen ist, steht der Befund auf `unklar`. */
  erstes404?: string
  /** Netflix: das 404 stammt aus einem verrauschten Lauf und bestätigt nichts (`meldeWechsel`, `netflix-404-gate.ts`). */
  rausch?: true
}

/**
 * Die einzige Regel für „echte Auskunft“: HTTP-Status unter 500 außer 403/429 (Abwehr, beweist nichts) und
 * Amazons Regionssatz. 5xx (500, 503 …) heißt „Dienst nicht erreichbar“ und sagt nichts über die Adresse;
 * `unklar`, `timeout`, `fehler` zählen ebenfalls nicht.
 */
export function istAuskunft(status: unknown): boolean {
  if (status === 'region') return true
  return typeof status === 'number' && status < 500 && status !== 403 && status !== 429
}

/** Unbrauchbare Adresse: 404 oder Regionssperre (eine endgültige Auskunft, nie eine Nichtauskunft). */
export function istTot(status: unknown): boolean {
  return status === 404 || status === 'region'
}

/** Der jüngste Befund je Seite (`adressKern`) — der ältere derselben Seite fällt weg. */
export function juengsteJeKern(befunde: Record<string, LinkBefund>): Map<string, LinkBefund> {
  const karte = new Map<string, LinkBefund>()
  for (const [url, befund] of Object.entries(befunde)) {
    const k = adressKern(url)
    const alt = karte.get(k)
    if (!alt || String(befund.geprueftAm ?? '') > String(alt.geprueftAm ?? '')) karte.set(k, befund)
  }
  return karte
}

/**
 * Frist für `unklar` in Tagen (18.12.2026): kürzer als die 30 Tage eines echten Befunds, weil `unklar` keiner ist
 * („Amazon hat nichts gezeigt“), aber nicht „sofort“: Der Wochenlauf fragt dieselbe Adresse sonst bei jedem Lauf
 * erneut, und Amazons Abwehr sieht Wiederholungen. Eine Woche = ein Wochenlauf, daher 7.
 */
export const UNKLAR_FRIST_TAGE = 7

/** Stichtag, vor dem `unklar` wieder fällig ist: heute minus Frist plus 1, damit der Lauf genau nach 7 Tagen es erfasst. */
export function unklarGrenze(heuteIso: string): string {
  const tag = new Date(`${heuteIso}T00:00:00Z`).getTime() - (UNKLAR_FRIST_TAGE - 1) * 86_400_000
  return new Date(tag).toISOString().slice(0, 10)
}

/**
 * Ob eine Adresse im Link-Lauf dran ist: nie geprüft oder 5xx (Dienst nicht erreichbar, sagt nichts über die
 * Adresse) sind beim nächsten Lauf wieder fällig, `unklar` vor `unklarAb` (`unklarGrenze`; ohne Angabe immer, wie
 * früher), alles andere erst nach `grenze` (ISO-Datum).
 */
export function istFaellig(alt: LinkBefund | undefined, grenze: string, unklarAb = '9999-12-31'): boolean {
  if (!alt) return true
  /* Ein vermerktes erstes Netflix-404 (`erstes404`) wartet auf die Zweitprüfung nach 2 Tagen und bleibt sofort fällig. */
  if (alt.status === 'unklar') return alt.erstes404 !== undefined || (alt.geprueftAm ?? '') < unklarAb
  if (typeof alt.status === 'number' && alt.status >= 500) return true
  return (alt.geprueftAm ?? 'z') < grenze
}

/**
 * Ein toter Befund, den jemand später auf genau dieser Seite widerlegt hat (`gesehen`: Adresskern → Tag, `handGesehenAm`), ist keiner mehr: `unklar`.
 * Amazon und Joyn rufen wir nicht mehr ab; ihre Befunde vom Herbst 2026 blieben sonst für immer (01.01.2027).
 */
export function ohneWiderlegte(jeKern: ReadonlyMap<string, LinkBefund>, gesehen: ReadonlyMap<string, string>): Map<string, LinkBefund> {
  return new Map([...jeKern].map(([k, b]) => [k, istTot(b.status) && (gesehen.get(k) ?? '') > String(b.geprueftAm ?? '') ? { ...b, status: 'unklar' } : b]))
}
