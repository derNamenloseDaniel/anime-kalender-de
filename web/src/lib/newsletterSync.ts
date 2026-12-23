import { useSyncExternalStore } from 'react'
import { dienstFetch } from './dienstFetch.ts'
import type { ServerStand } from './favoriten-vereinigen.ts'
import type { GesehenStand } from './gesehen-vereinigen.ts'
import { speicherLesen, speicherLoeschen, speicherSchreiben } from './speicher.ts'

/**
 * Hält die im Newsletter gespeicherten Favoriten aktuell.
 *
 * Das Grundproblem: Favoriten liegen im Browser, der Versanddienst kennt sie
 * nicht. Bei der Anmeldung werden sie einmal übergeben — änderte der Nutzer sie
 * danach, verschickte der Dienst weiter den alten Stand. Genau das behebt dies.
 *
 * Der Ablauf: Die Bestätigungsmail führt zurück auf die Seite und bringt einen
 * Abgleich-Schlüssel mit. Der bleibt im Browser liegen, und ab da meldet jede
 * Änderung an den Favoriten sich von selbst.
 *
 * Grenze, die bleibt: Der Schlüssel liegt in genau dem Browser, in dem
 * bestätigt wurde. Wer auf einem zweiten Gerät Favoriten setzt, muss dort
 * einmal den Abgleich-Link aus einer Mail öffnen. Ab da holt
 * `favoriten-abgleich.ts` bei jedem Öffnen auch den Serverstand (seit 23.11.2026;
 * vorher ging der Abgleich nur vom Gerät zum Server, das zweite Gerät veraltete).
 */
const TOKEN_KEY = 'newsletterSyncToken'
/* Eigener Schlüssel: der alte `newsletterSyncSent` war der letzte Upload dieses Geräts, nicht der gemeinsame Stand (23.11.2026). */
const BASIS_KEY = 'favoritenAbgleichBasis'
const GESEHEN_BASIS_KEY = 'gesehenAbgleichBasis'
const ALT_SENT_KEY = 'newsletterSyncSent'
const MAIL_KEY = 'newsletterMail'
export const WORKER_URL = import.meta.env?.VITE_NEWSLETTER_API ?? ''

/**
 * Der Verbindungszustand als **globaler** Wert, nicht als Einzelabfrage.
 *
 * Ob ein Newsletter hinterlegt ist, beeinflusst inzwischen mehrere Stellen der
 * Oberfläche: den Newsletter-Knopf im Kopf, den Merken-Hinweis im Detail-Panel,
 * die Newsletter-Seite selbst. Jede davon `localStorage` direkt lesen zu lassen
 * hätte zwei Fehler: Der Wert wäre an jeder Stelle ein anderer Schnappschuss,
 * und eine Änderung erreichte die anderen Stellen erst beim nächsten
 * Seitenaufbau.
 *
 * Umgesetzt als winziger Store mit `useSyncExternalStore`: Ein Schreibvorgang
 * benachrichtigt alle Abonnenten, und React zeichnet neu. Ein `storage`-Ereignis
 * genügt dafür nicht — das feuert nur in **anderen** Tabs, nicht in dem, der
 * geschrieben hat.
 */
export interface NewsletterVerbindung {
  verbunden: boolean
  mail?: string
}

const horcher = new Set<() => void>()
let stand: NewsletterVerbindung = lies()

function lies(): NewsletterVerbindung {
  const token = speicherLesen(TOKEN_KEY)
  return { verbunden: !!token, mail: speicherLesen(MAIL_KEY) }
}

function melden(): void {
  stand = lies()
  for (const h of horcher) h()
}

function abonnieren(cb: () => void): () => void {
  horcher.add(cb)
  // Andere Tabs melden sich über `storage` — dort greift der Browser selbst.
  const ausFremdemTab = () => melden()
  window.addEventListener('storage', ausFremdemTab)
  return () => {
    horcher.delete(cb)
    window.removeEventListener('storage', ausFremdemTab)
  }
}

/** Der aktuelle Verbindungszustand, überall in der Oberfläche gleich. */
export function useNewsletterVerbindung(): NewsletterVerbindung {
  return useSyncExternalStore(
    abonnieren,
    () => stand,
    // Beim Vorabrendern gibt es keinen `localStorage`.
    () => ({ verbunden: false }),
  )
}

export function getSyncToken(): string | undefined {
  return speicherLesen(TOKEN_KEY)
}

export function setSyncToken(token: string): void {
  speicherSchreiben(TOKEN_KEY, token)
  melden()
}

/** Stand des letzten erfolgreichen Abgleichs (Basis der Vereinigung); `null` = noch nie. */
export const gesendeterStand = (): string | null => speicherLesen(BASIS_KEY) ?? null
export const merkeGesendet = (text: string): void => void speicherSchreiben(BASIS_KEY, text)
/** Dasselbe für „gesehen bis“. */
export const gesehenBasis = (): string | null => speicherLesen(GESEHEN_BASIS_KEY) ?? null
export const merkeGesehenBasis = (text: string): void => void speicherSchreiben(GESEHEN_BASIS_KEY, text)
export const vergissAltenSendestand = (): void => void speicherLoeschen(ALT_SENT_KEY)

export function clearSyncToken(): void {
  speicherLoeschen(TOKEN_KEY)
  speicherLoeschen(BASIS_KEY)
  speicherLoeschen(GESEHEN_BASIS_KEY)
  speicherLoeschen(ALT_SENT_KEY)
  speicherLoeschen(MAIL_KEY)
  melden()
}

/**
 * Die Adresse, an die wir schreiben — damit die Seite sie nennen kann.
 *
 * Ohne sie musste jeder Hinweis im Konjunktiv bleiben („falls du ein Abo
 * hast"). Mit ihr steht dort, was tatsächlich passiert: „Wir informieren dich
 * über deine hinterlegte Newsletter-E-Mail-Adresse: …".
 *
 * Sie liegt neben dem Abgleich-Schlüssel im selben Browser und wird mit ihm
 * zusammen gelöscht. Der Dienst liefert sie nur gegen diesen Schlüssel aus.
 */
export function setSyncMail(mail: string): void {
  speicherSchreiben(MAIL_KEY, mail)
  melden()
}

/** Sendet die Liste und meldet, ob der Schlüssel noch gilt. */
/** `ersetzen` nur nach Abholen und Vereinigen (Abgleich); sonst vereinigt der Dienst mit seinem Stand. */
export async function pushFavorites(token: string, favorites: number[], ersetzen: boolean, gesehen?: GesehenStand): Promise<number> {
  const res = await dienstFetch(`${WORKER_URL}/favorites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, favorites, ak: 1, ersetzen, gesehen }),
  })
  const body = (await res.json()) as { ok?: boolean; count?: number; error?: string }
  if (res.status === 404) {
    // Abo gelöscht oder Schlüssel ungültig — dann hat der Browser hier nichts
    // mehr zu suchen.
    clearSyncToken()
    throw new Error(body.error ?? 'Abo nicht mehr vorhanden')
  }
  if (!res.ok || !body.ok) throw new Error(body.error ?? 'Abgleich fehlgeschlagen')
  return body.count ?? favorites.length
}

/**
 * Holt die gespeicherten Favoriten — der Rückweg.
 *
 * Bis zum 14.08.2026 ging der Abgleich nur in eine Richtung: Der Dienst kannte
 * die Liste jedes Abonnenten, gab sie aber nie heraus. Wer seine Browserdaten
 * löschte oder das Gerät wechselte, verlor sie deshalb, obwohl sie da waren.
 */
export const pullFavorites = async (token: string): Promise<number[]> => (await pullStand(token)).favoriten

/** Favoriten und „gesehen bis“ in einem Abruf; `gesehen` fehlt bei einem Dienst, der es noch nicht kennt. */
export async function pullStand(token: string): Promise<ServerStand> {
  const res = await dienstFetch(`${WORKER_URL}/favorites?token=${encodeURIComponent(token)}`)
  const body = (await res.json()) as {
    ok?: boolean
    favorites?: number[]
    gesehen?: GesehenStand
    email?: string
    error?: string
  }
  if (res.status === 404) {
    clearSyncToken()
    throw new Error(body.error ?? 'Abo nicht mehr vorhanden')
  }
  if (!res.ok || !body.ok) throw new Error(body.error ?? 'Abruf fehlgeschlagen')
  // Der Dienst liefert die Adresse mit; sie bleibt hier liegen, damit die
  // Oberfläche sie nennen kann, statt im Konjunktiv zu bleiben.
  if (body.email) setSyncMail(body.email)
  return { favoriten: body.favorites ?? [], gesehen: body.gesehen }
}

/**
 * Fordert die Mail mit dem Code an, der ein Gerät verbindet (`geraet-code.ts`).
 *
 * Die Antwort ist **immer dieselbe**, auch bei unbekannter Adresse — sonst
 * ließe sich damit herausfinden, wer abonniert hat. Der Aufrufer bekommt
 * deshalb nichts zurück, was er auswerten könnte.
 */
export async function requestRestore(email: string): Promise<void> {
  const res = await dienstFetch(`${WORKER_URL}/restore`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  const body = (await res.json()) as { ok?: boolean; error?: string }
  // Nur echte Eingabefehler (ungültige Adresse) werden gemeldet.
  if (!res.ok || !body.ok) throw new Error(body.error ?? 'Anfrage fehlgeschlagen')
}

/** Meldet eine Adresse an; der Dienst schickt die Bestätigungsmail (Double-Opt-in). */
export async function subscribe(daten: { email: string; frequency: string; platforms: string[]; favorites: number[] }): Promise<void> {
  const res = await dienstFetch(`${WORKER_URL}/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...daten, ak: 1 }),
  })
  const body = (await res.json()) as { ok?: boolean; error?: string }
  if (!res.ok || !body.ok) throw new Error(body.error ?? 'Unbekannter Fehler')
}

/**
 * Beendet das Abo, zu dem dieser Browser den Schlüssel hat.
 *
 * Der Schlüssel wird danach gelöscht — sonst zeigte die Seite weiter eine
 * Verbindung zu einem Abo, das es nicht mehr gibt.
 */
export async function unsubscribeByToken(token: string): Promise<void> {
  const res = await dienstFetch(`${WORKER_URL}/unsubscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  const body = (await res.json()) as { ok?: boolean; error?: string }
  if (!res.ok || !body.ok) throw new Error(body.error ?? 'Abmelden fehlgeschlagen')
  clearSyncToken()
}

/**
 * Bittet den Browser, den lokalen Speicher nicht von allein zu räumen.
 *
 * Ohne das löscht iOS-Safari den Speicher nach **sieben Tagen ohne Besuch** —
 * die Intelligent Tracking Prevention macht keinen Unterschied zwischen einem
 * Werbe-Cookie und einer Merkliste. Für eine Seite, deren Zweck das Warten auf
 * einen Termin in Monaten ist, ist das die schlimmste Variante: Man merkt sich
 * etwas, kommt in drei Wochen wieder, und alles ist weg.
 *
 * Schützt **nicht** vor dem Löschen von Hand — das soll es auch nicht. Dafür
 * gibt es die Wiederherstellung per Mail.
 */
export function speicherSichern(): void {
  void navigator.storage?.persist?.().catch(() => undefined)
}

/** Die Einstellungen eines verbundenen Abos. */
export interface Einstellungen {
  email: string
  frequency: 'daily' | 'weekly'
  platforms: string[]
  /**
   * Auch melden, wenn zu einer gemerkten **Reihe** etwas Neues erscheint.
   *
   * Wer die letzte Staffel gemerkt hat, erfährt sonst nie von der nächsten — sie
   * ist ein eigener Titel, und den kann noch niemand gemerkt haben.
   */
  franchiseHinweis?: boolean
}

/**
 * Holt Rhythmus, Plattformen und Adresse zum verbundenen Browser.
 *
 * Damit zeigt die Newsletter-Seite einem Abonnenten seinen tatsächlichen Stand,
 * statt ihm dasselbe Anmeldeformular vorzulegen wie einem Fremden (Daniel,
 * 15.08.2026).
 */
export async function ladeEinstellungen(token: string): Promise<Einstellungen> {
  if (!WORKER_URL) throw new Error('Der Newsletter-Dienst ist in dieser Installation nicht verbunden.')
  const res = await dienstFetch(`${WORKER_URL}/prefs?token=${encodeURIComponent(token)}`)
  const body = await alsJson<Partial<Einstellungen> & { ok?: boolean; error?: string }>(res)
  /**
   * Ein 404 von hier wird **nachgeprüft**, nicht geglaubt und nicht ignoriert.
   *
   * Er heißt zweierlei: „dieses Abo gibt es nicht" oder „diesen Endpunkt gibt es
   * nicht". Am 15.08.2026 war es das Zweite — der Client sprach `/prefs` an,
   * bevor der Worker die Route hatte, und trennte Daniels Browser. Die Antwort
   * darauf war, hier **gar nichts** mehr zu löschen. Das erzeugte am 18.08.2026
   * den umgekehrten Fehler: Nach einer Abmeldung aus der Mail behauptete die
   * Seite oben „gehört zu keinem aktiven Abo" und unten „dieser Browser ist mit
   * deinem Abo verbunden" — und zwar dauerhaft, denn niemand fragte je die
   * Stelle, die es wissen muss.
   *
   * Beides löst derselbe Griff: einen zweiten Beleg holen. Über den Bestand
   * eines Abos entscheidet `/favorites`; sagt auch die Route „kenne ich nicht",
   * räumt sie den Schlüssel selbst weg, und die Oberfläche zeigt wieder den
   * Anmeldezustand. Antwortet sie dagegen normal, fehlt hier nur ein Endpunkt —
   * dann bleibt alles, wie es ist.
   */
  if (res.status === 404) {
    try {
      await pullFavorites(token)
    } catch {
      // `pullFavorites` hat bei einem 404 bereits abgeräumt. Ein anderer Fehler
      // (offline, Zeitüberschreitung) beweist nichts und ändert deshalb nichts.
    }
    throw new Error(
      getSyncToken()
        ? (body.error ?? 'Einstellungen sind gerade nicht abrufbar.')
        : 'Dieses Abo gibt es nicht mehr — dieser Browser ist jetzt getrennt.',
    )
  }
  if (!res.ok || !body.ok) throw new Error(body.error ?? 'Abruf fehlgeschlagen')
  if (body.email) setSyncMail(body.email)
  return {
    email: body.email ?? '',
    frequency: body.frequency === 'daily' ? 'daily' : 'weekly',
    platforms: body.platforms ?? [],
  }
}

/** Schreibt geänderte Einstellungen zurück. */
export async function speichereEinstellungen(
  token: string,
  werte: { frequency: 'daily' | 'weekly'; platforms: string[]; franchiseHinweis?: boolean },
): Promise<void> {
  if (!WORKER_URL) throw new Error('Der Newsletter-Dienst ist in dieser Installation nicht verbunden.')
  const res = await dienstFetch(`${WORKER_URL}/prefs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...werte }),
  })
  const body = await alsJson<{ ok?: boolean; error?: string }>(res)
  if (!res.ok || !body.ok) throw new Error(body.error ?? 'Speichern fehlgeschlagen')
}

/**
 * Antwort als JSON lesen, ohne bei HTML in eine rohe Ausnahme zu laufen.
 *
 * Ohne `VITE_NEWSLETTER_API` zeigt jede dieser Adressen auf den eigenen
 * Entwicklungsserver, und der liefert die Startseite. `res.json()` warf dann
 * „Unexpected token '<'", und genau dieser Satz stand als Fehlermeldung in der
 * Oberfläche (15.08.2026).
 */
async function alsJson<T>(res: Response): Promise<T> {
  const text = await res.text()
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error('Der Newsletter-Dienst hat unerwartet geantwortet.')
  }
}

/**
 * Die Adresse des persönlichen Kalender-Feeds (nur Favoriten). Ein 404 löscht hier
 * **nichts**: Ist der Worker noch nicht ausgeliefert, antwortet er auf die neue Route
 * genauso — und das ist kein erloschenes Abo (CLAUDE.md, „Der Worker läuft dem
 * Web-Client immer hinterher").
 */
export async function favoritenFeedAdresse(token: string, neu = false): Promise<string> {
  const res = await dienstFetch(`${WORKER_URL}/feed-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, neu }),
  })
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; feedToken?: string; error?: string }
  if (!res.ok || !body.feedToken) throw new Error(body.error ?? 'Feed-Adresse nicht verfügbar')
  return `${WORKER_URL}/feed/favoriten.ics?k=${encodeURIComponent(body.feedToken)}`
}
