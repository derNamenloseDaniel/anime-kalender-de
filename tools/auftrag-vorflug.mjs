/**
 * Auftrags-Vorflug: prüft den Text eines Agenten- oder Routinenauftrags auf falsche Vorbedingungen, bevor der Agent startet.
 * Aufruf: `node tools/auftrag-vorflug.mjs <datei>` (ohne Datei: stdin), `--json` für Maschinen. Exit 1 bei Befund, sonst 0.
 * Prüfungen (je Befund eine Zeile):
 *  1. Jeder genannte Repo-Pfad ist auf origin/zug versioniert; sonst „nicht versioniert“ (fehlt, nur lokal oder ignoriert).
 *     Pfade, vor denen der Auftrag „neu“, „anlegen“ oder „baue“ sagt, zählen als „neu“ und werden nicht gemeldet.
 *  2. Jede genannte PR-Nummer („PR 1234“, „#1234“): gemergt oder geschlossen wird gemeldet, ein unbekannter PR auch.
 *  3. Mögliche Doppelarbeit: die drei längsten Wörter der ersten Zeile, offene PRs und PRs, die in den letzten 3 Tagen gemergt wurden.
 *  4. Jedes genannte `npm run <skript>` steht in der package.json auf origin/zug.
 * Exit 2: ein Abruf (git, gh) ist selbst fehlgeschlagen, der Vorflug ist dann nicht gelaufen.
 * Alle Aufrufe von git und gh stehen hinter dem Parameter `abruf` (`echterAbruf`); der Test setzt eine Attrappe ein.
 * Anlass: Prüftisch Delegation 05.12.2026, 8 von 38 Lehren in 5 Tagen entstanden aus Aufträgen mit falschen Vorbedingungen.
 */
import { mitLimit } from './kind-mit-limit.mjs'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { todayIso } from '../shared/time.ts'

export const BASIS = 'origin/zug'
const TAGE_GEMERGT = 3
const WOERTER = 3
const WURZELN = 'tools|pipeline|data|\\.claude|\\.github|docs|web|shared|worker|extension|public|mockups|daniel-zum-abarbeiten|scripts'
// Datei mit Endung unter einer bekannten Wurzel; „...“ und Platzhalter wie `*` sind keine Pfadzeichen.
const PFAD = new RegExp(`(?<![\\w/.-])((?:${WURZELN})/[\\w.-]+(?:/[\\w.-]+)*\\.[A-Za-z][A-Za-z0-9]*)(?![\\w/-])`, 'g')
// Direkt vor dem Pfad (Füllwörter, Backticks und Satzzeichen übersprungen) steht „neu“/„anlegen“/„baue“.
const FUELL_ENDE = /(?:[\s`'"(:–-]+|\b(?:datei|skript|test|werkzeug|modul|ordner|ein|eine|einen|die|das|den)\b)+$/i
const NEU_HINWEIS = /\b(neu\w*|anlege\w*|anlegen|angelegt|baue|bauen)$/i
// Zwischen zwei Pfaden einer Aufzählung („Baue a mit Test b“) erbt der zweite den Hinweis des ersten.
const AUFZAEHLUNG = /^(?:[\s`'",;]|\b(?:und|mit|sowie|plus|test|datei|skript)\b)*$/i

/** Alle Repo-Pfade des Textes (eindeutig, in Textreihenfolge) mit der Angabe, ob der Auftrag sie neu anlegen lässt. */
export function pfadeAusText(text) {
  const gefunden = new Map()
  let vorher = { ende: 0, neu: false }
  for (const m of text.matchAll(PFAD)) {
    const pfad = m[1]
    if (pfad.includes('..')) continue
    const davor = text.slice(Math.max(0, m.index - 60), m.index).replace(FUELL_ENDE, '')
    const neu = NEU_HINWEIS.test(davor) || (vorher.neu && AUFZAEHLUNG.test(text.slice(vorher.ende, m.index)))
    vorher = { ende: m.index + m[0].length, neu }
    if (!gefunden.has(pfad) || neu) gefunden.set(pfad, neu)
  }
  return [...gefunden].map(([pfad, neu]) => ({ pfad, neu }))
}

/** PR-Nummern („PR 1234“, „PRs #12“, „#1234“) eindeutig und aufsteigend. */
export function prNummern(text) {
  const zahlen = new Set()
  for (const m of text.matchAll(/\bPRs?\s*#?(\d{2,})\b/g)) zahlen.add(Number(m[1]))
  for (const m of text.matchAll(/(?<![\w&#])#(\d{2,})\b/g)) zahlen.add(Number(m[1]))
  return [...zahlen].sort((a, b) => a - b)
}

/** Die längsten Wörter der ersten nichtleeren Zeile (Titel), absteigend nach Länge, gleich lang nach Textreihenfolge. */
export function titelWoerter(text, anzahl = WOERTER) {
  const zeile = text.split('\n').find((z) => z.trim() !== '') ?? ''
  const woerter = [...new Set(zeile.match(/[\p{L}\p{N}]{4,}/gu) ?? [])]
  return woerter
    .map((w, i) => ({ w, i }))
    .sort((a, b) => b.w.length - a.w.length || a.i - b.i)
    .slice(0, anzahl)
    .map((e) => e.w)
}

/** Alle `npm run <skript>`-Namen des Textes. */
export function npmSkripte(text) {
  return [...new Set([...text.matchAll(/\bnpm run ([A-Za-z0-9]+(?:[:._-][A-Za-z0-9]+)*)/g)].map((m) => m[1]))]
}

function tagVor(heute, tage) {
  const d = new Date(`${heute}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - tage)
  return d.toISOString().slice(0, 10)
}

function pruefePfade(text, abruf) {
  const befunde = []
  const neu = []
  for (const { pfad, neu: istNeu } of pfadeAusText(text)) {
    if (istNeu) neu.push(pfad)
    else if (!abruf.versioniert(pfad)) befunde.push({ art: 'pfad', ref: pfad, text: `${pfad} nicht versioniert (fehlt auf ${BASIS}, nur lokal oder ignoriert)` })
  }
  return { befunde, neu }
}

function pruefePrs(text, abruf) {
  const befunde = []
  for (const nr of prNummern(text)) {
    const pr = abruf.prZustand(nr)
    if (!pr) befunde.push({ art: 'pr', ref: nr, text: `PR ${nr} nicht gefunden` })
    else if (pr.state === 'MERGED') befunde.push({ art: 'pr', ref: nr, text: `PR ${nr} schon gemergt am ${String(pr.mergedAt).slice(0, 10)}: ${pr.title}` })
    else if (pr.state === 'CLOSED') befunde.push({ art: 'pr', ref: nr, text: `PR ${nr} geschlossen: ${pr.title}` })
  }
  return befunde
}

function pruefeDoppelarbeit(text, abruf, heute) {
  const woerter = titelWoerter(text)
  if (woerter.length === 0) return []
  const noetig = Math.min(2, woerter.length)
  const seit = tagVor(heute, TAGE_GEMERGT)
  const treffer = new Map()
  for (const w of woerter) {
    for (const [zustand, suche] of [['offen', w], ['gemergt', `${w} merged:>=${seit}`]]) {
      for (const pr of abruf.prSuche(zustand, suche)) treffer.set(`${zustand}#${pr.number}`, { zustand, ...pr })
    }
  }
  const befunde = []
  for (const pr of treffer.values()) {
    const gleich = woerter.filter((w) => pr.title.toLowerCase().includes(w.toLowerCase()))
    if (gleich.length >= noetig) befunde.push({ art: 'doppelt', ref: pr.number, text: `mögliche Doppelarbeit: PR ${pr.number} (${pr.zustand}) „${pr.title}“, gemeinsam: ${gleich.join(', ')}` })
  }
  return befunde
}

function pruefeSkripte(text, abruf) {
  const bekannt = abruf.npmSkripte()
  return npmSkripte(text)
    .filter((s) => !bekannt.has(s))
    .map((s) => ({ art: 'skript', ref: s, text: `npm run ${s} fehlt in package.json auf ${BASIS}` }))
}

/** Prüft den Auftragstext; `abruf` liefert git/gh-Auskünfte, `heute` ist ein ISO-Datum. Ergebnis: { befunde, neu }. */
export function vorflug(text, abruf, heute) {
  const { befunde: pfade, neu } = pruefePfade(text, abruf)
  const befunde = [...pfade, ...pruefePrs(text, abruf), ...pruefeDoppelarbeit(text, abruf, heute), ...pruefeSkripte(text, abruf)]
  return { befunde, neu }
}

/** Die echten Auskünfte: git (cat-file/show) und gh. „Nicht gefunden“ (Pfad, PR) ist eine Antwort; jeder andere Fehler von gh oder git wirft, `main` macht daraus Exit 2. */
export function echterAbruf({ cwd = process.cwd(), basis = BASIS } = {}) {
  const opt = { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  const git = (args) => mitLimit('git', args, opt)
  const gh = (args) => mitLimit('gh', args, opt)
  return {
    versioniert(pfad) {
      try {
        git(['cat-file', '-e', `${basis}:${pfad}`])
        return true
      } catch {
        return false
      }
    },
    prZustand(nr) {
      try {
        return JSON.parse(gh(['pr', 'view', String(nr), '--json', 'state,mergedAt,title']))
      } catch (e) {
        if (/Could not resolve|no pull requests found|not found/i.test(String(e.stderr))) return null
        throw new Error(`gh pr view ${nr} fehlgeschlagen: ${String(e.stderr || e.message).trim()}`)
      }
    },
    prSuche(zustand, suche) {
      const state = zustand === 'offen' ? 'open' : 'merged'
      return JSON.parse(gh(['pr', 'list', '--state', state, '--search', suche, '--limit', '30', '--json', 'number,title']))
    },
    npmSkripte() {
      return new Set(Object.keys(JSON.parse(git(['show', `${basis}:package.json`])).scripts ?? {}))
    },
  }
}

export function formatiere({ befunde, neu }, json) {
  if (json) return JSON.stringify({ befunde: befunde.length, neu, liste: befunde }, null, 2)
  const zeilen = befunde.map((b) => `✖ [${b.art}] ${b.text}`)
  if (neu.length > 0) zeilen.push(`ℹ neu angelegt laut Auftrag (nicht geprüft): ${neu.join(', ')}`)
  zeilen.push(`Vorflug: ${befunde.length} Befunde`)
  return zeilen.join('\n')
}

/** Einstieg ohne Prozess: gibt den Exit-Code zurück (1 bei Befund, 2 wenn ein Abruf selbst fehlschlug). */
export function main(argv, text, abruf, heute, ausgabe = console.log, fehler = console.error) {
  let ergebnis
  try {
    ergebnis = vorflug(text, abruf, heute)
  } catch (e) {
    fehler(`✖ Vorflug nicht möglich, Abruf fehlgeschlagen: ${e.message}`)
    return 2
  }
  ausgabe(formatiere(ergebnis, argv.includes('--json')))
  return ergebnis.befunde.length > 0 ? 1 : 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const datei = process.argv.slice(2).find((a) => !a.startsWith('--'))
  const text = readFileSync(datei ?? 0, 'utf8')
  process.exitCode = main(process.argv.slice(2), text, echterAbruf(), todayIso())
}
