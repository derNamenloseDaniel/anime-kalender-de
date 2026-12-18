/**
 * Teil der Vorprüfung (`pr-vorpruefung.mjs`): die Bestandsprüfung „verrutschte Anker nur sinkend“ (tools/mutationsanker-zeilen.mjs) läuft vor dem PR,
 * sobald der Diff eine Datei berührt, die eine Liste unter tools/mutationen/ als `datei` ankert (oder eine Liste bzw. die Bekannt-Datei selbst).
 * Anlass 16.12.2026, PR 6983: eine eingefügte Zeile in tools/pr-nur-doku.mjs verschob fünf Anker in doku-weiche.json. Lokal war
 * `node tools/mutationsanker-zeilen.mjs` grün (Exit 0), weil die Datei nur eine Bibliothek ohne Hauptteil ist; erst tools/mutationsanker-zeilen.test.mjs
 * (`verrutschtBestand`) rechnet die Zahl je Liste gegen die Basis und war in der Kette rot. Die Vorprüfung ruft deshalb dieselbe Funktion wie der Test.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalisiereListe, parseListeText } from './mutationslaeufer.mjs'
import { VERRUTSCHT_PFAD, verrutschtBestand, verrutschteStellen } from './mutationsanker-zeilen.mjs'

const LISTEN_ORDNER = 'tools/mutationen'
const MAX_ZEILEN = 20

/** Alle `datei`-Pfade, die die Listen (Name → Text) als Anker nennen. Kaputte Listen und Paar-Listen zählen nichts (sie meldet `ankerRot`). */
export function angekerteDateien(listen) {
  const dateien = new Set()
  for (const text of Object.values(listen)) {
    let liste
    try {
      const roh = parseListeText(text)
      if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) continue
      liste = normalisiereListe(roh)
    } catch {
      continue
    }
    for (const m of liste) for (const a of m.aenderungen) dateien.add(a.datei)
  }
  return dateien
}

/** Berührt der Diff eine angekerte Datei, eine Liste unter tools/mutationen/ oder die Bekannt-Datei der Ratsche? */
export const zeilenAnkerNoetig = (dateien, angekert) => dateien.some((d) => angekert.has(d) || d === VERRUTSCHT_PFAD || (d.startsWith(`${LISTEN_ORDNER}/`) && d.endsWith('.json')))

/** Rote Zeilen der Bestandsprüfung samt Fundstellen der verrutschten Anker und Rezept; `rot` sind die Zeilen von `verrutschtBestand` (Liste: …), `lies(pfad)` liefert Text oder null. */
export function zeilenAnkerMeldung(rot, lies, basisRef) {
  const listen = [...new Set(rot.map((z) => z.split(':')[0]))]
  const stellen = listen.flatMap((n) => verrutschteStellen(lies(`${LISTEN_ORDNER}/${n}`) ?? '[]', lies).map((v) => ({ ...v, liste: n })))
  const fund = stellen.slice(0, MAX_ZEILEN).map((v) => `  ${v.liste}: „${v.name}“: ${v.datei}: zeile ${v.soll}, Anker steht auf ${v.ist}`)
  if (stellen.length > MAX_ZEILEN) fund.push(`  … und ${stellen.length - MAX_ZEILEN} weitere`)
  const rezepte = [...new Set(stellen.map((v) => v.datei))].map((d) => `node tools/mutationsanker.mjs --schieben ${d} <ab> <n>`)
  const rezept = rezepte.length ? rezepte : ['node tools/mutationsanker.mjs --schieben <pfad> <ab> <n>']
  return [
    `Verrutschte Mutationsanker über der Basis ${basisRef} (Bestandsprüfung wie tools/mutationsanker-zeilen.test.mjs, Lehre 226): ${rot.join('; ')}`,
    ...fund,
    `Rezept (nach Einfügung/Löschung in der angekerten Datei; <ab> = erste verschobene Zeile in alter Zählung, <n> = Zeilen, auch negativ), je Datei: ${rezept.join(' | ')}. Je Anker eine andere Zeile: node tools/mutationsanker.mjs --ankern. Danach die Zeilenzahl im Mutantennamen mitziehen (tools/mutantenname-zeile.test.mjs, sonst rot in der Kette)`,
  ].join('\n')
}

/**
 * Rote Befunde der Bestandsprüfung (leer, wenn der Diff nichts Angekertes berührt). `wurzel`: Repo-Ordner, `basisRef`: z. B. origin/zug (Vergleichsstand der Grenze);
 * `bestand` ist `verrutschtBestand`, austauschbar für Tests. Ein Fehler beim Lesen ist ein Befund (nie still grün).
 */
export function zeilenAnkerRot(dateien, { wurzel = process.cwd(), basisRef, bestand = verrutschtBestand } = {}) {
  const lies = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
  try {
    const ordner = join(wurzel, LISTEN_ORDNER)
    if (!existsSync(ordner)) return [] // Repo ohne Mutationslisten (Wegwerf-Repo im Test): nichts angekert
    const listen = Object.fromEntries(readdirSync(ordner).filter((n) => n.endsWith('.json')).map((n) => [n, lies(`${LISTEN_ORDNER}/${n}`) ?? '[]']))
    if (!zeilenAnkerNoetig(dateien, angekerteDateien(listen))) return []
    const ergebnis = bestand(wurzel, {}, { argument: basisRef })
    return ergebnis.rot.length ? [zeilenAnkerMeldung(ergebnis.rot, lies, basisRef)] : []
  } catch (e) {
    return [`Bestandsprüfung verrutschter Mutationsanker nicht lesbar (${e.message}); Handlauf: node tools/mutationsanker-zeilen.test.mjs ${basisRef}`]
  }
}
