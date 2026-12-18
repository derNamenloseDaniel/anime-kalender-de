/**
 * Liste der roten Probebauten (18.12.2026): `tools/probebau-rotfaelle.jsonl`, eine Zeile je Sammler-PR, dessen Probebau (`tools/quellen-bauprobe.sh`) rot war.
 *
 * Anlass: Das Label `pruefung-rot` und die Titelmarke fallen bei der Neuprüfung weg (`tools/rote-sammler-erneut.sh`); von neun roten Probebauten blieb nur der PR-Text.
 * Er bleibt aber stehen (der Probebau schreibt ihn mit „Der Probebau …“ in den PR), deshalb liest dieses Werkzeug ihn aus der GitHub-Suche und hält den Fall fest.
 *
 * Zeile: { pr, datum, fund, lauf, pruefungen[], grund, basisGruen, ausgang, urteil, beleg }
 *   ausgang: gemergt | geschlossen | offen (Stand beim Sammeln); urteil: '' bis jemand `echt` oder `fehlalarm` setzt, beleg: Fundstelle zum Urteil.
 *
 * Aufruf (Netz nur bei --sammeln, REST über `gh api`, höchstens --seiten Abrufe, Standard 3 mit je 100 Treffern):
 *   node tools/probebau-rotfaelle.mjs --sammeln [--seit 2026-11-12] [--seiten 3] [--datei <pfad>]
 *   node tools/probebau-rotfaelle.mjs --urteil <PR> <echt|fehlalarm> "<Beleg>" [--datei <pfad>]
 *   node tools/probebau-rotfaelle.mjs --offen [--datei <pfad>]      (Zeilen ohne Urteil zählen)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { istProbebauRot } from './rote-sammler-erneut.mjs'
import { schluesselVon } from './rote-sammler-prs.mjs'

export const STANDARD_DATEI = join(dirname(fileURLToPath(import.meta.url)), 'probebau-rotfaelle.jsonl')
export const URTEILE = ['echt', 'fehlalarm']
const GRUND_MAX = 300
const SEITEN_STANDARD = 3
const ABRUF_FRIST_MS = 60_000

/** Rote Prüfdateien: Zeilen „<Datei>: N Verstöße auf dem PR …“ des Vergleichs gegen die Basis (`tools/pr-bestand-vergleich.mjs`). */
const pruefdateien = (body) => [...body.matchAll(/^(\S+\.(?:ts|mjs)): \d+ Verstöße auf dem PR/gm)].map((m) => m[1])

/** Erste Fehlzeile: ein ✖ der Prüfung, sonst die ::error::-Zeile des Vergleichs, sonst die Kopfzeile „Der Probebau …“ samt Folgezeile. */
function grundVon(body) {
  const zeilen = body.split('\n').map((z) => z.trim())
  const kopf = zeilen.findIndex((z) => /^Der Probebau /.test(z))
  const fehler = zeilen.find((z) => z.startsWith('✖'))
  const meldung = zeilen.find((z) => z.startsWith('::error::'))?.slice('::error::'.length)
  const text = fehler ?? meldung ?? (kopf >= 0 ? zeilen.slice(kopf, kopf + 2).join(' ') : '')
  return text.slice(0, GRUND_MAX)
}

/**
 * Ein Suchtreffer (Issue/PR-Objekt der REST-Suche) zur Liste; null, wenn der Text kein Probebau-Rot trägt.
 * `pull_request.merged_at` gibt es in der Suche, `state` ist open/closed.
 */
export function rotfall(treffer) {
  const body = String(treffer.body ?? '').replace(/\r/g, '')
  if (!istProbebauRot(body)) return null
  const gemergt = Boolean(treffer.pull_request?.merged_at)
  return {
    pr: treffer.number,
    datum: String(treffer.created_at ?? '').slice(0, 10),
    fund: schluesselVon({ body }) ?? '',
    lauf: body.match(/\(Lauf (\d+)\)/)?.[1] ?? '',
    pruefungen: pruefdateien(body),
    grund: grundVon(body),
    basisGruen: /grün auf der Basis|\[Basis HEAD\^1\] VERSTÖSSE: 0/.test(body),
    ausgang: gemergt ? 'gemergt' : treffer.state === 'open' ? 'offen' : 'geschlossen',
    urteil: '',
    beleg: '',
  }
}

export function lese(datei = STANDARD_DATEI) {
  if (!existsSync(datei)) return []
  return readFileSync(datei, 'utf8').split('\n').filter((z) => z.trim()).map((z, i) => {
    try {
      return JSON.parse(z)
    } catch {
      throw new Error(`${datei} Zeile ${i + 1}: kein JSON`)
    }
  })
}

export function schreibe(zeilen, datei = STANDARD_DATEI) {
  const sortiert = [...zeilen].sort((a, b) => a.pr - b.pr)
  writeFileSync(datei, sortiert.map((z) => JSON.stringify(z)).join('\n') + (sortiert.length ? '\n' : ''))
}

/** Neue Fälle zu den vorhandenen: ein PR steht höchstens einmal drin, ein vorhandener Fall (samt Urteil) wird nie überschrieben. */
export function zusammenfuehren(vorhanden, treffer) {
  const bekannt = new Set(vorhanden.map((z) => z.pr))
  const neu = []
  for (const t of treffer) {
    const fall = rotfall(t)
    if (fall && !bekannt.has(fall.pr)) {
      bekannt.add(fall.pr)
      neu.push(fall)
    }
  }
  return { zeilen: [...vorhanden, ...neu], neu }
}

/** Urteil setzen; wirft bei unbekanntem Urteil, fehlendem Beleg oder unbekanntem PR (kein stilles Anlegen). */
export function urteilSetzen(zeilen, pr, urteil, beleg) {
  if (!URTEILE.includes(urteil)) throw new Error(`Urteil muss ${URTEILE.join(' oder ')} sein: ${urteil}`)
  if (!String(beleg ?? '').trim()) throw new Error('Ein Urteil braucht einen Beleg')
  if (!zeilen.some((z) => z.pr === pr)) throw new Error(`PR ${pr} steht nicht in der Liste`)
  return zeilen.map((z) => (z.pr === pr ? { ...z, urteil, beleg } : z))
}

function sucheSeite(seit, seite, repo) {
  const q = `repo:${repo} is:pr "Der Probebau" in:body created:>=${seit}`
  const aus = execFileSync('gh', ['api', '-X', 'GET', 'search/issues', '-f', `q=${q}`, '-f', 'per_page=100', '-f', `page=${seite}`], { encoding: 'utf8', timeout: ABRUF_FRIST_MS, maxBuffer: 32 << 20, windowsHide: true })
  return JSON.parse(aus).items ?? []
}

function arg(name, standard) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : standard
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const datei = arg('--datei', STANDARD_DATEI)
  if (process.argv.includes('--sammeln')) {
    const repo = process.env.GH_REPO ?? process.env.GITHUB_REPOSITORY ?? 'derNamenloseDaniel/anime-kalender-de'
    const seiten = Number(arg('--seiten', SEITEN_STANDARD))
    const treffer = []
    for (let s = 1; s <= seiten; s++) {
      const items = sucheSeite(arg('--seit', '2026-11-12'), s, repo)
      treffer.push(...items)
      if (items.length < 100) break
    }
    const { zeilen, neu } = zusammenfuehren(lese(datei), treffer)
    schreibe(zeilen, datei)
    console.log(`Probebau-Rotfälle: ${neu.length} neu (${neu.map((z) => z.pr).join(', ') || '—'}), ${zeilen.length} insgesamt, ${zeilen.filter((z) => !z.urteil).length} ohne Urteil; ${treffer.length} Suchtreffer gelesen.`)
  } else if (process.argv.includes('--urteil')) {
    const i = process.argv.indexOf('--urteil')
    const [pr, urteil, beleg] = process.argv.slice(i + 1)
    schreibe(urteilSetzen(lese(datei), Number(pr), urteil, beleg), datei)
    console.log(`PR ${pr}: ${urteil}`)
  } else if (process.argv.includes('--offen')) {
    const offen = lese(datei).filter((z) => !z.urteil)
    console.log(`${offen.length} Probebau-Rotfälle ohne Urteil${offen.length ? `: ${offen.map((z) => z.pr).join(', ')}` : ''}`)
  } else {
    console.error('Aufruf: node tools/probebau-rotfaelle.mjs --sammeln | --urteil <PR> <echt|fehlalarm> "<Beleg>" | --offen')
    process.exit(2)
  }
}
