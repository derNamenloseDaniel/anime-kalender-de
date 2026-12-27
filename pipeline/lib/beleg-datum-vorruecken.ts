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
 * Dasselbe gilt für die Fälle, die `verdacht.mjs` aus den Belegen selbst ableitet: JustWatch nennt Deutsch gegen unser Nein, und eine
 * Synchro, die noch läuft (24.12.2026, Descendants: viermal gleich gemeldet, der Beleg blieb auf dem 11.10. stehen).
 *
 * Ebenso die Staffeln, die ein Disney+-Durchgang nicht fand (`restStaffelnAb`): Nach der Frist bestätigt derselbe Durchgang sie erneut.
 *
 * **Jeder Grund der Prime-Prüfliste zählt** (Issue 8047, Heidi und Wickie): fällige oder nur gemeldete Termine (`prime-faellig.mjs`) und alle
 * Verdachtsfälle von `verdacht.mjs` ab deren Antworttag. Bis dahin verwarf der Lauf die gleiche Meldung, und der Titel blieb stehen.
 *
 * Ein jüngerer Beleg mit anderem Urteil (`dub`, `available`, Folgenbereiche) darf durch eine Datumsänderung nicht wieder obenauf
 * liegen; ein jüngerer mit gleichem Urteil hindert nicht. Bis 07.12.2026 rückte nur der jüngste Beleg des Titels vor: Call of the Night
 * hat zwei Adressen derselben Seite (12.10. und 13.10., beide Deutsch), eine Meldung an der älteren schloss den Verdacht nie.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import yaml from 'js-yaml'
import { antwortAb, ladeJwAuskunft, laufendeSynchro, verdachtsfaelle, widerspruchInDaten } from '../../tools/verdacht.mjs'
import { restStaffelnAb } from '../../tools/offen-erschienen.mjs'
import { vorRueckkehr } from '../../tools/verdacht-ungemessene-folgen.mjs'
import { primeFaelligSeit } from '../../tools/prime-faellig.mjs'
import { todayIso } from '../../shared/time.ts'
import { belegSchluessel } from './dub-confirmed.ts'
import { JW_ABO_PLATTFORMEN } from './jw-deutsch-seit.ts'
import { anfaenge, lies } from './nein-datum-erneuern.ts'

type Beleg = Record<string, unknown>

/** Offene Wiedervorlagen: „Titel|Anbieter“ → jüngstes `seit`. */
export type WiedervorlageSeit = ReadonlyMap<string, string>

const tag = (b: Beleg) => String(b.checkedAt ?? '').slice(0, 10)
/** Was ein Beleg aussagt, ohne Datum und Adresse: zwei Belege mit gleichem Urteil widersprechen einander nicht. */
const urteil = (b: Beleg) => JSON.stringify([b.dub ?? null, b.available ?? null, b.dubRanges ?? null])
const paar = (id: unknown, plattform: unknown) => `${id}|${plattform}`

/** Liest eine Eingabe; fehlt sie oder ist sie kaputt, fehlt nur ihre Quelle. */
function oder<T>(lies: () => T, sonst: T): T {
  try {
    return lies()
  } catch {
    return sonst
  }
}

/** Die Fälle, die `verdacht.mjs` aus Belegen, JustWatch und Titeln ableitet; jede Datei wird einmal gelesen. */
function abgeleiteteFaelle(datenOrdner: string): { id: number; plattform: string; seit: string }[] {
  const belege = oder(() => yaml.load(readFileSync(join(datenOrdner, 'dub-confirmed.yaml'), 'utf8')) as Beleg[] | null, null)
  if (!belege?.length) return []
  const jw = oder(() => ladeJwAuskunft(datenOrdner), {})
  const titel = oder(() => JSON.parse(readFileSync(join(dirname(datenOrdner), 'public', 'data', 'titles.json'), 'utf8')) as Beleg[] | Record<string, Beleg>, [])
  const liste = Array.isArray(titel) ? titel : Object.values(titel)
  const daten = <T>(name: string, sonst: T) => oder(() => JSON.parse(readFileSync(join(dirname(datenOrdner), 'public', 'data', name), 'utf8')) as T, sonst)
  const releases = daten('releases.json', [])
  const geschichten = daten('geschichte.json', {})
  const rest = [...restStaffelnAb(belege)].map(([k, seit]) => ({ id: Number(k.split('|')[0]), plattform: k.split('|')[1]!, seit }))
  const jePlattform = JW_ABO_PLATTFORMEN.flatMap((plattform) =>
    [...widerspruchInDaten(belege, jw, plattform), ...laufendeSynchro(belege, liste, plattform, todayIso()), ...vorRueckkehr(geschichten, releases, belege, plattform, todayIso())].map(([id, fall]) => ({ id, plattform, seit: fall.seit })),
  )
  return [...jePlattform, ...rest]
}

/** Alles, was die Prime-Prüfliste vorlegt, je Titel mit dem Tag, ab dem eine Meldung es beantwortet; eine fehlende Datei nimmt nur ihre Quelle weg. */
function primeListenFaelle(datenOrdner: string): { id: number; seit: unknown }[] {
  const wurzel = dirname(datenOrdner)
  const bau = (name: string) => oder(() => JSON.parse(readFileSync(join(wurzel, 'public', 'data', name), 'utf8')), [])
  const belege = oder(() => (yaml.load(readFileSync(join(datenOrdner, 'dub-confirmed.yaml'), 'utf8')) ?? []) as Parameters<typeof primeFaelligSeit>[3], [])
  const faellig = oder(() => [...primeFaelligSeit(bau('events.json'), bau('releases.json'), todayIso(), belege)], [])
  const verdacht = oder(() => [...verdachtsfaelle(wurzel, 'primevideo')], [])
  return [...faellig.map(([id, seit]) => ({ id, seit })), ...verdacht.map(([id, fall]) => ({ id, seit: antwortAb(fall).antwortAb }))]
}

/** `seit` der offenen Wiedervorlagen im Datenordner: `erneut-melden.yaml`, `tonspur-verdacht.json` und die abgeleiteten Fälle; ohne Dateien leer. */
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
  for (const f of abgeleiteteFaelle(datenOrdner)) merke(paar(f.id, f.plattform), f.seit)
  for (const f of primeListenFaelle(datenOrdner)) merke(paar(f.id, 'primevideo'), f.seit)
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
  /** Ein jüngerer Beleg desselben Titels und Anbieters mit anderem Urteil: dann bleibt das Datum. Eine gesperrte Staffelseite urteilt nur über sich. */
  const widersprochen = (b: Beleg) =>
    gelesen.some((x) => x && !x.staffelseiteGesperrt && paar(x.anilistId, x.platform) === paar(b.anilistId, b.platform) && tag(x) > tag(b) && urteil(x) !== urteil(b))
  let vorgerueckt = 0
  gelesen.forEach((b, n) => {
    if (!b) return
    const k = paar(b.anilistId, b.platform)
    const datum = neu.get(belegSchluessel(b))
    const seit = faellig.get(k)
    if (!datum || !seit || datum <= tag(b) || tag(b) >= seit || datum < seit || widersprochen(b)) return
    const { start, ende } = bloecke[n]!
    text.splice(start, ende - start, ...ersetzeDatum(text.slice(start, ende), datum))
    vorgerueckt++
  })
  return { text: text.join('\n'), vorgerueckt }
}
