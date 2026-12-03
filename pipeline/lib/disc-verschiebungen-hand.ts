/**
 * Verschiebungen, die nur in den Handdateien stehen: Die Tabelle eines Sammelartikels liegt nicht in
 * `data/proposals/anime2you.json` (Artikel nicht abgerufen oder aus dem Bestand gefallen), oder ihre Zeile trägt einen
 * anderen Namen als unser Eintrag. Dieselbe Form wie ein Vorschlag, damit `verschiebungenAnwenden` sie wie die
 * abgerufenen Artikel verkettet — der Titel einer Zeile ist hier unser Name (`discSchluessel`).
 */
import { readJson } from './util.ts'
import { discSchluessel, type VerschiebungsArtikel } from './disc-verschiebungen.ts'

export function verschiebungsArtikelVonHand(pfad = 'data/disc-verschiebungen-hand.json'): VerschiebungsArtikel[] {
  const hand = readJson<{ artikel?: VerschiebungsArtikel[] }>(pfad, { artikel: [] })
  if (!Array.isArray(hand.artikel)) throw new Error(`${pfad}: Feld „artikel“ fehlt oder ist keine Liste`)
  return hand.artikel
}

/** Bestand plus Handzeilen; eine Handzeile, die der Bestand schon trägt (gleiche URL, Name, alt, neu), fällt weg — der Bestand gewinnt. */
export function mitHandartikeln(bestand: VerschiebungsArtikel[], hand: VerschiebungsArtikel[]): VerschiebungsArtikel[] {
  const zeile = (url: string, v: { titel: string; alt: string; neu: string }): string => [url, discSchluessel(v.titel), v.alt, v.neu].join('|')
  const vorhanden = new Set(bestand.flatMap((a) => (a.verschiebungen ?? []).map((v) => zeile(a.articleUrl, v))))
  const uebrig = hand
    .map((a) => ({ ...a, verschiebungen: (a.verschiebungen ?? []).filter((v) => !vorhanden.has(zeile(a.articleUrl, v))) }))
    .filter((a) => a.verschiebungen.length)
  return [...bestand, ...uebrig]
}

/** Titel der Handzeilen, die keinen Disc-Release treffen (Name geändert, Release weg); der Bau meldet sie, damit keine Zeile still tot bleibt. */
export function toteHandzeilen(hand: VerschiebungsArtikel[], releases: { name: string; releaseType?: string }[]): string[] {
  const namen = new Set(releases.filter((r) => r.releaseType === 'disc').map((r) => discSchluessel(r.name)))
  return hand.flatMap((a) => (a.verschiebungen ?? []).filter((v) => !namen.has(discSchluessel(v.titel))).map((v) => v.titel))
}

/** Wächter (`schlussFehler`): Handzeilen ohne Disc-Release im Ergebnis; ohne Disc-Release im Ergebnis (Teilbau, Fixture) nichts zu vergleichen. */
export function handZeilenFehler(releases: { name: string; releaseType?: string }[], hand = verschiebungsArtikelVonHand()): string[] {
  if (!releases.some((r) => r.releaseType === 'disc')) return []
  return toteHandzeilen(hand, releases).map((t) => `Handzeile „${t}" in data/disc-verschiebungen-hand.json trifft keinen Disc-Release (Name geändert oder Release weg) — Zeile anpassen oder streichen`)
}
