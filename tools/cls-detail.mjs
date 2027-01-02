#!/usr/bin/env node
/**
 * **Layout-Shift zweier Titel-Seiten `#/datenbank?t=<ak>` am Handy messen**, ohne Server gegen `dist/`.
 * Aufruf: `npm run check:cls-detail` bzw. `node tools/cls-detail.mjs [--grenze 0.05] [--n 3]`; läuft außerdem am Ende von `cls-erstladen` (Tor im Job PR-Aussehen).
 * Handy-Fenster 412x823, CPU 4-fach gedrosselt, Datendateien verzögert (Kern schnell, volle Titeldatei langsam), damit die Nachlade-Reihenfolge wie bei Besuchern ist.
 * Gemessen wird bis nach dem Nachladen der vollen Titeldatei (`titles.json`) und der Reihen (`franchises.json`, sie folgt ihr) plus Ruhezeit; mehrere Läufe, das Maximum zählt (Lighthouse trifft den Sprung nur zufällig).
 * Anlass: PR 7361, der Ladehinweis der Datenbank-Schalter brach am Handy um, die Reihe sprang von 121 auf 46 px (CLS 0,067, im CI-Lighthouse einmal 0,111).
 * Exit 1, wenn das Maximum die Grenze erreicht; je Lauf stehen die verschobenen Elemente dabei.
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { BASIS, ausDistLiefern } from './tempo-kern.mjs'
import { distPruefen } from './dist-frisch.mjs'
import { browserDa } from './browser-weiche.mjs'
import { clsSumme, shiftHaken } from './cls-wechsel.mjs'

/** Grenze der Titel-Seite: der Sprung aus PR 7361 hatte 0,067, also muss sie darunter liegen. */
export const GRENZE_DETAIL = 0.05
/** Läufe je Messung; das Maximum zählt. */
export const LAEUFE = 3
/**
 * Titel-Seiten mit Panel, Reihe und Liste dahinter (eigene Kennung). 21 wie in PR 7361; 4477 (Bleach: The Movie - Hell Verse) ändert Kopf und Reihe, wenn
 * `franchises.json` nach dem Panel kommt, und zeigt darunter Handlung, Neuigkeiten und Reihe im Bild: Bis 25.12.2026 sprang er um 0,19, und kein Tor maß ihn.
 */
export const DETAIL_ROUTEN = ['#/datenbank?t=21', '#/datenbank?t=4477']
export const FENSTER = { width: 412, height: 823 }
export const CPU_DROSSEL = 4
/** Verzögerung je Datendatei in ms: die volle Titeldatei ist die größte und kommt zuletzt. */
export const VERZOEGERUNG = { kern: 150, voll: 1800, sonst: 400 }
/** Dateien, nach denen der letzte Umbau des Panels kommt; fehlt eine, war die Messung blind. */
export const LETZTE_DATEIEN = ['titles.json', 'franchises.json']
/** Welche große Titeldatei die Seite aus diesem Bau holt: `titles-rest.json`, sobald der Bestandsbau sie geschrieben hat (`web/src/lib/titel-rest-laden.ts`), bis dahin `titles.json`. */
export const titelDatei = (dist) => (existsSync(path.join(dist, 'data/titles-rest.json')) ? 'titles-rest.json' : 'titles.json')
/** Welche Termindatei die Seite aus diesem Bau holt: die dünne des Seitenbaus (`shared/termin-duenn.ts`), ohne sie `events.json`. */
export const terminDatei = (dist) => (existsSync(path.join(dist, 'data/events-duenn.json')) ? 'events-duenn.json' : 'events.json')
/** Ruhezeit nach dem Eintreffen der letzten Datei, bis der Nachlade-Umbau durch ist. */
export const RUHE_MS = 2000

/** Verzögerung für eine Datei-Adresse: die volle Titeldatei (`titles.json`, `titles-rest.json`) langsam, `titles-core.json` schnell, sonst mittel. */
export function verzoegerungFuer(url) {
  const name = new URL(url).pathname.split('/').pop() ?? ''
  if (name === 'titles.json' || name === 'titles-rest.json') return VERZOEGERUNG.voll
  if (name === 'titles-core.json') return VERZOEGERUNG.kern
  return VERZOEGERUNG.sonst
}

/** Urteil über die Läufe: das Maximum zählt; `ok`, wenn es unter der Grenze liegt (leere Liste ist nie ok, die Messung wäre blind). */
export function detailUrteil(summen, grenze = GRENZE_DETAIL) {
  const max = summen.length ? Math.max(...summen) : NaN
  return { max, ok: summen.length > 0 && max < grenze }
}

/** Dateiname einer Adresse; bei Skript-Paketen ohne die 8 Zeichen Prüfsumme des Baus (`MonthView-CB7q9C-T.js` → `MonthView.js`). */
export function dateiName(url) {
  return (new URL(url).pathname.split('/').pop() ?? '').replace(/-[\w-]{8}(?=\.js$)/, '')
}

/** Zählt die letzten Dateien ab; `alle` erfüllt sich, wenn jede da war. */
export function dateiZaehler(namen = LETZTE_DATEIEN) {
  const offen = new Set(namen)
  let fertig
  const alle = new Promise((f) => (fertig = f))
  const da = (url) => {
    offen.delete(dateiName(url))
    if (offen.size === 0) fertig()
  }
  return { da, alle, voll: () => offen.size === 0, fehlt: () => [...offen] }
}

/** Ein Lauf in frischem Kontext: liefert { cls, eintraege, voll } (voll: alle letzten Dateien wurden abgerufen). */
async function einLauf(browser, dist, route) {
  const ctx = await browser.newContext({ viewport: FENSTER, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625, serviceWorkers: 'block' })
  try {
    await ctx.route(/^https?:\/\//, (r) => (`${new URL(r.request().url()).origin}/` === BASIS ? r.fallback() : r.abort()))
    await ausDistLiefern(ctx, dist)
    const zaehler = dateiZaehler(LETZTE_DATEIEN.map((n) => (n === 'titles.json' ? titelDatei(dist) : n)))
    await ctx.route(/\.json(\?|$)/, async (r) => {
      await new Promise((fertig) => setTimeout(fertig, verzoegerungFuer(r.request().url())))
      zaehler.da(r.request().url())
      await r.fallback()
    })
    const seite = await ctx.newPage()
    await (await ctx.newCDPSession(seite)).send('Emulation.setCPUThrottlingRate', { rate: CPU_DROSSEL })
    await seite.addInitScript(shiftHaken)
    await seite.goto(`${BASIS}${route}`, { waitUntil: 'load' })
    await Promise.race([zaehler.alle, seite.waitForTimeout(15000)])
    await seite.waitForTimeout(RUHE_MS)
    const eintraege = await seite.evaluate(() => window.__shifts)
    return { cls: clsSumme(eintraege), eintraege, voll: zaehler.voll() }
  } finally {
    await ctx.close()
  }
}

/** Misst `n` Läufe je Titel-Seite; liefert je Seite { route, laeufe, urteil }. */
export async function detailMessen({ dist, routen = DETAIL_ROUTEN, n = LAEUFE, grenze = GRENZE_DETAIL }) {
  const browser = await chromium.launch()
  try {
    const seiten = []
    for (const route of routen) {
      const laeufe = []
      for (let i = 0; i < n; i++) laeufe.push(await einLauf(browser, dist, route))
      seiten.push({ route, laeufe, urteil: detailUrteil(laeufe.map((l) => l.cls), grenze) })
    }
    return seiten
  } finally {
    await browser.close()
  }
}

/** Schreibt das Ergebnis und setzt Exit 1 bei Überschreitung oder blinder Messung (volle Titeldatei oder Reihen nie abgerufen). */
export function detailAusgeben(seiten, grenze) {
  for (const seite of seiten) seiteAusgeben(seite, grenze)
}

function seiteAusgeben({ route, laeufe, urteil }, grenze) {
  console.log(`cls-detail ${route} (${FENSTER.width}x${FENSTER.height}, CPU ${CPU_DROSSEL}x): ${laeufe.length} Läufe, Grenze ${grenze}, Maximum ${urteil.max}`)
  laeufe.forEach((l, i) => {
    console.log(`  Lauf ${i + 1}: CLS ${l.cls}${l.voll ? '' : '  VOLLE TITELDATEI ODER REIHEN NIE ABGERUFEN'}`)
    if (l.cls >= grenze) for (const e of l.eintraege) for (const q of e.quellen) console.log(`           ${e.value.toFixed(4)} ${q.knoten} y ${q.von} -> ${q.nach}`)
  })
  if (!urteil.ok || laeufe.some((l) => !l.voll)) process.exitCode = 1
}

async function main() {
  const arg = (name, vorgabe) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : vorgabe)
  if (!browserDa('cls-detail', chromium)) return
  const wurzel = path.resolve(import.meta.dirname, '..')
  if (!distPruefen(wurzel)) return
  const grenze = Number(arg('grenze', GRENZE_DETAIL))
  detailAusgeben(await detailMessen({ dist: path.join(wurzel, 'dist'), n: Number(arg('n', LAEUFE)), grenze }), grenze)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
}
