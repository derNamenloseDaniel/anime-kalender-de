/**
 * Lesespur von `check:logic` (01.01.2027): Der Bestandsbau fuhr fast immer alle Prüfungen, auch wenn sich nur Dateien unserer eigenen Läufe bewegt hatten.
 * Der Job „Lesespur“ in nachlauf.yml fährt `check:logic` unter `strace` und hält je Prüfung fest, welche beweglichen Dateien sie anfasst (`BEWEGLICH`), dazu den Hash
 * jeder zählenden Datei (`dateiStaende`, tools/logik-beleg.mjs). Der Bau lässt danach nur aus, was in diesem Lauf auf demselben Code grün war und keine
 * geänderte Datei angefasst hat. Genannt wird, was ausgelassen wird; jede unbekannte Prüfung läuft. Alles Unsichere läuft mit: rote Prüfungen, git-Leser, Zugriffe auf unversionierte Daten, Spur ohne die
 * Prüfdatei selbst. Voll läuft alles, wenn sich außerhalb von `BEWEGLICH` etwas bewegt hat, die Spur fehlt, unlesbar oder älter als `GUELTIG_STUNDEN` ist.
 *
 * Aufrufe:
 *   node tools/check-logic-alle.mjs --spur <ordner>          schreibt je Prüfung eine Rohspur und `ergebnisse.json` (nur Linux mit strace).
 *   node tools/logik-spur.mjs bauen <ordner> <spur>          fasst den Ordner zur Spur zusammen.
 *   node tools/logik-spur.mjs waehlen <spur> <aus>           Exit 0: <aus> nennt die auslassbaren Prüfungen; Exit 1: voll (Grund auf stdout).
 */
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { pathToFileURL } from 'node:url'
import { dateiStaende, zaehlt } from './logik-beleg.mjs'

/** Pfade, die sich zwischen Spur und Bau bewegen dürfen; nur Zugriffe darauf stehen in der Spur. Code liegt nie hier. */
export const BEWEGLICH = /^(data\/(?!cache\/)|daniel-zum-abarbeiten\/|public\/og\/|extension\/offene-)/
/** Ordner, die zu den beweglichen gehören oder über ihnen liegen: ihre Auflistung zählt. */
const ORDNER = /^(data|daniel-zum-abarbeiten|public|public\/og|extension)(\/|$)/
/** Unversionierte Daten: im Abdruck nicht sichtbar, wer sie anfasst, läuft immer. */
const UNSICHTBAR = /^(data\/cache|public\/data)(\/|$)/
/** Von `.gitignore` verdeckte Orte unter den beweglichen: ebenfalls ohne Dateistand (der Test gleicht die Liste mit `.gitignore` ab). */
const IGNORIERT = /^data\/(bestand\.sqlite|proposals\/anime2you-entwurf\.yaml)$|^daniel-zum-abarbeiten\/(uebersicht|bilder|\.uebersicht)|\.(log|tmp|local)$/
/** Beweglich, aber ohne Dateistand: eine Änderung dort wäre beim Auswählen nicht zu sehen. */
const ohneStand = (pfad) => BEWEGLICH.test(pfad) && (!zaehlt(pfad) || IGNORIERT.test(pfad))
/** `connect` über das Netz (Namensauflösung oder fremde Adresse); Verbindungen zum eigenen Rechner zählen nicht. */
const netz = (zeile) => /\bconnect\(.*sa_family=AF_INET/.test(zeile) && (zeile.includes('htons(53)') || !/"(127\.[\d.]+|::1|::ffff:127\.[\d.]+|0\.0\.0\.0|::)"/.test(zeile))
export const GUELTIG_STUNDEN = 24

const TEXTE = /"((?:[^"\\]|\\.)*)"|<([^<>]*)>/g
const BASIS = /AT_FDCWD<([^<>]*)>/

/** Alle Pfade einer strace-Zeile unter `wurzel`, relativ zu ihr (auch aus den Vermerken `<…>` der Dateinummern). */
function pfadeDerZeile(zeile, wurzel) {
  const basis = BASIS.exec(zeile)?.[1] ?? wurzel
  const treffer = []
  for (const [, text, vermerk] of zeile.matchAll(TEXTE)) {
    const roh = text ?? vermerk
    if (!roh) continue
    const voll = roh.startsWith('/') ? posix.normalize(roh) : posix.join(basis, roh)
    if (voll.startsWith(`${wurzel}/`)) treffer.push(voll.slice(wurzel.length + 1).replace(/\/$/, ''))
  }
  return treffer
}

/** Spur einer Prüfung: `{ liest, ordner, immer }`; `immer` nennt den Grund, sie nie auszulassen, sonst null. */
export function auswerten(text, wurzel, datei) {
  const liest = new Set()
  const ordner = new Set()
  let immer = null
  let selbst = false
  for (const zeile of text.split('\n')) {
    const geoeffnet = /\bopen(at2?)?\(/.test(zeile)
    const auflistung = geoeffnet && zeile.includes('O_DIRECTORY')
    const wechsel = /\bchdir\(/.test(zeile)
    if (netz(zeile)) immer ??= 'spricht mit dem Netz'
    for (const pfad of pfadeDerZeile(zeile, wurzel)) {
      if (pfad === datei && geoeffnet) selbst = true
      if (geoeffnet && pfad.startsWith('.git/')) immer ??= 'liest git'
      else if (UNSICHTBAR.test(pfad)) immer ??= `fasst ${pfad.split('/').slice(0, 2).join('/')} an`
      else if (wechsel && ORDNER.test(pfad)) immer ??= `wechselt nach ${pfad}`
      else if (ohneStand(pfad) || (auflistung && ohneStand(`${pfad}/x.png`))) immer ??= `fasst ${pfad} ohne Dateistand an`
      else if (auflistung && ORDNER.test(pfad)) ordner.add(pfad)
      else if (BEWEGLICH.test(pfad)) liest.add(pfad)
    }
  }
  if (!selbst) immer ??= 'Spur ohne die Prüfdatei'
  return { liest: [...liest], ordner: [...ordner], immer }
}

/** Spur-Datei aus den Ergebnissen (`{ datei, status, text }`) und den Dateiständen. */
export function spurBauen(ergebnisse, wurzel, staende, jetzt) {
  const pruefungen = {}
  for (const { datei, status, text } of ergebnisse) {
    const spur = auswerten(text, wurzel, datei)
    pruefungen[datei] = status === 0 ? spur : { ...spur, immer: `im Spur-Lauf rot (Exit ${status})` }
  }
  return { zeit: new Date(jetzt).toISOString(), dateien: Object.fromEntries(staende), pruefungen }
}

/** Geänderte, neue und gelöschte Pfade zwischen Spur und Arbeitskopie. */
export function geaendert(vorher, staende) {
  const jetzt = new Map(staende)
  const alle = new Set([...Object.keys(vorher), ...jetzt.keys()])
  return [...alle].filter((p) => vorher[p] !== jetzt.get(p)).sort()
}

// Auch unter einem nur angefragten Pfad: Entsteht ein Ordner erst, sieht eine Prüfung, die nach ihm fragte, jetzt etwas anderes.
const beruehrt = (spur, pfade) => pfade.some((p) => spur.liest.some((l) => p === l || p.startsWith(`${l}/`)) || spur.ordner.some((o) => p.startsWith(`${o}/`)))

/** Welche Prüfungen darf der Stand `staende` auslassen? `{ voll: Grund }` oder `{ aus, von, geaendert }`. */
export function waehlen(spur, staende, jetzt) {
  const alter = (jetzt - Date.parse(spur?.zeit)) / 3_600_000
  if (!(alter >= 0 && alter <= GUELTIG_STUNDEN)) return { voll: `Spur vom ${spur?.zeit} ist nicht aus den letzten ${GUELTIG_STUNDEN} Stunden` }
  const pfade = geaendert(spur.dateien, staende)
  const fest = pfade.filter((p) => !BEWEGLICH.test(p))
  if (fest.length) return { voll: `seit der Spur geändert: ${fest.slice(0, 3).join(', ')}${fest.length > 3 ? ` und ${fest.length - 3} weitere` : ''}` }
  const alle = Object.entries(spur.pruefungen)
  const aus = alle.filter(([, p]) => p.immer === null && !beruehrt(p, pfade)).map(([datei]) => datei)
  return { aus, von: alle.length, geaendert: pfade }
}

/** `bauen`: Rohspuren eines Laufs (`ergebnisse.json`: `{ datei, status, spur }`) zur Spur-Datei. */
export function bauen(ordner, ziel, cwd = process.cwd(), jetzt = Date.now()) {
  const ergebnisse = JSON.parse(readFileSync(join(ordner, 'ergebnisse.json'), 'utf8')).map((e) => ({ ...e, text: readFileSync(join(ordner, e.spur), 'utf8') }))
  writeFileSync(ziel, JSON.stringify(spurBauen(ergebnisse, realpathSync(cwd), dateiStaende(cwd), jetzt)))
  return ergebnisse.length
}

/** Kommandozeile `waehlen` (jeder Fehler heißt voll) und `bauen`. */
export function main([befehl, spurDatei, ausDatei], cwd = process.cwd(), ausgabe = console.log, jetzt = Date.now()) {
  if (befehl === 'bauen' && ausDatei) {
    ausgabe(`Lesespur für ${bauen(spurDatei, ausDatei, cwd, jetzt)} Prüfungen nach ${ausDatei} geschrieben.`)
    return 0
  }
  if (befehl !== 'waehlen' || !ausDatei) {
    ausgabe('Aufruf: node tools/logik-spur.mjs waehlen <spur.json> <aus.txt> | bauen <ordner> <spur.json>')
    return 2
  }
  try {
    if (!existsSync(spurDatei)) {
      ausgabe('check:logic voll: keine Lesespur vorhanden')
      return 1
    }
    const spur = JSON.parse(readFileSync(spurDatei, 'utf8'))
    const r = waehlen(spur, dateiStaende(cwd), jetzt)
    if (r.voll || !r.aus.length) {
      ausgabe(`check:logic voll: ${r.voll ?? 'nichts auslassbar'}`)
      return 1
    }
    writeFileSync(ausDatei, `${r.aus.join('\n')}\n`)
    ausgabe(`check:logic lässt ${r.aus.length} von ${r.von} Prüfungen aus: Code gleich, ${r.geaendert.length} Datendatei(en) seit der Lesespur vom ${spur.zeit} geändert, keine davon lesen sie.`)
    return 0
  } catch (fehler) {
    ausgabe(`check:logic voll: Lesespur nicht auswertbar (${String(fehler.message).split('\n')[0]})`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)))
}
