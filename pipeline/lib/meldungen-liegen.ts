/**
 * **Keine Meldung liegt ohne Grund** (24.12.2026, Issue 8065). Der Lauf schreibt je offen bleibender Meldung den Grund nach
 * `data/meldungen-liegen.json`; `tools/briefkasten-wache.mjs` meldet, was länger als 7 Tage liegt und dort fehlt. Vorher stand der
 * Grund nur in Log und Arbeitsliste, je Adresse: Eine Meldung, die ein Zweig still übersprang, fiel nicht auf.
 *
 * Endgültig verworfen (abgehakt nach dem Commit, hier mit Grund vermerkt, nichts gelöscht) wird nur eine Meldung, an der sich
 * nichts mehr ändern kann: „nicht verfügbar“ (bei ADN auch „kein Deutsch“) zu einer Titelseite, die bei uns nirgends steht.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from './util.ts'
import type { OhneZuordnung } from './meldungen-liste.ts'

export const LIEGEN_DATEI = 'data/meldungen-liegen.json'
export const GRUND_WEG = '„nicht verfügbar“ zu einer Adresse, die bei uns nirgends steht'
export const GRUND_OHNE_DEUTSCH = '„kein Deutsch“ zu einer Adresse, die bei uns nirgends steht'
export const GRUND_UMLEITUNG = 'Netflix-Umleitung aus dem Fehltakt, zählt nicht'

type Meldung = { id: number; url: string; plattform: string; befund: string }
export type Verworfen = { id: number; url: string; plattform: string; grund: string; am: string }

/**
 * Warum eine Gruppe (eine Adresse ohne Titel) endgültig verworfen wird, sonst null: Sie sagt nur „weg“, bei ADN auch „kein Deutsch“, und
 * wir führen dort keinen Weg, den das ändern könnte (01.01.2027: neun ADN-Serien mit Untertiteln, 78 Meldungen). ADN nennt den Namen aus
 * seinem Katalog; bei Amazon verfehlt der Vergleich eigene Titel („Megalo Box (Megalobox)“). Ähnelt der Name einem Titel, liegt sie
 * weiter: unsicher ist nicht verworfen.
 */
export function grundNirgends(gruppe: readonly Meldung[], unbekannt: boolean, vorschlaege: readonly number[]): string | null {
  if (unbekannt || vorschlaege.length || gruppe.some((m) => m.url.includes('/s?k='))) return null
  if (gruppe.every((m) => m.befund === 'weg')) return GRUND_WEG
  return gruppe.every((m) => m.befund === 'weg' || (m.befund === 'kein_dub' && m.plattform === 'adn')) ? GRUND_OHNE_DEUTSCH : null
}

/** Der Grund eines Eintrags der Arbeitsliste: die Handlung, sonst was der Namensvergleich ergab. */
export function grundVon(o: Pick<OhneZuordnung, 'zuTun' | 'name' | 'url' | 'vorschlag'>): string {
  if (o.zuTun) return o.zuTun
  const name = o.name ? `„${o.name}“` : `der Seite ${o.url}`
  if (!o.vorschlag.length) return `Kein Titel passt zu ${name}: Titel suchen, sonst anlegen`
  return o.vorschlag.length > 1 ? `Mehrere Titel passen zu ${name}: Folgen vergleichen` : `Nur ein ähnlicher Name zu ${name}: Folgen vergleichen`
}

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

/** Je liegender Meldung Anbieter und Titel ihrer Gruppe („primevideo 20,21“); daraus zählt `tools/zuordner-ursachen.mjs` den Nutzen. */
export function bezuegeJeMeldung(abschnitte: readonly { gruppe: readonly Meldung[]; ab: number }[], liste: readonly OhneZuordnung[], gruende: ReadonlyMap<number, string>): Map<number, string> {
  const bezuege = new Map<number, string>()
  abschnitte.forEach(({ gruppe, ab }, i) => {
    const titel = [...new Set(liste.slice(ab, abschnitte[i + 1]?.ab ?? liste.length).flatMap((o) => o.vorschlag))].sort((a, b) => a - b)
    if (!titel.length) return
    for (const m of gruppe) if (gruende.has(m.id)) bezuege.set(m.id, `${m.plattform} ${titel.join(',')}`)
  })
  return bezuege
}

/** Wert → Meldungsnummern, nach Nummer sortiert. */
function gebuendelt(jeMeldung: ReadonlyMap<number, string>): Record<string, number[]> {
  const bund: Record<string, number[]> = {}
  for (const [id, wert] of [...jeMeldung].sort((a, b) => a[0] - b[0])) (bund[wert] ??= []).push(id)
  return bund
}

/** Nach Grund gebündelt und sortiert (kleine Datei, gleicher Stand ergibt gleichen Inhalt); die Verworfenen sammeln sich an. */
export function schreibeLiegen(gruende: ReadonlyMap<number, string>, verworfen: readonly Verworfen[], datei = resolve(ROOT, LIEGEN_DATEI), bezuege: ReadonlyMap<number, string> = new Map()): void {
  const liegt = gebuendelt(gruende)
  const bezug = bezuege.size ? gebuendelt(bezuege) : undefined
  const bisher: Verworfen[] = existsSync(datei) ? (JSON.parse(readFileSync(datei, 'utf8')).verworfen ?? []) : []
  const bekannt = new Set(bisher.map((v) => v.id))
  const alle = [...bisher, ...verworfen.filter((v) => !bekannt.has(v.id))]
  writeFileSync(datei, JSON.stringify({ liegt, bezug, verworfen: alle }, null, 1) + '\n')
}
