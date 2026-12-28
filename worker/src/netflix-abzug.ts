/**
 * **Den Abzug eines Netflix-Titels annehmen und herausgeben** (28.12.2026, Issue 8582). Form: `shared/netflix-abzug.ts`.
 *
 * Der Worker deutet nichts: Er legt den Abzug ab, wie er kommt, auch ohne Staffel. Welche Staffel das bei uns ist, entscheidet der Bau.
 *
 * ## Ablage ohne Migration
 *
 * Eine eigene Zeile je Titel in `titel_zeile`: `plattform` = `netflix-abzug`, `url` = `netflix-abzug:<Kennung>`, der Abzug als Feld `a`
 * in `daten`, die Folgenliste `f` leer. Die Sicht `pruefung_titel` liest nur `f`, zeigt also keine Folge doppelt, und weil die Adresse eine
 * andere ist, verdrängt die Zeile keine Altzeilen (`NICHT_VERDRAENGT`) und ändert keine Folge der bisherigen Meldungen. `prime_folge.roh` taugt
 * nicht: je Folge eine Zeile mit drei Indexen und höchstens 8.000 Zeichen. Der Vorsatz macht aus „alle Abzüge“ einen Bereich des Primärschlüssels.
 *
 * Geschrieben: 2 Zeilen beim ersten Abzug (Tabelle, Index auf `nr`), 1 bei jeder Änderung, 0 bei gleichem Inhalt am selben Tag.
 */
import { type Env } from './env.ts'
import { jetztIso } from './werte.ts'
import { ereignisSenden } from './ereignisse.ts'
import { berlinTag, holeListenbauAm } from './pruefung-unveraendert.ts'
import { leereDaten } from './titelzeile-format.ts'
import { aendereTitelzeile } from './titelzeile-zeile.ts'
import { ABZUG_PLATTFORM, ABZUG_VORSATZ, reiheAus } from './netflix-abzug-schluessel.ts'
import { abzugMangel, gleicherAbzug, mischeAbzug, ohneBeiwerk, type NetflixAbzug } from '../../shared/netflix-abzug.ts'

/** D1 nimmt höchstens 2.000.000 Byte je Wert; darüber gehen Beschreibung und übrige Felder, nie Folgen oder Ton. */
export const ABZUG_HOECHSTENS = 1_900_000
/** So viele Titel je Antwort: ein großer Abzug hat bis zu 1,9 MB, der Worker 128 MB Speicher. */
export const ABZUG_SEITE = 10

/** Passt in eine D1-Zeile: ganz, sonst ohne Beschreibung und übrige Felder, mit Vermerk. */
export function passendGemacht(a: NetflixAbzug, hoechstens = ABZUG_HOECHSTENS): NetflixAbzug {
  const bytes = new TextEncoder().encode(JSON.stringify(a)).length
  if (bytes <= hoechstens) return a
  console.warn(`Netflix-Abzug ${a.reihe}: ${bytes} Byte, ohne Beschreibung und übrige Felder abgelegt`)
  return { ...ohneBeiwerk(a), gekuerzt: true }
}

/** Gleicher Inhalt: den Zeitpunkt nur nachziehen, wo ein Leser ihn sieht (neuer Tag, oder älter als der Listenbau), wie `titelzeile-auffrischen.ts`. */
async function nochFrisch(env: Env, am: string | undefined, jetzt: string): Promise<boolean> {
  if (!am || berlinTag(am) !== berlinTag(jetzt)) return false
  const bau = await holeListenbauAm(env)
  return !(bau && am < bau)
}

type Kontext = { env: Env; ctx: ExecutionContext<unknown> | undefined; antwort: (body: unknown, status?: number) => Response }

/** `POST /pruefung` mit `abzug`: die Antwort; `null`, wenn die Meldung keinen Abzug trägt (bisheriger Weg). */
export async function abzugOderNull({ env, ctx, antwort }: Kontext, daten: Record<string, unknown>): Promise<Response | null> {
  if (daten.abzug === undefined) return null
  const reihe = reiheAus(daten.url)
  if (daten.plattform !== 'netflix' || reihe === null) return antwort({ error: 'abzug braucht plattform netflix und eine Titeladresse' }, 400)
  const mangel = abzugMangel(daten.abzug)
  if (mangel) return antwort({ error: mangel }, 400)
  const jetzt = jetztIso()
  const neu = { ...(daten.abzug as NetflixAbzug), reihe }
  const ergebnis = await aendereTitelzeile(env, { url: ABZUG_VORSATZ + reihe, plattform: ABZUG_PLATTFORM }, async (alt) => {
    const a = passendGemacht(mischeAbzug(alt?.a, neu, jetzt))
    if (alt?.a && gleicherAbzug(alt.a, a) && (await nochFrisch(env, alt.a.am, jetzt))) return null
    return { ...leereDaten(), a }
  })
  if (ergebnis === 'belegt') return antwort({ error: 'Titelzeile gerade belegt, bitte wiederholen' }, 503)
  if (ergebnis === 'unveraendert') return antwort({ ok: true, abzug: reihe, unveraendert: true })
  ctx?.waitUntil(ereignisSenden(env, 'pruefung', { plattform: 'netflix' }))
  return antwort({ ok: true, abzug: reihe })
}

/**
 * `?abzug=1&seit=<Zeitpunkt>&nach=<Schlüssel>`: die Abzüge ab `seit`, seitenweise. Gelesen wird nur der Bereich des Vorsatzes im
 * Primärschlüssel, nicht die ganze Tabelle. `weiter` ist bei voller Seite der letzte Schlüssel, sonst `null`.
 */
export async function abzuegeFuerBau(env: Env, seit: string, nach: string): Promise<{ abzuege: NetflixAbzug[]; weiter: string | null }> {
  const { results } = await env.DB.prepare(
    `SELECT url, daten FROM titel_zeile WHERE url > ?1 AND url < '${ABZUG_PLATTFORM};' AND gemeldet_am >= ?2 ORDER BY url LIMIT ?3`,
  )
    .bind(nach.startsWith(ABZUG_VORSATZ) ? nach : ABZUG_VORSATZ, seit, ABZUG_SEITE)
    .all<{ url: string; daten: string }>()
  const zeilen = results ?? []
  const abzuege = zeilen.flatMap((z) => (JSON.parse(z.daten) as { a?: NetflixAbzug }).a ?? [])
  return { abzuege, weiter: zeilen.length === ABZUG_SEITE ? zeilen.at(-1)!.url : null }
}
