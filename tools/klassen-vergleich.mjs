#!/usr/bin/env node
/**
 * Vergleicht umgestellte Farbklassen ohne Server: Je Paar (alt, neu) werden beide Klassenlisten mit dem gebauten CSS auf einem
 * Streifengrund gerendert, im hellen und im dunklen Thema (`html.dark`, wie `web/index.html`), und der berechnete Stil
 * (`getComputedStyle`: Farben, Rand, Schatten, Deckkraft) verglichen. Gleiche Farbe unter anderem Namen ist gleich; schon ein
 * Farbwert daneben ist eine Abweichung und wird mit beiden Werten genannt. Eine Klassenliste, die im Thema keine Eigenschaft
 * gegenüber dem Element ohne Klassen ändert, hat keine Wirkung (Tippfehler, fehlt im CSS) und zählt als Abweichung.
 *
 *   node tools/klassen-vergleich.mjs [--css <datei|ordner>] (--paare "alt|neu;alt2|neu2" | --datei paare.json)
 *   `--css-alt` (Stand vor der Umstellung, z. B. Build der Basis): CSS für die alten Klassen; ohne ihn gilt `--css` für beide Seiten.
 *   paare.json: [{ "alt": "bg-slate-900 dark:bg-black", "neu": "bg-ak-flaeche" }]
 *   Vorgabe `--css`: dist/assets (alle *.css; vorher `npx vite build`).
 *
 * Exit 0 = alle Paare gleich, 1 = Abweichung oder Klasse ohne Wirkung, 2 = Aufruf.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { sperreNetz } from './netz-sperre.mjs'

export const THEMEN = ['hell', 'dunkel']

export const EIGENSCHAFTEN = [
  'color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'outline-color', 'text-decoration-color', 'caret-color', 'accent-color', 'fill', 'stroke', 'box-shadow', 'opacity',
]

const STREIFEN = 'repeating-linear-gradient(45deg, #c33 0 8px, #3c3 8px 16px, #33c 16px 24px)'

/** Vergleich eines Paars aus Messungen `{ hell: { eigenschaft: wert }, dunkel: {…} }`; rein, ohne Browser. */
export function vergleichePaar({ alt, neu, leer, leerAlt = leer }) {
  const abweichungen = []
  const ohneWirkung = []
  for (const thema of THEMEN) {
    for (const [seite, mess, grund] of [['alt', alt, leerAlt], ['neu', neu, leer]]) {
      const wirkt = Object.keys(grund[thema]).some((e) => mess[thema][e] !== grund[thema][e])
      if (!wirkt) ohneWirkung.push({ thema, seite })
    }
    for (const e of Object.keys(alt[thema])) {
      if (alt[thema][e] !== neu[thema][e]) abweichungen.push({ thema, eigenschaft: e, alt: alt[thema][e], neu: neu[thema][e] })
    }
  }
  return { gleich: abweichungen.length === 0 && ohneWirkung.length === 0, abweichungen, ohneWirkung }
}

/** Zeilen für ein Paar; die erste nennt das Urteil. */
export function paarZeilen(paar, urteil) {
  if (urteil.gleich) return [`gleich: "${paar.alt}" = "${paar.neu}"`]
  const zeilen = [`ABWEICHUNG: "${paar.alt}" gegen "${paar.neu}"`]
  for (const a of urteil.abweichungen) zeilen.push(`  ${a.thema} ${a.eigenschaft}: alt ${a.alt} | neu ${a.neu}`)
  for (const o of urteil.ohneWirkung) zeilen.push(`  ${o.thema}: Klassen "${paar[o.seite]}" (${o.seite}) ohne Wirkung`)
  return zeilen
}

/** Liest `alt|neu;alt2|neu2` oder eine JSON-Datei; wirft bei kaputter Eingabe. */
export function lesePaare(paareText, dateiText) {
  const roh = dateiText !== undefined ? JSON.parse(dateiText) : paareText.split(';').filter((s) => s.trim()).map((s) => {
    const [alt, neu, rest] = s.split('|')
    return { alt, neu, rest }
  })
  if (!Array.isArray(roh) || roh.length === 0) throw new Error('keine Paare')
  for (const p of roh) {
    if (typeof p.alt !== 'string' || typeof p.neu !== 'string' || !p.alt.trim() || !p.neu.trim() || p.rest !== undefined) throw new Error(`Paar unlesbar: ${JSON.stringify(p)}`)
  }
  return roh.map((p) => ({ alt: p.alt.trim(), neu: p.neu.trim() }))
}

/** CSS aus Datei oder allen *.css eines Ordners. */
export function leseCss(pfad) {
  if (!existsSync(pfad)) throw new Error(`CSS nicht gefunden: ${pfad}`)
  if (!statSync(pfad).isDirectory()) return readFileSync(pfad, 'utf8')
  const dateien = readdirSync(pfad).filter((f) => f.endsWith('.css')).sort()
  if (dateien.length === 0) throw new Error(`keine *.css in ${pfad}`)
  return dateien.map((f) => readFileSync(join(pfad, f), 'utf8')).join('\n')
}

/** Läuft im Browser: berechneter Stil einer Klassenliste auf dem Streifengrund im gewählten Thema. */
function messeImBrowser({ klassen, thema, eigenschaften }) {
  document.documentElement.classList.toggle('dark', thema === 'dunkel')
  const el = document.getElementById('probe')
  el.className = klassen
  const s = getComputedStyle(el)
  return Object.fromEntries(eigenschaften.map((e) => [e, s.getPropertyValue(e)]))
}

async function messeListe(seite, klassen) {
  const mess = {}
  for (const thema of THEMEN) mess[thema] = await seite.evaluate(messeImBrowser, { klassen, thema, eigenschaften: EIGENSCHAFTEN })
  return mess
}

/** Misst alle Paare im Browser: je Paar `{ paar, urteil }`. */
export async function vergleiche(css, paare, cssAlt = css) {
  const browser = await chromium.launch()
  try {
    const neuSeite = await browser.newPage()
    const altSeite = await browser.newPage()
    await sperreNetz(neuSeite)
    await sperreNetz(altSeite)
    for (const [seite, text] of [[neuSeite, css], [altSeite, cssAlt]]) {
      await seite.setContent(`<style>${text}</style><div style="padding:8px;background:${STREIFEN}"><div id="probe">x</div></div>`)
    }
    const leer = await messeListe(neuSeite, '')
    const leerAlt = await messeListe(altSeite, '')
    const ergebnis = []
    for (const paar of paare) {
      const urteil = vergleichePaar({ alt: await messeListe(altSeite, paar.alt), neu: await messeListe(neuSeite, paar.neu), leer, leerAlt })
      ergebnis.push({ paar, urteil })
    }
    return ergebnis
  } finally {
    await browser.close()
  }
}

function waehle(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

export async function main(argv) {
  let css, cssAlt, paare
  try {
    css = leseCss(resolve(waehle(argv, '--css') ?? 'dist/assets'))
    cssAlt = waehle(argv, '--css-alt') === undefined ? css : leseCss(resolve(waehle(argv, '--css-alt')))
    const datei = waehle(argv, '--datei')
    const text = waehle(argv, '--paare')
    if ((datei === undefined) === (text === undefined)) throw new Error('genau eines von --paare oder --datei')
    paare = lesePaare(text, datei === undefined ? undefined : readFileSync(datei, 'utf8'))
  } catch (e) {
    console.error(`klassen-vergleich: ${e.message}`)
    return 2
  }
  if (!browserDa('klassen-vergleich', chromium)) return process.exitCode ?? 0
  const ergebnis = await vergleiche(css, paare, cssAlt)
  for (const { paar, urteil } of ergebnis) console.log(paarZeilen(paar, urteil).join('\n'))
  const schlecht = ergebnis.filter((r) => !r.urteil.gleich).length
  console.log(`klassen-vergleich: ${ergebnis.length} Paare, ${schlecht} abweichend`)
  return schlecht === 0 ? 0 : 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href || process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(await main(process.argv.slice(2)))
}
