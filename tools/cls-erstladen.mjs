#!/usr/bin/env node
/**
 * **Layout-Shift beim Erstladen einer Ansicht messen** (Direktaufruf der Adresse, Nachladen abgewartet), ohne Server gegen `dist/`.
 * Aufruf: `npm run check:cls-erstladen` (Tor im Job PR-Aussehen) bzw. `node tools/cls-erstladen.mjs [--desktop|--handy] [--grenze 0.1]`;
 * Exit 1, wenn eine Route die Grenze reißt. Liefert je Route die Summe und die verschobenen Elemente.
 * Anlass: Datenbank, News und Saison sprangen am Desktop um 0,2 bis 0,3, weil der Fuß neben dem Platzhalter im Bild stand; `cls-wechsel` misst nur Woche <-> Monat.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, devices } from 'playwright'
import { toIsoDate } from '../shared/time.ts'
import { NAECHSTE_WOCHE, WOCHE_REST, WOCHE_START } from '../shared/wochen-teil.ts'
import { BASIS, ausDistLiefern } from './tempo-kern.mjs'
import { distPruefen } from './dist-frisch.mjs'
import { browserDa } from './browser-weiche.mjs'
import { GRENZE, clsSumme, shiftHaken } from './cls-wechsel.mjs'
import { bestandGleichstand } from './bestand-gleichstand.mjs'
import { GRENZE_DETAIL, dateiZaehler, detailAusgeben, detailMessen, terminDatei, titelDatei } from './cls-detail.mjs'

/** Routen mit nachladendem Inhalt; die Kalender-Ansichten stehen mit drin, damit eine Regression dort auffällt. Sortierung und Suche gehen an der Kopfdatei vorbei (PR 8001: 0,65 und 0,34). */
export const ROUTEN = ['#/woche', '#/monat', '#/datenbank', '#/datenbank?sort=titel', '#/datenbank?q=wolf', '#/news', '#/saison', '#/verpasst', '#/entdecken', '#/abo', '#/newsletter', '#/quellen']

/** Datendateien, die jede Ansicht braucht (Termine und Kern der Titel). */
const KERN_DATEIEN = ['titles-core.json', 'releases.json', 'events.json']
/** Dazu die große Titeldatei und die Suchwörter, die der Liste der Datenbank zuletzt folgen, samt dem Paket der Ansicht. */
const DATENBANK_DATEIEN = [...KERN_DATEIEN, 'datenbank-kacheln.json', 'titles.json', 'synonyme.json', 'DatenbankBereich.js']
/** Die Textseiten stecken in einem Paket; News, Saison und „Verpasst?“ haben je ein eigenes. */
const SEITEN_DATEIEN = [...KERN_DATEIEN, 'SeitenAnsicht.js']

/**
 * Je Route die Dateien, nach deren Eintreffen die Ansicht noch umbaut, Daten und Paket der Ansicht; erst wenn alle da sind, beginnt die Ruhezeit (N42: nach festen
 * 3 s las ein ausgelasteter Rechner CLS 0, wo 0,0245 stand). Fehlt eine, ist der Lauf rot; eine neue Route braucht ihre Zeile hier.
 */
export const DATEIEN_JE_ROUTE = {
  '#/woche': KERN_DATEIEN,
  '#/monat': [...KERN_DATEIEN, 'MonthView.js'],
  '#/datenbank': DATENBANK_DATEIEN,
  '#/datenbank?sort=titel': DATENBANK_DATEIEN,
  '#/datenbank?q=wolf': DATENBANK_DATEIEN,
  '#/news': [...KERN_DATEIEN, 'news.json', 'NewsView.js', 'news-rest.json', 'news-spaet.js'],
  '#/saison': [...KERN_DATEIEN, 'SaisonView.js'],
  '#/verpasst': [...KERN_DATEIEN, 'VerpasstLeer.js'],
  '#/entdecken': [...KERN_DATEIEN, 'empfehlung.json', 'titles.json', 'EmpfehlungView.js', 'Schritte.js'],
  '#/abo': SEITEN_DATEIEN,
  '#/newsletter': SEITEN_DATEIEN,
  '#/quellen': SEITEN_DATEIEN,
}

/** Das Dateipaar der Woche dieses Berliner Tages: ab dem Montag nach dem Bau das der Folgewoche (`wochenPaar` in `web/src/lib/data.ts`). */
function wochenPaarAm(dist, tag) {
  const naechste = path.join(dist, `data/${NAECHSTE_WOCHE.start}.json`)
  return existsSync(naechste) && tag >= JSON.parse(readFileSync(naechste, 'utf8')).von ? NAECHSTE_WOCHE : { start: WOCHE_START, rest: WOCHE_REST }
}

/** Den Rest der Woche gibt es nur, wenn sie nicht ganz in ihre Startdatei passt (`shared/wochen-teil.ts`); dann baut die Woche nach ihm noch einmal um. `uhr`: Zeitpunkt der Browser-Uhr in ms. Statt `titles.json` und `events.json` zählt die Fassung, die die Seite aus diesem Bau holt (`titelDatei`, `terminDatei`). */
export function dateienFuer(route, dist, uhr = Date.now()) {
  const dateien = DATEIEN_JE_ROUTE[route]?.map((n) => (n === 'titles.json' ? titelDatei(dist) : n === 'events.json' ? terminDatei(dist) : n))
  if (route !== '#/woche') return dateien
  const rest = `${wochenPaarAm(dist, toIsoDate(new Date(uhr))).rest}.json`
  return existsSync(path.join(dist, 'data', rest)) ? [...dateien, rest] : dateien
}

/**
 * Dieselbe Messung mit der Browser-Uhr am Tag nach dem Bau: Zwischen Mitternacht und dem nächsten Bau ist der Bestand von gestern. Bis 25.12.2026 fiel ein Fehler
 * dort nur auf, wenn die Kette zufällig in diesen Stunden lief (Läufe 51683857671 und 51682495216: Datenbank CLS 0,28). Es sind die drei Ansichten mit eigener Kopfdatei.
 */
export const FOLGETAG_ROUTEN = ['#/woche', '#/datenbank', '#/saison'].map((route) => ({ route }))
/** Frist, in der die Dateien einer Route abgerufen sein müssen; sonst bricht die Messung ab, statt nichts zu messen. */
export const NACHLADE_FRIST_MS = 30000
/** Wartet auf die Antwort `da` (Versprechen) und wirft nach `frist` ms. */
export async function aufDatei(da, was, frist = NACHLADE_FRIST_MS) {
  let uhr
  const text = () => (typeof was === 'function' ? was() : was)
  const ablauf = new Promise((_, wirf) => (uhr = setTimeout(() => wirf(new Error(`cls-erstladen: ${text()} nach ${frist} ms nicht abgerufen, die Messung wäre blind`)), frist)))
  await Promise.race([da, ablauf]).finally(() => clearTimeout(uhr))
}

/** So lange muss die Seite nach der letzten Datei ohne DOM-Änderung sein und darf kaum rechnen, bis die Verschiebungen gelesen werden. */
export const RUHE_NACH_DATEI_MS = 1000
/** Frist, in der die Seite so zur Ruhe kommen muss. */
export const RUHE_GRENZE_MS = 20000
/** Ab diesem Anteil eines Takts in Aufgaben gilt der Hauptfaden als beschäftigt (beim Zeichnen gemessen 0,6 bis 1, in Ruhe unter 0,1). */
export const BELEGT_ANTEIL = 0.5
export const RUHE_TAKT_MS = 250

/** Läuft in der Seite: merkt sich den Zeitpunkt der letzten DOM-Änderung. */
export function aenderungHaken() {
  window.__letzte = 0
  new MutationObserver(() => (window.__letzte = performance.now())).observe(document, { childList: true, subtree: true, attributes: true, characterData: true })
}

/** Läuft in der Seite: seit `ms` hat sich nichts mehr geändert. */
export function seiteRuht(ms) {
  return performance.now() - window.__letzte > ms
}

/**
 * Wartet, bis die Seite `ms` lang unverändert ist und der Hauptfaden ab jetzt `ms` lang kaum rechnet. Die DOM-Ruhe allein reicht nicht: Die Ansicht zeichnet nach den Daten in
 * Zeitscheiben neben dem Dokument (`startTransition`), ausgelastet sekundenlang ohne Änderung und ohne lange Aufgabe (`#/monat` bei CPU 20x), dann erst steht sie.
 */
export async function ruheAbwarten(seite, ms = RUHE_NACH_DATEI_MS, frist = RUHE_GRENZE_MS) {
  const cdp = await seite.context().newCDPSession(seite)
  await cdp.send('Performance.enable')
  const stand = async () => {
    const werte = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
    return { rechnet: werte.TaskDuration, zeit: werte.Timestamp }
  }
  const ende = Date.now() + frist
  let vor = await stand()
  let ruhigSeit = vor.zeit
  while (Date.now() < ende) {
    await seite.waitForTimeout(RUHE_TAKT_MS)
    const jetzt = await stand()
    if ((jetzt.rechnet - vor.rechnet) / (jetzt.zeit - vor.zeit) >= BELEGT_ANTEIL) ruhigSeit = jetzt.zeit
    vor = jetzt
    if ((jetzt.zeit - ruhigSeit) * 1000 >= ms && (await seite.evaluate(seiteRuht, ms))) return
  }
  throw new Error(`cls-erstladen: Seite nach ${frist} ms nicht in Ruhe, die Messung wäre blind`)
}

/** Mittag (UTC) am Tag nach `stand` (Tag des Baus, `datenbank-kopf.json`); `null` ohne lesbaren Stand. */
export function folgetagMittag(stand) {
  return /^\d{4}-\d\d-\d\d$/.test(stand ?? '') ? Date.parse(`${stand}T12:00:00Z`) + 86_400_000 : null
}

/** Läuft in der Seite: stellt die Uhr um `versatz` ms vor; sie geht normal weiter, Zeitgeber bleiben unberührt. */
export function uhrVorstellen(versatz) {
  const Echt = Date
  window.Date = class extends Echt {
    constructor(...a) {
      super(...(a.length ? a : [Echt.now() + versatz]))
    }
    static now() {
      return Echt.now() + versatz
    }
  }
}

/** Zeit, die eine Datendatei im Netz braucht; `cls-wechsel.test.mjs` verlangt mindestens 200 ms, sonst wird die Messung blind. */
export const DATEN_VERZOEGERUNG_MS = 400

const PROFILE = {
  desktop: () => ({ viewport: { width: 1600, height: 900 } }),
  handy: () => ({ ...devices['Pixel 7'] }),
}

/**
 * Lädt jede Route einzeln in frischem Kontext und liefert { route, cls, eintraege }; mit `uhr` (ms) geht die Browser-Uhr ab diesem Zeitpunkt.
 * Die Ruhezeit beginnt erst, wenn alle Dateien der Route (`DATEIEN_JE_ROUTE` bzw. `{ route, dateien }`) da sind; nach `frist` ms ohne sie bricht der Lauf ab.
 */
export async function erstladenMessen({ dist, profil, routen = ROUTEN, uhr = null, frist = NACHLADE_FRIST_MS }) {
  const browser = await chromium.launch()
  try {
    const ergebnisse = []
    for (const eintrag of routen) {
      const { route, dateien = dateienFuer(route, dist, uhr ?? undefined) } = typeof eintrag === 'string' ? { route: eintrag } : eintrag
      if (!dateien) throw new Error(`cls-erstladen: ${route} ohne Dateiliste (DATEIEN_JE_ROUTE)`)
      const ctx = await browser.newContext({ ...PROFILE[profil](), serviceWorkers: 'block' })
      await ctx.route(/^https?:\/\//, (r) => (`${new URL(r.request().url()).origin}/` === BASIS ? r.fallback() : r.abort()))
      await ausDistLiefern(ctx, dist)
      // Datendateien brauchen im Netz Zeit; ohne Verzögerung gewinnt das Laden das Rennen gegen das erste Zeichnen und die Messung wäre blind.
      await ctx.route(/\.json(\?|$)/, async (r) => {
        await new Promise((fertig) => setTimeout(fertig, DATEN_VERZOEGERUNG_MS))
        await r.fallback()
      })
      const seite = await ctx.newPage()
      const zaehler = dateiZaehler(dateien)
      seite.on('requestfinished', (r) => zaehler.da(r.url()))
      await seite.addInitScript(shiftHaken)
      await seite.addInitScript(aenderungHaken)
      if (uhr !== null) await seite.addInitScript(uhrVorstellen, uhr - Date.now())
      await seite.goto(`${BASIS}${route}`, { waitUntil: 'load' })
      await aufDatei(zaehler.alle, () => `${route}: ${zaehler.fehlt().join(', ')}`, frist)
      await ruheAbwarten(seite)
      const eintraege = await seite.evaluate(() => window.__shifts)
      ergebnisse.push({ route, cls: clsSumme(eintraege), eintraege })
      await ctx.close()
    }
    return ergebnisse
  } finally {
    await browser.close()
  }
}

/**
 * Zustände, die der CLS-Wert allein am Desktop nicht trennt (der Fuß liegt dort meist ohnehin unter dem Bild):
 * `ladend` = Daten oder Paket kommen noch nicht, nach `warteMs` muss der Platzhalter stehen, der Fuß verborgen sein und der Hinweis „Lädt …“
 * erscheinen (`hinweis`: Anzahl); `frei` = Abruf abgewiesen (erst nach den Neuversuchen der Ladefunktion, zusammen 4,6 s, darum 6,5 s Wartezeit) oder hängend über die Frist von 8 s, dann sind Platzhalter und Hinweis weg und der Fuß sichtbar.
 * `verhalten`: abweisen (Fehler), haengen (nie), verzoegern (`ms` später).
 */
export const LADEFAELLE = [
  { name: 'Datenbank lädt', route: '#/datenbank?sort=titel', datei: /datenbank-kacheln\.json/, verhalten: 'haengen', warteMs: 1500, erwartet: 'ladend', hinweis: 0 },
  /* „News“ öffnet mit den Meldungen ihrer Kopfdatei; der Platzhalter steht nur, wenn auch die hängt und der volle Weg nach 4 s (`DB_KOPF_FRIST_MS`) auf `news.json` wartet. */
  { name: 'News lädt', route: '#/news', datei: /news(-kopf)?\.json/, verhalten: 'haengen', warteMs: 1500, erwartet: 'ladend', hinweis: 1 },
  { name: 'Saison lädt', route: '#/saison', datei: /saison\.json/, verhalten: 'haengen', warteMs: 1500, erwartet: 'ladend', hinweis: 1 },
  { name: 'Datenbank-Paket lädt', route: '#/datenbank', datei: /DatenbankBereich-.*\.js/, verhalten: 'verzoegern', ms: 2500, warteMs: 1200, erwartet: 'ladend', hinweis: 1 },
  { name: 'Seiten-Paket lädt', route: '#/quellen', datei: /SeitenAnsicht-.*\.js/, verhalten: 'verzoegern', ms: 2500, warteMs: 1200, erwartet: 'ladend', hinweis: 1 },
  { name: 'News abgewiesen', route: '#/news', datei: /news(-kopf)?\.json/, verhalten: 'abweisen', warteMs: 6500, erwartet: 'frei' },
  { name: 'Saison abgewiesen', route: '#/saison', datei: /saison\.json/, verhalten: 'abweisen', warteMs: 6500, erwartet: 'frei' },
  { name: 'Datenbank hängt', route: '#/datenbank?sort=titel', datei: /datenbank-kacheln\.json/, verhalten: 'haengen', warteMs: 9500, erwartet: 'frei' },
  { name: 'Datenbank-Vollbestand hängt', route: '#/datenbank', datei: /titles(-rest)?\.json/, verhalten: 'haengen', warteMs: 9500, erwartet: 'frei' },
  /* Die Vorgabe startet aus der Kopfdatei (N-591); hängt sie, startet nach 4 s der volle Weg (`DB_KOPF_FRIST_MS`), die Liste steht und der Fuß ist da. */
  /* Hier steht nie ein Platzhalter (bis 4 s ist die Seite gar nicht aufgebaut, der Fuß fehlt): kein eindeutiges Ereignis, `ohnePlatz` hält die feste Zeit (N-781). */
  { name: 'Datenbank-Kopf hängt', route: '#/datenbank', datei: /datenbank-kopf\.json/, verhalten: 'haengen', warteMs: 9500, erwartet: 'frei', ohnePlatz: true },
  /* Der Reiter „Jetzt“ startet aus der Kopfdatei der Saison (N-750); hängt sie, startet nach 4 s der volle Weg (`DB_KOPF_FRIST_MS`), die Karten stehen und der Fuß ist da. Wie bei der Datenbank-Kopfdatei: bis dahin kein Platzhalter, `ohnePlatz` (N-781). */
  { name: 'Saison-Kopf hängt', route: '#/saison', datei: /saison-kopf\.json/, verhalten: 'haengen', warteMs: 9500, erwartet: 'frei', ohnePlatz: true },
  { name: 'News hängt', route: '#/news', datei: /news(-kopf)?\.json/, verhalten: 'haengen', warteMs: 9500, erwartet: 'frei' },
  { name: 'Saison hängt', route: '#/saison', datei: /saison\.json/, verhalten: 'haengen', warteMs: 9500, erwartet: 'frei' },
]

/** Urteil über den Zustand nach dem Warten (siehe `LADEFAELLE`); `hinweis` nur prüfen, wenn der Fall ihn nennt. */
export function fussUrteil({ platz, fuss, hinweis }, erwartet, erwarteterHinweis) {
  const fussOk = erwartet === 'ladend' ? platz >= 1 && fuss === 'hidden' : platz === 0 && fuss === 'visible' && hinweis === 0
  return fussOk && (erwarteterHinweis === undefined || hinweis === erwarteterHinweis)
}

/** Fährt einen Fall: Route der Datei umbiegen (abweisen, hängen, verzögern). */
function umbiegen(fall) {
  return async (r) => {
    if (fall.verhalten === 'abweisen') return r.abort()
    if (fall.verhalten === 'haengen') return new Promise(() => {})
    await new Promise((fertig) => setTimeout(fertig, fall.ms))
    return r.fallback()
  }
}

/** Liest den Zustand der Seite (läuft im Browser, darum in sich geschlossen): Platzhalter, Sichtbarkeit des Fußes, Anzahl „Lädt …“-Hinweise. */
function zustandLesen() {
  return {
    platz: document.querySelectorAll('[data-ladeplatz]').length,
    fuss: document.querySelector('footer') ? getComputedStyle(document.querySelector('footer')).visibility : 'fehlt',
    hinweis: [...document.querySelectorAll('main [role="status"]')].filter((k) => k.textContent === 'Lädt …').length,
  }
}

/** Frist, in der die Seite nach dem Laden-Ereignis aufgebaut sein muss (Fuß im Dokument); ein ausgelasteter Rechner braucht Sekunden (N-756). */
export const AUFBAU_FRIST_MS = 20000
/** Frist, in der ein erwarteter „Lädt …“-Hinweis nach dem Aufbau erscheinen muss (er kommt 300 ms nach dem Platzhalter und bleibt bis zur Frist von 8 s). */
export const HINWEIS_FRIST_MS = 6000

/** Läuft im Browser: steht mindestens ein Platzhalter? (Der Platzhalter muss einmal gestanden haben, bevor „frei“ etwas aussagt.) */
export function platzSteht() {
  return document.querySelectorAll('[data-ladeplatz]').length >= 1
}

/** Läuft im Browser: der Endzustand „frei“ (kein Platzhalter, kein „Lädt …“, Fuß sichtbar) ist erreicht. */
export function freiErreicht() {
  const fuss = document.querySelector('footer')
  const hinweise = [...document.querySelectorAll('main [role="status"]')].filter((k) => k.textContent === 'Lädt …').length
  return document.querySelectorAll('[data-ladeplatz]').length === 0 && hinweise === 0 && !!fuss && getComputedStyle(fuss).visibility === 'visible'
}

/**
 * Wartepunkte eines Falls statt fester Zeit ab dem Laden-Ereignis (der Aufbau der Seite hängt an der Last des Rechners, N-756, N-781):
 * erst bis der Fuß im Dokument steht (`aufbau`). Dann je Art:
 * - `ladend` mit Hinweis: bis der Hinweis so oft da ist (`hinweisBis`);
 * - `frei`: bis der Platzhalter einmal stand (`platzErst`) und danach weg ist, der Fuß sichtbar (`freiBis` = Frist in ms ab dem Platzhalter, die alte feste Wartezeit);
 * - `ladend` ohne Hinweis (Datenbank): kein Ereignis, denn „es erscheint kein Hinweis“ ist eine Verneinung, die nur Zeit beweist; bleibt bei der festen Zeit `warteMs` ab dem Aufbau.
 * - `frei` ohne Platzhalter (`ohnePlatz`, Kopfdatei hängt): kein Ereignis, der Endzustand gälte schon beim Aufbau; bleibt bei der festen Zeit.
 */
export function wartePlan(fall) {
  const hinweisErwartet = fall.erwartet === 'ladend' && fall.hinweis >= 1
  const frei = fall.erwartet === 'frei' && !fall.ohnePlatz
  return { aufbau: true, platzErst: frei, hinweisBis: hinweisErwartet ? fall.hinweis : null, freiBis: frei ? fall.warteMs : null, festMs: hinweisErwartet || frei ? 0 : fall.warteMs }
}

const verfehlt = (name) => (e) => console.log(`  Wartepunkt verfehlt (${name}): ${String(e.message).split('\n')[0]}`)

/** Wartet, bis der Fall seinen Zustand erreicht haben muss; ein verfehlter Wartepunkt wird gemeldet und fällt nicht aus, das Urteil über den Zustand folgt danach. */
export async function auswarten(seite, fall) {
  const plan = wartePlan(fall)
  const meldung = verfehlt(fall.name)
  if (plan.aufbau) await seite.waitForSelector('footer', { state: 'attached', timeout: AUFBAU_FRIST_MS }).catch(meldung)
  if (plan.platzErst) await seite.waitForFunction(platzSteht, null, { timeout: AUFBAU_FRIST_MS }).catch(meldung)
  if (plan.hinweisBis !== null) {
    const zaehlen = (n) => [...document.querySelectorAll('main [role="status"]')].filter((k) => k.textContent === 'Lädt …').length === n
    await seite.waitForFunction(zaehlen, plan.hinweisBis, { timeout: HINWEIS_FRIST_MS }).catch(meldung)
  }
  if (plan.freiBis !== null) await seite.waitForFunction(freiErreicht, null, { timeout: plan.freiBis }).catch(meldung)
  if (plan.festMs > 0) await seite.waitForTimeout(plan.festMs)
}

/** Lädt jeden Fall in frischem Kontext und liefert { name, platz, fuss, hinweis, ok }. */
export async function ladefehlerMessen({ dist, profil }) {
  const browser = await chromium.launch()
  try {
    const ergebnisse = []
    for (const fall of LADEFAELLE) {
      const ctx = await browser.newContext({ ...PROFILE[profil](), serviceWorkers: 'block' })
      await ctx.route(/^https?:\/\//, (r) => (`${new URL(r.request().url()).origin}/` === BASIS ? r.fallback() : r.abort()))
      await ausDistLiefern(ctx, dist)
      await ctx.route(fall.datei, umbiegen(fall))
      const seite = await ctx.newPage()
      await seite.goto(`${BASIS}${fall.route}`, { waitUntil: 'load' })
      await auswarten(seite, fall)
      const zustand = await seite.evaluate(zustandLesen)
      ergebnisse.push({ name: fall.name, ...zustand, ok: fussUrteil(zustand, fall.erwartet, fall.hinweis) })
      await ctx.close()
    }
    return ergebnisse
  } finally {
    await browser.close()
  }
}

/** Hinweiszeile für gemischten Bestand, nur bei rotem Lauf (`rot` wahr); sonst `null`. Eigene Funktion, damit ein Test die Entscheidung ausführt. */
export function bestandHinweis(wurzel, rot) {
  const gemischt = rot ? bestandGleichstand(wurzel) : null
  return gemischt ? `HINWEIS: ${gemischt.text}` : null
}

/** Mittag des Folgetags aus der ausgelieferten Kopfdatei; ohne lesbaren Stand bricht die Messung ab, statt still mit der heutigen Uhr zu messen. */
export function folgetagUhr(dist) {
  const uhr = folgetagMittag(JSON.parse(readFileSync(path.join(dist, 'data', 'datenbank-kopf.json'), 'utf8')).stand)
  if (uhr === null) throw new Error('cls-erstladen: datenbank-kopf.json ohne lesbaren Stand, der Folgetag lässt sich nicht messen')
  return uhr
}

async function main() {
  const arg = (name, vorgabe) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : vorgabe)
  if (!browserDa('cls-erstladen', chromium)) return
  const wurzel = path.resolve(import.meta.dirname, '..')
  if (!distPruefen(wurzel)) return
  const grenze = Number(arg('grenze', GRENZE))
  const gewaehlt = Object.keys(PROFILE).filter((p) => process.argv.includes(`--${p}`))
  for (const profil of gewaehlt.length ? gewaehlt : Object.keys(PROFILE)) {
    const dist = path.join(wurzel, 'dist')
    const folgetag = await erstladenMessen({ dist, profil, routen: FOLGETAG_ROUTEN, uhr: folgetagUhr(dist) })
    const ergebnisse = [...await erstladenMessen({ dist, profil }), ...folgetag.map((r) => ({ ...r, route: `${r.route} +1 Tag` }))]
    console.log(`cls-erstladen ${profil}: ${ergebnisse.length} Routen, Grenze ${grenze}`)
    for (const r of ergebnisse) {
      const zu = r.cls >= grenze
      console.log(`${profil.padEnd(8)} ${r.route.padEnd(19)} CLS ${r.cls}${zu ? '  ZU HOCH' : ''}`)
      if (zu) for (const e of r.eintraege) for (const q of e.quellen) console.log(`           ${e.value.toFixed(4)} ${q.knoten} y ${q.von} -> ${q.nach}`)
      if (zu) process.exitCode = 1
    }
  }
  /* Rot ohne eigene Schuld (N-706, N-710): gemischter Bestand auf `zug` meldet sich hier mit seiner Ursache, bevor der PR verdächtigt wird. */
  const hinweis = bestandHinweis(wurzel, process.exitCode)
  if (hinweis) console.log(hinweis)
  const fehlerfaelle = await ladefehlerMessen({ dist: path.join(wurzel, 'dist'), profil: 'desktop' })
  console.log(`cls-erstladen Ladezustände: ${fehlerfaelle.length} Fälle`)
  for (const f of fehlerfaelle) {
    console.log(`${f.name.padEnd(22)} Platzhalter ${f.platz}, Hinweis ${f.hinweis}, Fuß ${f.fuss}${f.ok ? '' : '  FUSS FALSCH'}`)
    if (!f.ok) process.exitCode = 1
  }
  // Titel-Seiten am Handy, gedrosselt, Maximum aus mehreren Läufen (PR 7361): Lighthouse trifft den Sprung nur zufällig.
  detailAusgeben(await detailMessen({ dist: path.join(wurzel, 'dist') }), GRENZE_DETAIL)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
}
