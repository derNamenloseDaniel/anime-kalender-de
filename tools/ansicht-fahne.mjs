/**
 * Woche-Fahne am Handy (360 und 375 px), gemessen in der gebauten App an echten Fahnen der Wochenkacheln, je Breite an zwei Kartenarten
 * (die Kartenbreite hängt nur vom Fenster ab, nie von Datum oder Datensatz; Lauf 06.12.2026: „erste Fahne der Woche“ wechselte von der breiten zur schmalen Karte):
 * breite Karte (2 Spalten: Staffelstart, -finale, Katalog): Fahne mit „Neu bei Prime Video“ höchstens halbe Kartenbreite, Schrift 11–13 px (B9-V6);
 * schmale Karte (1 Spalte, „Neu bei …“-Kachel): der Text darf nicht umbrechen (Höhe wie bei einem kurzen Text; PR 4436, A3); gemessen wird jeder Anbieter aus PLATFORMS mit „≈ “ davor (PR 6145).
 * Die Fahne wird vor Ort mit beiden Texten befüllt (gleiche Klassen, gleiche Spalte) und danach zurückgesetzt.
 * Regel als reine Funktion in `fahne-urteil.mjs`. Ohne Server: `page.route()` liefert `dist/`.
 * Aufruf allein: `node tools/ansicht-fahne.mjs [--dist <ordner>]`; in `ansicht-bild.mjs --handy` als Zusatzprüfung.
 */
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { montagDerWoche, urteilFahne, urteilFahneMass, wocheAb } from './fahne-urteil.mjs'
import { PLATFORMS } from '../shared/types.ts'

const WURZEL = path.resolve(import.meta.dirname, '..')
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' }
const COVER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="#4a5a80"/></svg>'
export const BREITEN = [360, 375]
export const THEMEN = ['dark', 'light']
/** Ab dem Montag der laufenden Woche (Berlin) werden so viele Wochen nach einer Kachel mit Fahne abgesucht. */
const WOCHEN_SUCHE = 16
/** Texte der schmalen Karte: jeder Anbieter aus `PLATFORMS`, mit „≈ “ davor (der Fall mit geschätztem Tag, der längste Text; PR 6145). Die Fahne zeigt „Neu bei {anbieter}“ (i18n `kal.imAngebot`). */
/** Ohne Disc, Kino, TV, Unbekannt: „Neu bei …“ gibt es nur für Streaming-Termine (`available-from`, `shared/logic.ts`); im Datensatz tragen es adn, crunchyroll, primevideo, netflix, disneyplus, rtlplus, joyn, aniverse. */
const KEIN_ANGEBOT = new Set(['disc', 'kino', 'tv', 'unbekannt'])
export const SCHMAL_TEXTE = Object.entries(PLATFORMS).filter(([id]) => !KEIN_ANGEBOT.has(id)).map(([, p]) => `≈ Neu bei ${p.name}`)
const FAHNE = 'span[class*="rounded-2xl"][class*="font-extrabold"][class*="leading-tight"][class*="text-ak-auf-akzent"]'

function antworter(dist) {
  return async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'ak.test') return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: COVER_SVG })
    const datei = path.join(dist, url.pathname === '/' ? '/index.html' : url.pathname)
    if (!existsSync(datei)) return route.fulfill({ status: 404, body: '' })
    return route.fulfill({ status: 200, contentType: TYPEN[path.extname(datei)] ?? 'application/octet-stream', body: await readFile(datei) })
  }
}

/**
 * Referenzschrift: Liberation Sans hat die Maße von Arial und liegt nahe an Segoe UI und Roboto, den Schriften der Handys. Der CI-Läufer
 * nähme DejaVu Sans (rund 15 % breiter), bei der jede Fahne dieser Länge umbricht; das sagt nichts über die Seite auf einem Handy.
 */
const REFERENZ_CSS = ":root{--ak-schrift-text:'Liberation Sans',Arial,sans-serif!important}"

/** Setzt die erste Fahne einer breiten (`breit`) oder schmalen Karte auf die Texte, misst die Höhe je Text und stellt den Text wieder her. Läuft im Browser. */
function messeFahne({ selektor, kurz, lang, breit, texte }) {
  const fahne = [...document.querySelectorAll(selektor)].find((f) => (f.closest('article')?.classList.contains('col-span-2') ?? false) === breit)
  if (!fahne) return null
  const breiteIn = (rest) => {
    const c = document.createElement('canvas').getContext('2d')
    c.font = `800 11px "Liberation Sans", ${rest}`
    return c.measureText(lang).width
  }
  const schriftDa = breiteIn('monospace') === breiteIn('serif')
  const vorher = fahne.textContent
  const hoehe = (text) => {
    fahne.textContent = text
    return Math.round(fahne.getBoundingClientRect().height * 10) / 10
  }
  const ergebnis = { schriftDa, kurzHoehe: hoehe(kurz), langHoehe: hoehe(lang), spalte: Math.round(fahne.parentElement.getBoundingClientRect().width) }
  // Maße der Fahne mit dem langen Text (steht nach `hoehe(lang)` noch drin): Breite gegen die Karte, berechnete Schrift.
  ergebnis.langBreite = Math.round(fahne.getBoundingClientRect().width)
  ergebnis.kartenBreite = Math.round((fahne.closest('article') ?? fahne.parentElement).getBoundingClientRect().width)
  ergebnis.schriftPx = parseFloat(getComputedStyle(fahne).fontSize)
  // Schmale Karte: jeder Text der Liste einzeln; der höchste (bei Gleichstand der längste) Text ersetzt den Prime-Video-Text im Urteil.
  const proText = (texte ?? []).map((text) => ({ text, hoehe: hoehe(text), breite: Math.round(fahne.getBoundingClientRect().width) }))
  const schlimmster = proText.sort((a, b) => b.hoehe - a.hoehe || b.text.length - a.text.length)[0]
  if (schlimmster) Object.assign(ergebnis, { langHoehe: schlimmster.hoehe, langBreite: schlimmster.breite, langText: schlimmster.text })
  fahne.textContent = vorher
  return ergebnis
}

async function lade(seite, datum) {
  await seite.goto('about:blank')
  await seite.goto(`http://ak.test/#/woche?d=${datum}`, { waitUntil: 'networkidle' })
  await seite.locator('header').first().waitFor({ state: 'visible', timeout: 20_000 })
  await seite.waitForTimeout(2000)
}

async function neueSeite(browser, breite, dist, thema) {
  const kontext = await browser.newContext({ viewport: { width: breite, height: 812 }, isMobile: true, hasTouch: true, colorScheme: thema })
  await kontext.addInitScript(() => {
    localStorage.setItem('kennung:ak1', '1')
    localStorage.setItem('kennung:umleitung', '999999')
  })
  const seite = await kontext.newPage()
  await seite.route('**/*', antworter(dist))
  await seite.addInitScript((css) => {
    const hang = () => document.documentElement.appendChild(Object.assign(document.createElement('style'), { textContent: css }))
    if (document.documentElement) hang()
    else document.addEventListener('DOMContentLoaded', hang)
  }, REFERENZ_CSS)
  return seite
}

/** Kartenarten, die je Breite gemessen werden: breit = zwei Spalten, schmal = eine Spalte. */
export const KARTEN = ['breit', 'schmal']

/** Sucht ab dem laufenden Montag Woche für Woche, bis beide Kartenarten eine Fahne gemessen haben; eine fehlende Art bleibt `null`. */
async function messeBreite(browser, breite, dist, thema) {
  const seite = await neueSeite(browser, breite, dist, thema)
  const gemessen = { breit: null, schmal: null }
  for (let n = 0; n < WOCHEN_SUCHE && KARTEN.some((k) => !gemessen[k]); n++) {
    const datum = wocheAb(montagDerWoche(Date.now()), n)
    await lade(seite, datum)
    for (const karte of KARTEN.filter((k) => !gemessen[k])) {
      const m = await seite.evaluate(messeFahne, { selektor: FAHNE, kurz: 'Neu', lang: 'Neu bei Prime Video', breit: karte === 'breit', texte: karte === 'schmal' ? SCHMAL_TEXTE : [] })
      if (m) gemessen[karte] = { breite, datum, karte, ...m }
    }
  }
  await seite.context().close()
  return gemessen
}

/** Urteil je Kartenart: die breite Karte gegen Anteil und Schrift, die schmale gegen Umbruch (an ihr füllt die Marke die Spalte, ein Anteil sagt dort nichts). */
export function urteileKarte(karte, m) {
  return karte === 'breit' ? [...urteilFahne(m), ...urteilFahneMass(m)] : urteilFahne(m)
}

/** Prüft beide Breiten und Themen; gibt je Breite, Thema und Kartenart Messwerte und Fehler zurück (`fehler` leer = in Ordnung). */
export async function pruefeFahne(dist) {
  const browser = await chromium.launch()
  try {
    const ergebnisse = []
    for (const thema of THEMEN) {
      for (const breite of BREITEN) {
        const gemessen = await messeBreite(browser, breite, dist, thema)
        for (const karte of KARTEN) {
          const m = gemessen[karte]
          if (!m) ergebnisse.push({ breite, thema, karte, fehler: [`${breite} px (${thema}): keine ${karte}e Wochenkachel mit Fahne in ${WOCHEN_SUCHE} Wochen (Messung hätte nichts gemessen)`] })
          else ergebnisse.push({ ...m, thema, fehler: urteileKarte(karte, m).map((f) => `${f} (${thema}, ${karte}e Karte)`) })
        }
      }
    }
    return ergebnisse
  } finally {
    await browser.close()
  }
}

/** Schreibt das Ergebnis; wahr, wenn rot. */
export function meldeFahne(ergebnisse) {
  const rot = ergebnisse.some((e) => e.fehler.length)
  console.log(`\nWoche-Fahne „Neu bei …“ einzeilig (360/375 px): ${rot ? '' : 'ok'}`)
  for (const e of ergebnisse) {
    if (e.kurzHoehe !== undefined) console.log(`  ${e.breite} px ${e.thema} ${e.karte}e Karte: Woche ${e.datum}, Spalte ${e.spalte} px, Höhe ${e.langHoehe} px${e.langText ? ` bei „${e.langText}“` : ''} (kurz ${e.kurzHoehe} px), Breite ${e.langBreite} von ${e.kartenBreite} px Karte, Schrift ${e.schriftPx} px`)
    for (const f of e.fehler) console.log(`  ✕ ${f}`)
  }
  return rot
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--dist')
  const dist = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(WURZEL, 'dist')
  process.exit(meldeFahne(await pruefeFahne(dist)) ? 1 : 0)
}
