#!/usr/bin/env node
/**
 * **Wie zäh fühlen sich die Umschalter am Handy an?** (12.10.2026, Daniel: „Am Handy hakt es")
 *
 * Misst je Aktion (Monat/Woche umschalten, Woche vor/zurück, Filter auf/zu, Panel auf/zu) mit echten Tipp-Ereignissen,
 * Pixel-7-Emulation und 4× CPU-Drosselung, wiederholt, und meldet den Median:
 *  - Reaktion: Event Timing der Eingabe bis zum nächsten Zeichnen (wie INP)
 *  - Stabil: Tipp bis zur letzten DOM-Änderung bzw. zum letzten langen Task, bevor 500 ms Ruhe herrschen
 *  - lange Tasks (Anzahl, Summe, größter) und DOM-Knoten danach
 *
 * Aufruf: `node tools/handy-tempo.mjs [--dist <Ordner>] [--n 5] [--drossel 4] [--speicher <datei.json>] [--json]` (Vorgabe: Live-Seite). Mit `--dist` liefert Playwright
 * die Dateien dieses Build-Ordners unter der Live-Adresse aus (kein Server); alles andere, etwa Cover, kommt weiter von dort.
 * Reaktion und größter Task zeigen die Spanne (min–max) in Klammern. `--speicher` setzt vor dem ersten Laden Schlüssel in `localStorage`
 * (Format und Prüfung wie bei tools/hauptthread-messen.mjs, z. B. die Vorlage tools/hauptthread-speicher-wiederkehrer.json für wiederkehrende
 * Besucher). `--json` gibt statt der Zeilen ein JSON mit Median, Spanne und Einzelwerten je Aktion aus.
 * Mit Zeitgrenzen und Ladezeit: `tools/ladezeiten-messen.mjs`.
 */
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { chromium, devices } from 'playwright'
import { BASIS, messhaken, ergebnis, aktionen, ausDistLiefern, fehlendUrteil, fremdhostsAbfangen, fremdUrteil } from './tempo-kern.mjs'
import { argsLesen, kopfZeile, aktionsZeile, jsonAusgabe } from './handy-tempo-auswerten.mjs'
import { speicherPruefen, speicherSetzen } from './hauptthread-speicher.mjs'

const { dist: DIST, n: WIEDERHOLUNGEN, drossel: DROSSEL, speicher: SPEICHER, json: JSON_AUSGABE, fehler: ARG_FEHLER } = argsLesen(process.argv.slice(2))
const AUFRUF = 'node tools/handy-tempo.mjs [--dist <Ordner>] [--n 5] [--drossel 4] [--speicher <datei.json>] [--json]'

/** Liest und prüft die Speicher-Datei (`--speicher`): `{ paare }` oder `{ fehler }`; ohne Schalter `{}`. */
function speicherLaden() {
  if (!SPEICHER) return {}
  let text
  try {
    text = readFileSync(SPEICHER, 'utf8')
  } catch (e) {
    return { fehler: `--speicher: ${basename(SPEICHER)} nicht lesbar (${e.code ?? e.message})` }
  }
  return speicherPruefen(text, basename(SPEICHER))
}

async function main(paare) {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' })
  const fehlend = DIST ? await ausDistLiefern(ctx, DIST) : []
  const fremd = DIST ? await fremdhostsAbfangen(ctx) : []
  const seite = await ctx.newPage()
  await seite.addInitScript(messhaken)
  if (paare) await seite.addInitScript(speicherSetzen, paare)
  const cdp = await ctx.newCDPSession(seite)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: DROSSEL })
  await seite.goto(`${BASIS}#/woche`, { waitUntil: 'load' })
  await seite.waitForSelector('.ak-oeffnen', { timeout: 60000 })
  await seite.waitForTimeout(6000)
  await seite.evaluate(() => (window.__tempo.letzte = performance.now()))
  const proAktion = new Map()
  for (let i = 0; i < WIEDERHOLUNGEN; i++) {
    for (const [name, tu] of aktionen(seite)) {
      await tu()
      const r = await ergebnis(seite)
      proAktion.set(name, [...(proAktion.get(name) ?? []), r])
    }
  }
  await browser.close()
  const f = fehlendUrteil(fehlend)
  const speicherName = SPEICHER && basename(SPEICHER)
  if (JSON_AUSGABE) {
    const kopf = { ziel: DIST ?? BASIS, drossel: DROSSEL, wiederholungen: WIEDERHOLUNGEN, speicher: speicherName ? { datei: speicherName, schluessel: paare.map(([k]) => k) } : null }
    const extra = DIST ? { fehlend: f.zeile, fremdhosts: fremdUrteil(fremd).zeile } : {}
    console.log(JSON.stringify({ ...jsonAusgabe(kopf, proAktion), ...extra }, null, 2))
  } else {
    console.log(kopfZeile(DIST ?? BASIS, DROSSEL, WIEDERHOLUNGEN, speicherName))
    for (const [name, rs] of proAktion) console.log(aktionsZeile(name, rs))
    if (DIST) console.log(f.zeile)
    if (DIST) console.log(fremdUrteil(fremd).zeile)
  }
  process.exit(f.ok ? 0 : 1)
}

const geladen = ARG_FEHLER ? { fehler: ARG_FEHLER } : speicherLaden()
if (geladen.fehler) {
  console.error(`handy-tempo: ${geladen.fehler}\nAufruf: ${AUFRUF}`)
  process.exit(2)
}
main(geladen.paare).catch((e) => {
  console.error(e)
  process.exit(1)
})
