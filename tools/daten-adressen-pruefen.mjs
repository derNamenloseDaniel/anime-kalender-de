#!/usr/bin/env node
/**
 * Prüft am gebauten `dist/`, dass die Datenadressen die Inhalts-Kennung der Datei tragen (`tools/daten-kennungen.ts`):
 * `meta.json` nennt `dateien`, die Vorlade-Links im HTML tragen genau diese Kennungen (meta und patchnotes: die Code-Version),
 * jede Kopfdatei (`shared/start-koepfe.ts`) und `cartoon-seiten/` sind dabei, die vorgeladenen Pakete der Ansichten und des Panels liegen im Bau, ihre größten Bilder sind die aus den ausgelieferten Kopfdateien,
 * und das Bündel kennt sie, aus denen `loadJson()` seine Adressen baut. `dateien` wird am ausgelieferten `dist/data` neu gerechnet.
 * Aufruf: node tools/daten-adressen-pruefen.mjs [--dist <ordner>]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { CARTOON_SEITEN_MUSTER } from '../shared/cartoon-seiten.ts'
import { NEWS_REST } from '../shared/news-teil.ts'
import { START_KOEPFE } from '../shared/start-koepfe.ts'
import { toIsoDate } from '../shared/time.ts'
import { NAECHSTE_WOCHE, WOCHE_REST, WOCHE_START } from '../shared/wochen-teil.ts'
import { NACH_DEM_BAU_UMGESCHRIEBEN, dateiKennungen } from './daten-kennungen.ts'
import { kopfAnsichtBilder } from './vite-vorladen-bilder.ts'

const arg = (name, vorgabe) => resolve(process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : vorgabe)
const dist = arg('--dist', join(import.meta.dirname, '..', 'dist'))
const lies = (pfad) => readFileSync(join(dist, pfad), 'utf8')
const fehler = []

const dateien = JSON.parse(lies('data/meta.json')).dateien ?? {}
const version = JSON.parse(lies('version.json')).v
const eintraege = Object.entries(dateien)
const datenOrdner = join(dist, 'data')
const soll = dateiKennungen(datenOrdner, NACH_DEM_BAU_UMGESCHRIEBEN)
for (const name of new Set([...Object.keys(soll), ...Object.keys(dateien)])) if (soll[name] !== dateien[name]) fehler.push(`dateien["${name}"] = ${dateien[name]}, aus dem Inhalt von ${datenOrdner} folgt ${soll[name]}`)
if (eintraege.length === 0) fehler.push('data/meta.json trägt kein `dateien`')
for (const [name, kennung] of eintraege) if (!/^[0-9a-f]{8}$/.test(kennung)) fehler.push(`dateien["${name}"] = ${kennung} ist kein 8-stelliger Hash`)
for (const name of ['meta.json', 'patchnotes.json']) if (name in dateien) fehler.push(`${name} wird nach dem Kopieren umgeschrieben und darf keinen Inhalts-Hash tragen`)

const html = lies('index.html')
const vorgeladen = [...html.matchAll(/"([\w/-]+)":"[^"]*?\/data\/([\w/-]+\.json)\?v=([^"]+)"/g)]
if (vorgeladen.length === 0) fehler.push('index.html lädt keine Startdaten vor')
for (const [, , datei, v] of vorgeladen) {
  const ordner = `${datei.split('/')[0]}/`
  const soll = datei.includes('/') ? dateien[ordner] : datei in dateien ? dateien[datei] : version
  if (v !== soll) fehler.push(`Vorladen ${datei}: ?v=${v}, erwartet ${soll}`)
}
const vorgeladeneDateien = vorgeladen.map((m) => m[2])
/* Fehlte eine Kopfdatei, startete ihre Ansicht still wieder aus den vollen Dateien; fehlten die dünnen Termine, lüde die Seite still wieder `events.json`. */
for (const datei of ['meta.json', 'titles-core.json', 'releases.json', 'events-duenn.json', `${CARTOON_SEITEN_MUSTER}.json`, ...Object.values(START_KOEPFE).map((n) => `${n}.json`)]) if (!vorgeladeneDateien.includes(datei)) fehler.push(`Vorladen: ${datei} fehlt`)

/** Die Paketliste des Vorlade-Skripts (`tools/vite-vorladen-pakete.ts`). */
const pakete = [...new Set([...(/ pakete = (\[.*?\]), nimm = /.exec(html)?.[1] ?? '').matchAll(/"(\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))]
if (pakete.length === 0) fehler.push('Vorladen: kein Paket einer Ansicht')
/* Ohne ihn fände der Browser den Kalender erst nach dem Bündel, und der Service Worker legte ihn nicht für offline ab. */
const kalender = / pakete = \[\[\["","woche"[^\]]*\],(\["[^"]*\/KalenderBereich-[^\]]*\])/.exec(html)
if (!kalender) fehler.push('Vorladen: Paket des Kalenders fehlt')
/* Ohne den Schnitt (`tools/vite-buendel-schnitt.ts`) zerfällt er in neun Dateien, und sein Start wird langsamer. */
else if (JSON.parse(kalender[1]).length > 2) fehler.push(`Vorladen: der Kalender besteht aus ${JSON.parse(kalender[1]).length} Dateien statt höchstens zwei`)
/** Die Pakete des Panels über einem Titel in der Raute (`tools/vite-vorladen-titel.ts`). */
const panel = JSON.parse(/if \(fremd\) (\[.*?\])\.forEach\(paket\)/.exec(html)?.[1] ?? '[]')
for (const name of ['DetailPanel', 'titel-start-laden']) if (!panel.some((p) => p.includes(`/${name}-`))) fehler.push(`Vorladen: Paket ${name} des Panels fehlt`)
for (const p of [...pakete, ...panel]) if (!existsSync(join(dist, p))) fehler.push(`Vorladen: Paket ${p} fehlt im Bau`)

/* Nachgerechnet aus `dist/data`: Fehlte die Übergabe in `vite.config.ts`, lüde das größte Bild still wieder erst nach dem Bündel. */
const kopfVon = (ansicht) => {
  const pfad = join(datenOrdner, `${START_KOEPFE[ansicht]}.json`)
  return existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : undefined
}
const bilder = JSON.stringify(kopfAnsichtBilder({ news: kopfVon('news'), entdecken: kopfVon('entdecken') }, toIsoDate(new Date(JSON.parse(lies('data/meta.json')).generatedAt)))).replace(/</g, '\\u003c')
if (!html.includes(` kopfBilder = ${bilder}, pakete = `)) fehler.push(`Vorladen: Bilder der Ansichten sind nicht ${bilder}`)

/* Trägt die Kopfdatei nur den Anfang, fehlten ohne `news-rest.json` die übrigen Tage und das Kino, bis der volle Datensatz da ist. */
if (kopfVon('news')?.erst) {
  if (!existsSync(join(datenOrdner, `${NEWS_REST}.json`))) fehler.push(`data/${NEWS_REST}.json fehlt, news-kopf.json trägt nur den Anfang`)
  if (!vorgeladeneDateien.includes(`${NEWS_REST}.json`)) fehler.push(`Vorladen: ${NEWS_REST}.json fehlt`)
}

/* Ebenso jede der beiden Wochen: Ohne ihren Rest blieben die übrigen Tage leere Plätze, bis der volle Datensatz da ist. */
const wochen = [{ start: WOCHE_START, rest: WOCHE_REST }, NAECHSTE_WOCHE].map(({ start, rest: restName }) => {
  if (!existsSync(join(datenOrdner, `${start}.json`))) return void fehler.push(`data/${start}.json fehlt`)
  if (!vorgeladeneDateien.includes(`${start}.json`)) fehler.push(`Vorladen: ${start}.json fehlt`)
  const { von, bis, erst } = JSON.parse(lies(`data/${start}.json`))
  const rest = existsSync(join(datenOrdner, `${restName}.json`)) ? JSON.parse(lies(`data/${restName}.json`)) : undefined
  if (erst?.marke !== rest?.marke) fehler.push(`data/${restName}.json (${rest?.marke ?? 'fehlt'}) gehört nicht zu ${start}.json (${erst?.marke ?? 'ganze Woche'})`)
  if (erst && !vorgeladeneDateien.includes(`${restName}.json`)) fehler.push(`Vorladen: ${restName}.json fehlt`)
  return { von, bis }
})

const buendel = readdirSync(join(dist, 'assets')).filter((n) => n.endsWith('.js')).map((n) => lies(join('assets', n))).join('\n')
for (const [name, kennung] of eintraege) if (!buendel.includes(`"${name}":"${kennung}"`)) fehler.push(`Bündel kennt ${name}:${kennung} nicht`)
/* Wechselten Skript und App nicht am selben Montag, lüde der Kalender dann beide Wochen oder wieder alles. */
const [, danach] = wochen
if (danach && !html.includes(`(heute >= '${danach.von}') { W = ${JSON.stringify(danach)};`)) fehler.push(`Vorladen: Das Skript wechselt nicht am ${danach.von} in die nächste Woche`)
if (danach && !new RegExp(`>= ?"${danach.von}"`).test(buendel)) fehler.push(`Bündel wechselt nicht am ${danach.von} in die nächste Woche`)
for (const name of NACH_DEM_BAU_UMGESCHRIEBEN) if (!buendel.includes(`"${name}":"${version}"`)) fehler.push(`Bündel kennt ${name} nicht mit der Code-Version ${version}`)

if (fehler.length) {
  console.error('✖ Daten-Adressen:', fehler.join('; '))
  process.exit(1)
}
console.log(`  ✓ Daten-Adressen: ${eintraege.length} Kennungen in meta.json, Vorladen und Bündel gleich (${vorgeladen.length} vorgeladene Links, ${pakete.length + panel.length} Paketdateien)`)
