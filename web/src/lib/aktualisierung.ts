import { meldeNeueVersion, neueVersionVerfuegbar } from './neue-version.ts'

declare const __APP_VERSION__: string | undefined
const MEINE_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'
export const ENTPRELL_MS = 2 * 60_000 // Rückkehr zum Tab fragt höchstens alle 2 min
export const TAKT_MS = 10 * 60_000 // solange der Tab sichtbar ist, fragt die Seite in diesem Takt (Browser-Cache der Seite: max-age=600)

/**
 * **Neuer Code wird erkannt, die Seite lädt nie selbst neu** (Daniel, 15.12.2026; vorher 08.10.2026: automatisches Neuladen beim Laden, nach Pause und bei veraltetem Chunk,
 * sichtbar als Neuladen beim Tabwechsel). Nach einem Deploy hält der Browser die alte Seite bis zu zehn Minuten (`max-age=600` bei GitHub Pages). Der Bau legt deshalb
 * `version.json` ab (Commit-Kennung); die Seite fragt sie mit eindeutiger Adresse und ohne Cache ab: beim Laden, bei der Rückkehr zum Tab (entprellt, `ENTPRELL_MS`) und im Takt
 * (`TAKT_MS`), solange der Tab sichtbar ist — im verborgenen Tab gibt es keine Anfrage. Weicht die Kennung vom eigenen Stand ab (oder lädt ein Chunk nicht mehr, `vite:preloadError`),
 * setzt die Erkennung den Zustand `neue-version.ts`; der Hinweis im Kopf bietet das Neuladen an (`neu-laden.ts`).
 */
async function neuesteVersion(): Promise<string | undefined> {
  try {
    const antwort = await fetch(`${import.meta.env?.BASE_URL ?? '/'}version.json?t=${Date.now()}`, { cache: 'no-store' })
    return antwort.ok ? ((await antwort.json()) as { v?: string }).v : undefined
  } catch {
    return undefined
  }
}

/** Was bei erkannter neuer Fassung geschieht (Standard: Zustand setzen, der Hinweis erscheint). */
export type Reaktion = (version: string) => void

async function pruefe(reaktion: Reaktion): Promise<void> {
  if (neueVersionVerfuegbar()) return // schon gemeldet: keine weitere Anfrage
  const neu = await neuesteVersion()
  if (neu && neu !== MEINE_VERSION) reaktion(neu)
}

export type Uhr = { jetzt: () => number; setze: (f: () => void, ms: number) => number; loesche: (id: number) => void }
export const ECHTE_UHR: Uhr = { jetzt: () => Date.now(), setze: (f, ms) => window.setTimeout(f, ms), loesche: (id) => window.clearTimeout(id) }

/**
 * Handy-Tabs und die installierte App bleiben Stunden offen und werden nie „geladen". Gefragt wird, wenn der Tab sichtbar ist: sofort beim Start, bei jeder Rückkehr (höchstens
 * alle `ENTPRELL_MS`) und im Takt `TAKT_MS`. Wird der Tab verborgen, fällt der Takt-Timer; im verborgenen Tab läuft nichts.
 * Zusagen (Test `pipeline/check-aktualisierung-verborgen.ts`): keine Anfrage im verborgenen Tab, Rückkehr entprellt, Takt nur sichtbar, kein doppelter Timer.
 */
export function pruefeImTakt(doc: Pick<Document, 'hidden' | 'addEventListener'>, pruefeJetzt: () => void, uhr: Uhr = ECHTE_UHR): void {
  let zuletzt = -Infinity
  let timer: number | undefined
  const stoppe = () => {
    if (timer !== undefined) uhr.loesche(timer)
    timer = undefined
  }
  const frage = () => {
    zuletzt = uhr.jetzt()
    pruefeJetzt()
  }
  const takt = () => {
    stoppe()
    timer = uhr.setze(() => {
      timer = undefined
      if (doc.hidden) return
      frage()
      takt()
    }, TAKT_MS)
  }
  const sichtbar = () => {
    if (uhr.jetzt() - zuletzt >= ENTPRELL_MS) frage()
    takt()
  }
  doc.addEventListener('visibilitychange', () => (doc.hidden ? stoppe() : sichtbar()))
  if (!doc.hidden) sichtbar()
}

export function pruefeVersionBeimLaden(reaktion: Reaktion = () => meldeNeueVersion()): void {
  if (import.meta.env?.DEV || MEINE_VERSION === 'dev') return
  pruefeImTakt(document, () => void pruefe(reaktion))
  // Alter Stand verweist auf Chunks, die der Deploy gelöscht hat: Hinweis zeigen statt neu zu laden (`lazy-mit-rueckfall.tsx` fängt den Import ab).
  window.addEventListener('vite:preloadError', (e) => {
    e.preventDefault()
    reaktion('chunk')
  })
}
