// Pflichtanhang je Rolle in Zeichen (Wissensbaum-Entwurf 02.12.2026, Abschnitte 7 und 8): Agenten-Datei, alle
// `.claude/rules/*.md`, Projekt-CLAUDE.md und MEMORY.md des Projekts unter ~/.claude. Lokal nötig, weil MEMORY.md nur auf
// diesem Rechner liegt; von MEMORY.md wird nur die Länge gelesen, nie ausgegeben. Zeichen = UTF-16-Einheiten wie `String.length`.
// Aufruf: node tools/kontextlast.mjs [--json] [--wurzel <ordner>] [--memory <datei>]
// Exit 0 = gemessen (fehlt MEMORY.md, steht sie mit 0 und einer Zeile auf stderr), 2 = Rolle ohne Datei.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const ROLLEN = ['hauptsitzung', 'bauer', 'pruefer', 'analyst']

const laenge = (datei) => (existsSync(datei) ? readFileSync(datei, 'utf8').length : null)

/** MEMORY.md des Hauptprojekts (der Ordnername folgt dem Hauptordner, nicht dem Worktree). */
export function memoryPfad(home = homedir()) {
  return join(home, '.claude', 'projects', 'C--code-ai-anime-kalender-de', 'memory', 'MEMORY.md')
}

/** Zeichen je Bestandteil des Pflichtanhangs einer Rolle; `agent` entfällt bei der Hauptsitzung. */
export function messeRolle(rolle, wurzel, memoryDatei) {
  const regeln = join(wurzel, '.claude', 'rules')
  const regelDateien = existsSync(regeln) ? readdirSync(regeln).filter((n) => n.endsWith('.md')).sort() : []
  const teile = {
    agent: rolle === 'hauptsitzung' ? 0 : laenge(join(wurzel, '.claude', 'agents', `${rolle}.md`)),
    regeln: regelDateien.reduce((s, n) => s + laenge(join(regeln, n)), 0),
    claude: laenge(join(wurzel, 'CLAUDE.md')) ?? 0,
    memory: laenge(memoryDatei) ?? 0,
  }
  return { rolle, ...teile, summe: (teile.agent ?? 0) + teile.regeln + teile.claude + teile.memory }
}

export function tabelle(zeilen) {
  const kopf = ['Rolle', 'Agent', 'Regeln', 'CLAUDE.md', 'MEMORY.md', 'Summe']
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const rest = zeilen.map((z) => [z.rolle, z.agent, z.regeln, z.claude, z.memory, z.summe].map((x, i) => (i ? fmt(x) : x)))
  const breit = kopf.map((k, i) => Math.max(k.length, ...rest.map((r) => r[i].length)))
  const form = (r) => r.map((x, i) => (i ? x.padStart(breit[i]) : x.padEnd(breit[i]))).join('  ')
  return [form(kopf), ...rest.map(form)].join('\n')
}

function option(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

export function main(argv, standardWurzel = join(import.meta.dirname, '..')) {
  const wurzel = option(argv, '--wurzel') ?? standardWurzel
  const memoryDatei = option(argv, '--memory') ?? memoryPfad()
  const zeilen = ROLLEN.map((r) => messeRolle(r, wurzel, memoryDatei))
  const ohne = zeilen.filter((z) => z.agent === null)
  if (ohne.length) {
    console.error(`Agenten-Datei fehlt: ${ohne.map((z) => z.rolle).join(', ')}`)
    return 2
  }
  if (laenge(memoryDatei) === null) console.error('MEMORY.md nicht gefunden: zählt 0')
  console.log(argv.includes('--json') ? JSON.stringify(zeilen) : tabelle(zeilen))
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2))
