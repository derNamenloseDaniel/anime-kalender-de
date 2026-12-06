/**
 * **Eine Meldung, die eine Wiedervorlage beantwortet, muss sie auch schließen können** (06.12.2026).
 *
 * `tools/verdacht.mjs` beendet eine Wiedervorlage (`data/erneut-melden.yaml`) oder einen Tonspur-Verdacht
 * (`data/tonspur-verdacht.json`), sobald ein Beleg des Titels und Anbieters `checkedAt >= seit` trägt. Meldet Daniel denselben
 * Befund noch einmal (Kabaneri, Prime, 05.12.2026), ist der neue Block bis auf `checkedAt` gleich dem alten: `neueBelegBloecke()`
 * vergleicht ohne Datum und wirft ihn weg, der jüngste Beleg bleibt vor `seit`, und die Wiedervorlage kam bei jedem Prüfstand zurück.
 *
 * Hier rückt das Datum des vorhandenen Blocks vor (wie `erneuereNeinDatum()` beim Nein, aber für jedes Urteil) — **nur**, wenn
 * eine offene Wiedervorlage `seit` über dem alten Datum hat und das neue Datum sie erreicht. Sonst bliebe jede Wiederholmeldung
 * eine Datumsänderung in der Datei und ein Daten-PR ohne Aussage.
 *
 * Nur der jüngste Beleg seines Titels und Anbieters rückt vor: ein jüngerer Beleg mit anderem Urteil darf durch eine
 * Datumsänderung nicht wieder obenauf liegen.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import yaml from 'js-yaml'
import { belegSchluessel } from './dub-confirmed.ts'
import { anfaenge, lies } from './nein-datum-erneuern.ts'

type Beleg = Record<string, unknown>

/** Offene Wiedervorlagen: „Titel|Anbieter“ → jüngstes `seit`. */
export type WiedervorlageSeit = ReadonlyMap<string, string>

const tag = (b: Beleg) => String(b.checkedAt ?? '').slice(0, 10)
const paar = (id: unknown, plattform: unknown) => `${id}|${plattform}`

/** `seit` der offenen Wiedervorlagen aus `erneut-melden.yaml` und `tonspur-verdacht.json` im Datenordner; ohne Dateien leer. */
export function ladeWiedervorlageSeit(datenOrdner: string): Map<string, string> {
  const raus = new Map<string, string>()
  const merke = (k: string, seit: unknown) => {
    if (typeof seit === 'string' && seit > (raus.get(k) ?? '')) raus.set(k, seit)
  }
  try {
    const liste = (yaml.load(readFileSync(join(datenOrdner, 'erneut-melden.yaml'), 'utf8')) as Beleg[] | null) ?? []
    for (const w of liste) merke(paar(w.anilistId, w.platform), w.seit)
  } catch {
    /* Ohne Datei keine Wiedervorlage. */
  }
  try {
    const roh = JSON.parse(readFileSync(join(datenOrdner, 'tonspur-verdacht.json'), 'utf8')) as Beleg[]
    for (const v of Array.isArray(roh) ? roh : []) if (!v.erledigt) merke(paar(v.titleId, v.platform), v.seit)
  } catch {
    /* Ohne Datei kein Verdacht. */
  }
  return raus
}

/** Setzt `checkedAt` im Block auf `datum`; Einrückung bleibt. */
function ersetzeDatum(block: string[], datum: string): string[] {
  return block.map((z) => (/^\s+checkedAt:/.test(z) ? `${/^\s+/.exec(z)![0]}checkedAt: '${datum}'` : z))
}

/**
 * Rückt das Datum vorhandener Belege vor, die eine neue Meldung (`zeilen`) bis auf `checkedAt` wiederholt, wenn eine Wiedervorlage
 * (`faellig`) dadurch schließt. Gibt den neuen Text und die Zahl der vorgerückten Belege zurück.
 */
export function rueckeDatumVor(alt: string, zeilen: string[], faellig: WiedervorlageSeit): { text: string; vorgerueckt: number } {
  if (!faellig.size) return { text: alt, vorgerueckt: 0 }
  const vonNeu = anfaenge(zeilen)
  const neu = new Map<string, string>()
  vonNeu.forEach((start, n) => {
    const b = lies(zeilen.slice(start, vonNeu[n + 1] ?? zeilen.length))
    if (b && tag(b) > (neu.get(belegSchluessel(b)) ?? '')) neu.set(belegSchluessel(b), tag(b))
  })
  if (!neu.size) return { text: alt, vorgerueckt: 0 }
  const text = alt.split('\n')
  const von = anfaenge(text)
  const bloecke = von.map((start, n) => ({ start, ende: von[n + 1] ?? text.length }))
  const gelesen = bloecke.map((b) => lies(text.slice(b.start, b.ende)))
  const juengster = new Map<string, string>()
  for (const b of gelesen) if (b && tag(b) > (juengster.get(paar(b.anilistId, b.platform)) ?? '')) juengster.set(paar(b.anilistId, b.platform), tag(b))
  let vorgerueckt = 0
  gelesen.forEach((b, n) => {
    if (!b) return
    const k = paar(b.anilistId, b.platform)
    const datum = neu.get(belegSchluessel(b))
    const seit = faellig.get(k)
    if (!datum || !seit || datum <= tag(b) || tag(b) >= seit || datum < seit || tag(b) < (juengster.get(k) ?? '')) return
    const { start, ende } = bloecke[n]!
    text.splice(start, ende - start, ...ersetzeDatum(text.slice(start, ende), datum))
    vorgerueckt++
  })
  return { text: text.join('\n'), vorgerueckt }
}
