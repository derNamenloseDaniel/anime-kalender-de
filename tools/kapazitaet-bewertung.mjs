/**
 * Schwellen und Bewertung der Kapazitätsmessung (`tools/kapazitaet-messen.mjs`), ohne Netz und ohne Exit,
 * damit `tools/kapazitaet.test.mjs` sie prüft (23.10.2026, Plan `skalierung-100-bis-100k.md`, B1).
 *
 * Free-Stufe: 100.000 Worker-Anfragen und 100.000 geschriebene D1-Zeilen je UTC-Tag und Konto. Rot ab
 * 70 % davon (Luft, bevor die Stufe wirklich sperrt) und bei Aufrufen, die Cloudflare wegen CPU-Zeit abbricht (`exceededCpu`).
 * Warnung (05.12.2026, Bericht `daniel-zum-abarbeiten/berichte/2026-12/worker-cron-cpu-2026-12-05.md`): Median des 5-Minuten-Triggers (`TRIGGER_5MIN`)
 * über 5 ms (Free-Limit 10 ms je Aufruf). Der p99 aller Trigger warnt nicht mehr: bei 0 `exceededCpu` an allen Tagen
 * bestimmten ihn wenige seltene Aufrufe (Digest, Stundenlauf), ohne dass etwas abgebrochen wurde. p99 und Maximum
 * je Trigger stehen als Zahl im Protokoll (`kapazitaet-messen.mjs`).
 * Anfragen, D1-Schreiben und `exceededCpu` zählen nur in den letzten zwei Tagen als Befund (09.11.2026), älter als Warnung.
 */
export const KONTINGENT_ANFRAGEN = 100_000
export const KONTINGENT_D1_GESCHRIEBEN = 100_000
export const ANTEIL_GRENZE = 0.7
export const GRENZE_ANFRAGEN = KONTINGENT_ANFRAGEN * ANTEIL_GRENZE
export const GRENZE_D1_GESCHRIEBEN = KONTINGENT_D1_GESCHRIEBEN * ANTEIL_GRENZE
/** Der 5-Minuten-Trigger macht 288 der 314 Aufrufe am Tag; sein Median ist der Normalfall (Free-Limit 10 ms). */
export const TRIGGER_5MIN = '*/5 * * * *'
export const GRENZE_CRON_MEDIAN_5MIN_MS = 5

import { erklaerung, erklaertZeile } from './erklaerte-spitzen.mjs'

const zahl = (n) => n.toLocaleString('de-DE')

/** Der Tag mit dem größten Wert von `feld` (der erste bei Gleichstand), oder `null` ohne Messwerte. */
function schlimmster(tage, feld) {
  let best = null
  for (const t of tage) {
    if (t[feld] == null) continue
    if (best === null || t[feld] > best[feld]) best = t
  }
  return best
}

/** Die letzten so vielen UTC-Tage des Fensters sind „frisch“: dort ist eine Überschreitung rot, davor nur eine Warnung. */
export const FRISCHE_TAGE = 2

/** Anfragen je Skript eines Tages; ohne `jeSkript` (ältere Messzeilen) gilt die Summe als ein Eintrag. */
const jeSkript = (t) => (t.jeSkript && Object.keys(t.jeSkript).length ? t.jeSkript : { '(gesamt)': t.anfragen })

/** Überschreitungen von Anfragen (je Skript) und D1-Schreiben je Tag: `{ frisch, alt }` mit fertigen Texten. */
function ueberschreitungen(tage) {
  const frisch = []
  const alt = []
  tage.forEach((t, i) => {
    const liste = i >= tage.length - FRISCHE_TAGE ? frisch : alt
    let einzelnUeber = false
    for (const [name, n] of Object.entries(jeSkript(t))) {
      if (n != null && n > GRENZE_ANFRAGEN) {
        einzelnUeber = true
        liste.push(`${zahl(n)} Worker-Anfragen im Skript ${name} am ${t.datum} über ${zahl(GRENZE_ANFRAGEN)} (70 % von ${zahl(KONTINGENT_ANFRAGEN)})`)
      }
    }
    /* Das Kontolimit zählt die Summe aller Skripte; ein einzelnes Skript über der Grenze ist damit schon gemeldet. */
    if (!einzelnUeber && t.anfragen != null && t.anfragen > GRENZE_ANFRAGEN) {
      liste.push(`${zahl(t.anfragen)} Worker-Anfragen aller Skripte am ${t.datum} über ${zahl(GRENZE_ANFRAGEN)} (70 % von ${zahl(KONTINGENT_ANFRAGEN)})`)
    }
    if (t.geschrieben != null && t.geschrieben > GRENZE_D1_GESCHRIEBEN) {
      liste.push(`${zahl(t.geschrieben)} D1-Zeilen geschrieben am ${t.datum} über ${zahl(GRENZE_D1_GESCHRIEBEN)} (70 % von ${zahl(KONTINGENT_D1_GESCHRIEBEN)})`)
    }
  })
  return { frisch, alt }
}

/**
 * `tage`: `[{ datum, anfragen, jeSkript, geschrieben, cronMedian5Ms, ueberCpu }]` (älteste zuerst; fehlende Messung = `null`).
 * Gibt Befunde (rot) und Warnungen (gelb) zurück. Anfragen (Grenze je Skript, nicht die Summe, damit ein kleines
 * fremdes Skript wie `ak-adn-gw` nichts mitzählt) und D1-Schreiben sind nur in den letzten `FRISCHE_TAGE` Tagen
 * rot; eine abgeschlossene Spitze davor bleibt als Warnung mit Datum sichtbar, statt die Wache sieben Tage rot zu halten.
 */
export function bewerteKapazitaet(tage, { erklaerte = [], jetztMs = Date.now() } = {}) {
  const { frisch, alt } = ueberschreitungen(tage)
  const befunde = frisch.map((m) => `Kapazität: ${m}`)
  const warnungen = alt.map((m) => `Kapazität: ${m} (älter als ${FRISCHE_TAGE} Tage, nicht mehr rot)`)
  // Cloudflare bricht erst bei dauerhaftem Überschreiten ab: Cron p99 50–73 ms bei 0 exceededCpu (25./26.11.2026). Rot ist der Abbruch (exceededCpu),
  // Vorwarnung ist der Median des */5-Triggers (Normalfall, 288 Aufrufe/Tag); p99 und Maximum je Trigger stehen nur als Zahl im Protokoll.
  // Tage, deren Überschreitung erklärt ist (Ursache behoben und verlinkt, `erklaerte-spitzen.json`), werden „erklärt“ statt Warnung; jeder andere Tag meldet weiter.
  const erklaertJeEintrag = new Map()
  const offen = []
  for (const t of tage) {
    const e = t.cronMedian5Ms > GRENZE_CRON_MEDIAN_5MIN_MS ? erklaerung(erklaerte, 'cronMedian5Ms', t.datum, jetztMs) : undefined
    if (!e) offen.push(t)
    else if (!(erklaertJeEintrag.get(e)?.cronMedian5Ms >= t.cronMedian5Ms)) erklaertJeEintrag.set(e, t)
  }
  const c = schlimmster(offen, 'cronMedian5Ms')
  if (c && c.cronMedian5Ms > GRENZE_CRON_MEDIAN_5MIN_MS) {
    warnungen.push(`Kapazität: Cron-CPU-Median des ${TRIGGER_5MIN}-Triggers ${c.cronMedian5Ms.toFixed(1)} ms am ${c.datum} über ${GRENZE_CRON_MEDIAN_5MIN_MS} ms (Free-Limit 10 ms, abgebrochen wird erst dauerhaft; gezählt wird nur exceededCpu, exceededResources nicht)`)
  }
  const u = schlimmster(tage.slice(-FRISCHE_TAGE), 'ueberCpu')
  if (u && u.ueberCpu > 0) befunde.push(`Kapazität: ${zahl(u.ueberCpu)} Aufrufe wegen CPU-Zeit abgebrochen (exceededCpu) am ${u.datum}`)
  const uAlt = schlimmster(tage.slice(0, -FRISCHE_TAGE), 'ueberCpu')
  if (uAlt && uAlt.ueberCpu > 0) warnungen.push(`Kapazität: ${zahl(uAlt.ueberCpu)} Aufrufe wegen CPU-Zeit abgebrochen am ${uAlt.datum} (älter als ${FRISCHE_TAGE} Tage, nicht mehr rot)`)
  const erklaert = [...erklaertJeEintrag].map(([e, t]) => erklaertZeile(e, `Kapazität: Cron-CPU-Median des ${TRIGGER_5MIN}-Triggers ${t.cronMedian5Ms.toFixed(1)} ms am ${t.datum}`))
  return { befunde, warnungen, erklaert }
}
