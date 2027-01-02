/**
 * Anker gegen die PR-Basis (01.01.2027, #8813): Steht ein Suchtext auf mehreren Zeilen, findet die Suche den Anker auch auf der falschen Fundstelle, und
 * „0 Anker nicht auffindbar“ sagt nichts darüber. Hier wird die Zeile, die der Anker an der Basis traf, über den Diff auf die heutige Quelle abgebildet
 * (`zielZeile`, tools/mutationsanker-bezug.mjs) und mit der Zeile verglichen, die er jetzt trifft, auch wenn sein Eintrag inzwischen geändert wurde.
 * Suchtexte auf nur einer Zeile bleiben außen vor: dort ist `zeile` ein Hinweis. Neue Mutanten (an der Basis ohne Gegenstück) setzt ihr Autor.
 * Verglichen wird nur, wo sich die Quelle gegenüber der Basis geändert hat: Ändert ein PR allein die Liste, berichtigt er womöglich einen alten Anker.
 * Absichtlich auf eine andere Fundstelle gesetzt: dem Mutanten einen neuen Namen geben (im PR auch „Anker: absichtlich – Grund“ im Text).
 * Aufrufer: tools/mutationsanker.mjs (--alle, --diff, Listen, --ankern), tools/mutationsanker-alle.test.mjs (Kette). Test: tools/mutationsanker-basis.test.mjs.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { istAnker, namensTraeger, ziehNamenNach } from './mutationsanker-ankern.mjs'
import { fundzeile, hunksZwischen, zielZeile } from './mutationsanker-bezug.mjs'
import { objektSpannen, setzeOrt } from './mutationsanker-schieben.mjs'
import { normalisierePfad, trefferZeilen, zeilentextFuer } from './mutationslaeufer.mjs'
import { basisLeser } from './ratsche-basis.mjs'

const ohneCr = (text) => text.replaceAll('\r\n', '\n')

/** Absichtlich umgesetzte Anker: eine Zeile „Anker: absichtlich – Grund“ im PR-Text (auch für tools/pr-vorpruefung-ankerziel.mjs). */
export const ankerAbsicht = (text) => /^Anker: absichtlich\s*[–-]\s*\S/m.test(text)

const genannteDateien = (text) => [...new Set(Array.from(text.matchAll(/"datei"\s*:\s*("(?:[^"\\]|\\.)*")/g), (m) => JSON.parse(m[1])))]

/** Anker eines Listentexts als { von, bis, a, schluessel }; der Schlüssel übersteht Verschiebungen (Zeilenzahlen im Namen gestrichen). Kaputte Listen: leer (sie meldet die Ankerprüfung). */
function ankerDerListe(text) {
  let spannen, objekte
  try {
    spannen = objektSpannen(text)
    objekte = spannen.map(([von, bis]) => JSON.parse(text.slice(von, bis)))
  } catch (e) {
    console.warn(`mutationsanker: Liste ohne Basisvergleich (${e.message.split('\n')[0]}), den Fehler meldet die Ankerprüfung`)
    return []
  }
  return objekte.flatMap((a, i) => {
    if (!istAnker(a) || a.zeile === undefined || a.suche === '@ENDE') return []
    const name = objekte[namensTraeger(spannen, objekte, i)]?.name ?? ''
    const schluessel = JSON.stringify([name.replace(/:\d+(?:[-–]\d+)?/g, ':'), a.datei, a.suche, a.ersetze, a.nr ?? null])
    return [{ von: spannen[i][0], bis: spannen[i][1], a, name, schluessel }]
  })
}

const gruppen = (anker) => anker.reduce((je, e) => je.set(e.schluessel, [...(je.get(e.schluessel) ?? []), e]), new Map())

/** Wohin sind die Zeilen gewandert, die die Anker `basis` damals trafen? null, sobald eine nicht sicher abzubilden ist (geändert, gelöscht, schon damals tot). */
function sollZeilen(basis, alt, neu, hunks) {
  const soll = []
  for (const { a: { zeilentext, ...a } } of basis) {
    const traf = fundzeile(alt, { ...a, zeilentext }) ?? fundzeile(alt, a)
    const ziel = traf === null ? null : zielZeile(alt, neu, hunks(), { ...a, zeile: traf })
    if (ziel?.zeile === undefined) return null
    soll.push(ziel.zeile)
  }
  return soll
}

/** Abweichungen einer Gruppe gleicher Mutanten: jede Soll-Zeile deckt einen Anker; bleiben gleich viele übrig, gehören sie der Reihe nach zusammen, sonst ohne Vorschlag. */
function gruppenAbweichung(jetzt, soll, quelle) {
  const offen = [...soll]
  const falsch = jetzt.filter((e) => {
    const i = offen.indexOf(fundzeile(quelle, e.a))
    if (i === -1) return true
    offen.splice(i, 1)
    return false
  })
  if (!offen.length) return []
  const passend = falsch.length === offen.length
  falsch.sort((x, y) => x.a.zeile - y.a.zeile)
  offen.sort((x, y) => x - y)
  return falsch.map((e, i) => ({ ...e, ist: fundzeile(quelle, e.a), soll: passend ? offen[i] : null, kandidaten: offen }))
}

/**
 * Anker des Listentexts, die eine andere Fundstelle treffen als die abgebildete der Basis. `stand` = { lies, liesBasis, hunks(datei, alt, neu), textBasis };
 * `nurDatei` beschränkt auf eine Zieldatei. Ohne Liste an der Basis (neue Liste) nichts.
 */
export function listeAbweichungen(text, { lies, liesBasis, hunks, textBasis }, nurDatei = null, cwd = process.cwd()) {
  if (textBasis === null) return []
  // Alle genannten Quellen unverändert (fast jede Liste): die Liste wird nicht erst zerlegt (sonst dreifache Laufzeit).
  if (genannteDateien(text).every((d) => lies(d) === liesBasis(d))) return []
  const nurPfad = nurDatei === null ? null : normalisierePfad(nurDatei, cwd)
  const jetzt = ankerDerListe(text)
  const basis = gruppen(ankerDerListe(textBasis))
  return [...gruppen(jetzt)].flatMap(([schluessel, gruppe]) => {
    const { datei } = gruppe[0].a
    if (!basis.has(schluessel) || (nurPfad !== null && normalisierePfad(datei, cwd) !== nurPfad)) return []
    const [roh, rohBasis] = [lies(datei), liesBasis(datei)]
    if (roh === null || rohBasis === null || roh === rohBasis) return []
    const [neu, alt] = [ohneCr(roh), ohneCr(rohBasis)]
    if (gruppe.every((e) => trefferZeilen(neu, e.a).length < 2 && trefferZeilen(alt, e.a).length < 2)) return []
    const soll = sollZeilen(basis.get(schluessel), alt, neu, () => hunks(datei, alt, neu))
    return soll === null ? [] : gruppenAbweichung(gruppe, soll, neu)
  })
}

/** Setzt die Anker mit eindeutigem Soll um (samt `zeilentext` und `datei:zeile` im Namen); alles andere bleibt byte-gleich. Rückgabe: { text, geaendert }. */
export function setzeAbweichungen(text, abweichungen, lies) {
  let ergebnis = ''
  let ende = 0
  let geaendert = 0
  for (const e of abweichungen.filter((x) => x.soll !== null).sort((x, y) => x.von - y.von)) {
    const zeilentext = zeilentextFuer(ohneCr(lies(e.a.datei)), e.a, e.soll)
    ergebnis += text.slice(ende, e.von) + setzeOrt(text.slice(e.von, e.bis), e.soll, zeilentext)
    ende = e.bis
    geaendert++
  }
  return { text: ziehNamenNach(text, ergebnis + text.slice(ende)).text, geaendert }
}

/** Getrimmte Ausgabe oder null (Ref fehlt, kein Repo, „ist kein Vorfahre“): eine fehlende Basis nennt der Aufrufer. */
const gitAus = (cwd) => (args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 60_000, windowsHide: true })
  return r.error || r.status !== 0 ? null : r.stdout.trim()
}

/** Basis-Ref des Zweigs: ANKER_BASIS, sonst die jüngere Merge-Basis von HEAD mit origin/zug und origin/main; null ohne beide. */
export function basisRef(env, git) {
  if (env.ANKER_BASIS) return env.ANKER_BASIS
  const [zug, main] = ['origin/zug', 'origin/main'].map((ref) => git(['merge-base', 'HEAD', ref]))
  if (zug && main) return git(['merge-base', '--is-ancestor', zug, main]) === null ? zug : main
  return zug || main || null
}

/** Das Ereignis der Kette trägt den PR-Text mit der Zeile „Anker: absichtlich – Grund“. */
function absichtImPr(env) {
  if (!env.GITHUB_EVENT_PATH) return false
  try {
    return ankerAbsicht(JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).pull_request?.body ?? '')
  } catch (e) {
    console.warn(`mutationsanker: PR-Text nicht lesbar (${e.message}), „Anker: absichtlich“ gilt nicht`)
    return false
  }
}

/**
 * Vergleich eines Repo-Ordners mit seiner Basis: null ohne lesbare Basis, sonst { ref, von(liste, nurDatei) } mit den Abweichungen der Liste.
 * Im PR-Ereignis ist die Basis der erste Elternteil des Merge-Commits (`basisLeser`). `lies(pfad)` liefert den heutigen Text oder null.
 */
export function basisVergleich(lies, env = process.env, cwd = process.cwd()) {
  const imPr = env.GITHUB_EVENT_NAME === 'pull_request'
  const ref = imPr ? 'des Merge-Commits' : basisRef(env, gitAus(cwd))
  const liesBasis = ref === null ? null : basisLeser(cwd, env, ref, lies)
  if (!liesBasis) return null
  if (imPr && absichtImPr(env)) return { ref, von: () => [] }
  const speicher = new Map()
  const hunks = (datei, alt, neu) => speicher.get(datei) ?? speicher.set(datei, hunksZwischen(alt, neu)).get(datei)
  return { ref: ref.slice(0, 40), von: (liste, nurDatei = null) => listeAbweichungen(lies(liste) ?? '[]', { lies, liesBasis, hunks, textBasis: liesBasis(liste) }, nurDatei, cwd) }
}

/** Meldezeile einer Abweichung. */
export const abweichungText = (liste, e) =>
  `${liste}: „${e.name}“: ${e.a.datei}: trifft ${e.ist === null ? `keine Zeile (zeile ${e.a.zeile})` : `Zeile ${e.ist}`}, laut Basis gemeint ist Zeile ${e.soll ?? e.kandidaten.join(' oder ')}`
