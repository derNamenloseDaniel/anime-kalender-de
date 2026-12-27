#!/usr/bin/env node
/**
 * Messung für DD-65 (`tools/daten-detektiv/regeln-seite-skripte.ts`): öffnet die Live-Seite im Browser und schreibt, von welchen fremden Hosts sie Skripte
 * lädt, dazu den gerenderten Datenschutztext. Gerendert und nicht aus dem Repo, weil Cloudflare Skripte am Rand einsetzt, und mit gewöhnlicher
 * Browser-Kennung, weil ein schlichter Abruf sie nicht zu sehen bekam (27.12.2026).
 *
 * Aufruf: node tools/seiten-skripte.mjs --aus <datei>
 * Exit 0 auch bei gescheiterter Messung: Der Grund steht als `fehler` in der Datei und wird dort zum Fund; die übrigen Regeln laufen weiter.
 * Grenze: Skripte, die erst ein Klick lädt (YouTube-Player), sieht die Messung nicht.
 */
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { browserPfad } from './seiten-bedienung/seite.mjs'

const LIVE = 'https://anime-kalender.de'
export const DATENSCHUTZ = '/#/datenschutz'
export const ADRESSEN = ['/', '/#/datenbank', '/#/news', DATENSCHUTZ]
/** So lange nach dem Laden darf ein Skript noch weitere nachziehen. */
const NACHLAUF_MS = 3000

/** Host einer Skriptadresse, wenn er fremd ist; eigene Adressen, `data:` und `blob:` ergeben `undefined`. */
export function fremderHost(adresse, eigener) {
  const { protocol, hostname } = new URL(adresse)
  if (protocol !== 'https:' && protocol !== 'http:') return undefined
  return hostname === eigener || hostname.endsWith(`.${eigener}`) ? undefined : hostname
}

/** Öffnet eine Adresse; liefert alle angefragten Skriptadressen (auch von der Seite selbst gesperrte) und den sichtbaren Text. */
async function oeffne(kontext, adresse, nachlauf) {
  const seite = await kontext.newPage()
  const skripte = new Set()
  seite.on('request', (r) => { if (r.resourceType() === 'script') skripte.add(r.url()) })
  const antwort = await seite.goto(adresse, { waitUntil: 'load', timeout: 45_000 })
  if (!antwort.ok()) throw new Error(`${adresse}: Antwort ${antwort.status()}`)
  await seite.waitForTimeout(nachlauf)
  const text = await seite.evaluate(() => document.body.innerText)
  await seite.close()
  return { skripte: [...skripte], text }
}

/** `vorbereiten` bekommt den Browserkontext vor dem ersten Aufruf (der Test legt dort seine Kulisse ein). */
export async function messe(browser, { nachlauf = NACHLAUF_MS, vorbereiten } = {}) {
  const kontext = await browser.newContext({
    userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`,
    locale: 'de-DE',
    serviceWorkers: 'block',
  })
  try {
    await vorbereiten?.(kontext)
    const eigener = new URL(LIVE).hostname
    const fremde = new Map()
    let datenschutz = ''
    for (const pfad of ADRESSEN) {
      const { skripte, text } = await oeffne(kontext, `${LIVE}${pfad}`, nachlauf)
      if (!skripte.length) throw new Error(`${pfad}: kein einziges Skript gesehen`)
      for (const host of skripte.map((s) => fremderHost(s, eigener))) if (host && !fremde.has(host)) fremde.set(host, pfad)
      if (pfad === DATENSCHUTZ) datenschutz = text
    }
    if (!datenschutz.includes('Datenschutzerklärung')) throw new Error(`${DATENSCHUTZ}: Datenschutztext nicht gefunden`)
    return { fremde: [...fremde].map(([host, seite]) => ({ host, seite })), datenschutz }
  } finally {
    await kontext.close()
  }
}

/** Nie ein Absturz: Der Grund einer gescheiterten Messung wird zum Ergebnis. */
export async function messeOderFehler(starte, optionen) {
  let browser
  try {
    browser = await starte()
    return await messe(browser, optionen)
  } catch (e) {
    return { fremde: [], datenschutz: '', fehler: e.message.split('\n')[0] }
  } finally {
    await browser?.close()
  }
}

/** Die Zeile für das Lauf-Log. */
export const zeile = (e) => (e.fehler ? `Live-Seite nicht geprüft: ${e.fehler}` : `Fremde Skript-Hosts: ${e.fremde.map((f) => f.host).join(', ') || 'keine'}`)

/** Misst und schreibt nach `--aus`; liefert den Exit-Code (2 ohne Ziel). `optionen` gehen an `messe`. */
export async function main(args, optionen) {
  const ziel = args[0] === '--aus' ? args[1] : undefined
  if (!ziel) {
    console.error('Aufruf: node tools/seiten-skripte.mjs --aus <datei>')
    return 2
  }
  const ergebnis = await messeOderFehler(() => chromium.launch({ executablePath: browserPfad() }), optionen)
  writeFileSync(ziel, JSON.stringify(ergebnis, null, 1))
  console.log(zeile(ergebnis))
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main(process.argv.slice(2)))
