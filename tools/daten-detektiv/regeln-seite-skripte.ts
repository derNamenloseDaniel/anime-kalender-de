/**
 * Seiten-Detektiv DD-65 (27.12.2026): Jeder fremde Host, von dem die Live-Seite ein Skript lädt, steht in `fremde-skripte.ts`, und der ausgelieferte
 * Datenschutztext nennt seinen Anbieter. Anlass: Cloudflare setzte einen Besucherzähler am Rand ein, der Text sagte „keine Analyse-Werkzeuge“.
 * Die Messung (gerenderte Live-Seite) macht `tools/seiten-skripte.mjs`. Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-skripte.md`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { FREMDE_SKRIPTE, type FremdesSkript } from './fremde-skripte.ts'
import { regel, type Regel, type Treffer } from './regel.ts'

/** Ergebnisdatei von `tools/seiten-skripte.mjs`; mit `fehler` gilt die Messung als gescheitert. */
export interface LiveSkripte { fremde: { host: string; seite: string }[]; datenschutz: string; fehler?: string }

/** Ohne Angabe nicht gemessen (Handlauf); eine angegebene, aber fehlende Datei ist eine gescheiterte Messung. */
export function ladeLiveSkripte(pfad: string | undefined): LiveSkripte | undefined {
  if (pfad === undefined) return undefined
  if (!existsSync(pfad)) return { fremde: [], datenschutz: '', fehler: 'Ergebnisdatei fehlt' }
  return JSON.parse(readFileSync(pfad, 'utf8')) as LiveSkripte
}

const glatt = (text: string): string => text.replace(/\s+/g, ' ')

export function fremdeSkripte({ liveSkripte: live }: { liveSkripte?: LiveSkripte }, liste: readonly FremdesSkript[] = FREMDE_SKRIPTE): Regel {
  const als = (geprueft: number, treffer: Treffer[]): Regel =>
    regel('DD-65', 'Fremdes Skript ohne Eintrag im Datenschutztext', 'Browser lädt ein fremdes Skript, von dem der Datenschutztext nichts sagt', geprueft, treffer)
  if (!live) return { ...als(0, []), hinweis: 'nicht gemessen (ohne --skripte)' }
  if (live.fehler) return als(0, [{ schluessel: 'messung', text: `Live-Seite nicht geprüft: ${live.fehler}` }])
  const bekannt = new Set(liste.map((e) => e.host))
  const text = glatt(live.datenschutz)
  const unbekannt = live.fremde.filter((f) => !bekannt.has(f.host))
  const ungenannt = liste.filter((e) => !text.includes(e.nennung))
  return als(liste.length + unbekannt.length, [
    ...unbekannt.map((f) => ({ schluessel: `host:${f.host}`, text: `Skript von ${f.host} geladen, Host fehlt in tools/daten-detektiv/fremde-skripte.ts`, ort: f.seite })),
    ...ungenannt.map((e) => ({ schluessel: `nennung:${e.host}`, text: `Datenschutztext nennt „${e.nennung}“ nicht (Skript von ${e.host})`, ort: '/#/datenschutz' })),
  ])
}
