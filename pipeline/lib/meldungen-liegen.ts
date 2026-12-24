/**
 * **Keine Meldung liegt ohne Grund** (24.12.2026, Issue 8065). Der Lauf schreibt je offen bleibender Meldung den Grund nach
 * `data/meldungen-liegen.json`; `tools/briefkasten-wache.mjs` meldet, was länger als 7 Tage liegt und dort fehlt. Vorher stand der
 * Grund nur in Log und Arbeitsliste, je Adresse: Eine Meldung, die ein Zweig still übersprang, fiel nicht auf.
 *
 * Endgültig verworfen (abgehakt nach dem Commit, hier mit Grund vermerkt, nichts gelöscht) wird nur eine Meldung, an der sich
 * nichts mehr ändern kann: „nicht verfügbar“ zu einer Titelseite, die bei uns nirgends steht.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from './util.ts'
import type { OhneZuordnung } from './meldungen-liste.ts'

export const LIEGEN_DATEI = 'data/meldungen-liegen.json'
export const GRUND_WEG = '„nicht verfügbar“ zu einer Adresse, die bei uns nirgends steht'
export const GRUND_UMLEITUNG = 'Netflix-Umleitung aus dem Fehltakt, zählt nicht'

type Meldung = { id: number; url: string; plattform: string; befund: string }
export type Verworfen = { id: number; url: string; plattform: string; grund: string; am: string }

/** Eine Gruppe (eine Adresse ohne Titel), die nur „weg“ sagt. Ähnelt der Name einem Titel, liegt sie weiter: unsicher ist nicht verworfen. */
export const wegNirgends = (gruppe: readonly Meldung[], unbekannt: boolean, vorschlaege: readonly number[]): boolean =>
  !unbekannt && !vorschlaege.length && !gruppe.some((m) => m.url.includes('/s?k=')) && gruppe.every((m) => m.befund === 'weg')

/** Der Grund eines Eintrags der Arbeitsliste: die Handlung, sonst der Name, der den Grund mitträgt. */
const grundVon = (o: OhneZuordnung): string => o.zuTun ?? `nicht zugeordnet: ${o.name || o.url}`

/**
 * Je offen bleibender Meldung der Grund ihrer Gruppe. `abschnitte` nennt je Gruppe, ab welchem Eintrag der Arbeitsliste ihre
 * Gründe stehen. Ohne Eintrag bleibt die Meldung ohne Grund und fehlt in der Datei.
 */
export function gruendeJeMeldung(abschnitte: readonly { gruppe: readonly Meldung[]; ab: number }[], liste: readonly OhneZuordnung[], erledigt: ReadonlySet<number>): Map<number, string> {
  const gruende = new Map<number, string>()
  abschnitte.forEach(({ gruppe, ab }, i) => {
    const eigene = liste.slice(ab, abschnitte[i + 1]?.ab ?? liste.length)
    if (!eigene.length) return
    const grund = [...new Set(eigene.map(grundVon))].join('; ')
    for (const m of gruppe) if (!erledigt.has(m.id)) gruende.set(m.id, grund)
  })
  return gruende
}

/** Nach Grund gebündelt und sortiert (kleine Datei, gleicher Stand ergibt gleichen Inhalt); die Verworfenen sammeln sich an. */
export function schreibeLiegen(gruende: ReadonlyMap<number, string>, verworfen: readonly Verworfen[], datei = resolve(ROOT, LIEGEN_DATEI)): void {
  const liegt: Record<string, number[]> = {}
  for (const [id, grund] of [...gruende].sort((a, b) => a[0] - b[0])) (liegt[grund] ??= []).push(id)
  const bisher: Verworfen[] = existsSync(datei) ? (JSON.parse(readFileSync(datei, 'utf8')).verworfen ?? []) : []
  const bekannt = new Set(bisher.map((v) => v.id))
  const alle = [...bisher, ...verworfen.filter((v) => !bekannt.has(v.id))]
  writeFileSync(datei, JSON.stringify({ liegt, verworfen: alle }, null, 1) + '\n')
}
