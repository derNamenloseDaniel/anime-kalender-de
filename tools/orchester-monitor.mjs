/**
 * Ereignis-Monitor des Nacht-Orchesters (Vorschlag 2 des Nachtberichts 07.12.2026, Kommentar 7478509675 an Issue 4420). Zwei Lücken der Nacht:
 *  1. Die DIRTY-Sperre von 11 abgenommenen PRs blieb von ca. 02:36 bis 10:00 UTC unbemerkt: Monitor und Stundenprüfung lasen nur Kommentare und PR-Ende,
 *     nicht `mergeable_state`; 6203 und 6213 bekamen als DIRTY gar keine CI. Jetzt: Zeile je PR mit `mergeable_state=dirty` und je PR, dessen Kopf
 *     nach `OHNE_CHECK_MIN` Minuten noch keinen Check-Lauf hat (gemessen ab dem ersten Blick des Monitors auf diesen Kopf).
 *  2. 05:44 UTC meldete der Monitor den gh-Fehlertext „Server Error“ als Bot-Kommentar an 6202. Jetzt: jede gh-Antwort muss gültiges JSON sein und gh mit
 *     Exit 0 enden; sonst steht der Fehler nur auf stderr, stdout bleibt leer, der Stand wird nicht fortgeschrieben (Exit 2).
 *
 *   node tools/orchester-monitor.mjs --stand <datei>       (gh mit dem Repo aus GH_REPO oder dem Git-Remote; nur REST, die Cloud sperrt GraphQL)
 *
 * Ausgabe: je Ereignis eine Zeile auf stdout (`KOMMENTAR …`, `PR-DIRTY …`, `PR-OHNE-CHECK …`), jede nur einmal. Die PR-Zustände fragt er höchstens alle
 * `PR_ABSTAND_MIN` Minuten ab (je offenem PR zwei Abrufe; der Monitor läuft alle 120 s, `docs/wissen/cloud-orchester.md`).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const OHNE_CHECK_MIN = 10
export const PR_ABSTAND_MIN = 10
/** So viele gemeldete Kommentar-Kennungen merkt sich der Stand (Abruf je Lauf: höchstens 100 seit der Marke). */
const KOMMENTARE_GEMERKT = 500
const MINUTE = 60_000

/** gh-Antwort als JSON; ein Abbruch von gh oder eine Antwort, die kein JSON ist („Server Error“, HTML), wirft – ihr Text wird nie zum Ereignis. */
export function ghJson(gh, args) {
  let text
  try {
    text = gh(args)
  } catch (e) {
    throw new Error(`gh ${args.slice(0, 2).join(' ')} gescheitert: ${String(e.stderr || e.message).split('\n')[0]}`)
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`gh ${args.slice(0, 2).join(' ')}: Antwort ist kein JSON (${String(text).trim().slice(0, 60)})`)
  }
}

export const leererStand = () => ({ seit: null, kommentare: [], kopfGesehen: {}, gemeldet: [], prLauf: 0 })

/** Neue Kommentare (REST `issues/comments`, aufsteigend) gegen den Stand: { zeilen, seit, kommentare }. Nur Kommentare mit Kennung, Login und Text zählen. */
export function kommentarZeilen(liste, stand) {
  if (!Array.isArray(liste)) throw new Error('Kommentare: Antwort ist keine Liste')
  const bekannt = new Set(stand.kommentare)
  const zeilen = []
  let seit = stand.seit
  for (const k of liste) {
    if (typeof k?.id !== 'number' || typeof k.user?.login !== 'string' || typeof k.body !== 'string' || bekannt.has(k.id)) continue
    bekannt.add(k.id)
    const nummer = /\/issues\/(\d+)$/.exec(k.issue_url ?? '')?.[1] ?? '?'
    zeilen.push(`KOMMENTAR #${nummer} ${k.user.login} ${k.id}: ${k.body.split(/\r?\n/)[0].slice(0, 160)}`)
    if (seit === null || k.created_at > seit) seit = k.created_at
  }
  return { zeilen, seit, kommentare: [...bekannt].slice(-KOMMENTARE_GEMERKT) }
}

/** Beobachtete PRs: offen, kein Entwurf, kein Daten-Zweig (Sache des Sammlers), Basis zug oder main. */
export const beobachtet = (p) => p.state === 'open' && p.draft !== true && !String(p.head?.ref).startsWith('daten/') && ['zug', 'main'].includes(p.base?.ref)

/**
 * PR-Zustände gegen den Stand: `prs` = [{ number, head: { sha }, mergeable_state, checks }] (checks = Zahl der Check-Läufe am Kopf). Rückgabe
 * { zeilen, kopfGesehen, gemeldet }; jede Meldung je PR und Kopf nur einmal, Köpfe geschlossener PRs fallen aus dem Stand.
 */
export function prZeilen(prs, stand, jetzt) {
  const gemeldet = new Set(stand.gemeldet)
  const kopfGesehen = {}
  const zeilen = []
  const melde = (schluessel, zeile) => {
    if (gemeldet.has(schluessel)) return
    gemeldet.add(schluessel)
    zeilen.push(zeile)
  }
  for (const p of prs) {
    const kopf = p.head.sha
    const id = `${p.number}:${kopf}`
    kopfGesehen[id] = stand.kopfGesehen[id] ?? jetzt
    if (p.mergeable_state === 'dirty') {
      melde(`dirty:${id}`, `PR-DIRTY #${p.number} Kopf ${kopf.slice(0, 9)}: Konflikt mit der Basis; nur Union-Listen zieht der Nacht-Merger nach, sonst Basis einmergen`)
      continue
    }
    const minuten = Math.floor((jetzt - kopfGesehen[id]) / MINUTE)
    if (p.checks === 0 && minuten >= OHNE_CHECK_MIN) melde(`ohne-check:${id}`, `PR-OHNE-CHECK #${p.number} Kopf ${kopf.slice(0, 9)}: seit ${minuten} min kein Check-Lauf`)
  }
  const offen = new Set(Object.keys(kopfGesehen))
  return { zeilen, kopfGesehen, gemeldet: [...gemeldet].filter((s) => offen.has(s.slice(s.indexOf(':') + 1))) }
}

/** Ein Lauf: Kommentare immer, PR-Zustände nur nach `PR_ABSTAND_MIN`. Rückgabe { zeilen, stand }; wirft bei jedem gh-Fehler (dann gilt der alte Stand). */
export function lauf(gh, stand, jetzt) {
  const seit = stand.seit ?? new Date(jetzt - PR_ABSTAND_MIN * MINUTE).toISOString()
  const k = kommentarZeilen(ghJson(gh, ['api', `repos/{owner}/{repo}/issues/comments?since=${seit}&sort=created&direction=asc&per_page=100`]), stand)
  const neu = { ...stand, seit: k.seit, kommentare: k.kommentare }
  if (jetzt - stand.prLauf < PR_ABSTAND_MIN * MINUTE) return { zeilen: k.zeilen, stand: neu }
  const offene = ghJson(gh, ['api', 'repos/{owner}/{repo}/pulls?state=open&per_page=100']).filter(beobachtet)
  const prs = offene.map((p) => ({
    number: p.number,
    head: p.head,
    mergeable_state: ghJson(gh, ['api', `repos/{owner}/{repo}/pulls/${p.number}`]).mergeable_state,
    checks: ghJson(gh, ['api', `repos/{owner}/{repo}/commits/${p.head.sha}/check-runs?per_page=1`]).total_count,
  }))
  const z = prZeilen(prs, stand, jetzt)
  return { zeilen: [...k.zeilen, ...z.zeilen], stand: { ...neu, kopfGesehen: z.kopfGesehen, gemeldet: z.gemeldet, prLauf: jetzt } }
}

/** Startlogik: Rückgabe ist der Prozess-Exit (0 = gelaufen, 2 = gh-Fehler oder Aufruffehler; stdout dann leer). */
export function starte(argv, { gh, lies, schreibe, aus, fehlerAus, jetzt }) {
  if (argv.length !== 2 || argv[0] !== '--stand') {
    fehlerAus('Aufruf: node tools/orchester-monitor.mjs --stand <datei>')
    return 2
  }
  const alt = lies(argv[1])
  let r
  try {
    r = lauf(gh, alt === null ? leererStand() : { ...leererStand(), ...JSON.parse(alt) }, jetzt)
  } catch (e) {
    fehlerAus(`orchester-monitor: ${e.message} (keine Ereignisse, Stand unverändert)`)
    return 2
  }
  schreibe(argv[1], JSON.stringify(r.stand))
  for (const z of r.zeilen) aus(z)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(starte(process.argv.slice(2), {
    gh: (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000, maxBuffer: 32 * 1024 * 1024 }),
    lies: (datei) => (existsSync(datei) ? readFileSync(datei, 'utf8') : null),
    schreibe: (datei, text) => writeFileSync(datei, text),
    aus: (t) => console.log(t),
    fehlerAus: (t) => console.error(t),
    jetzt: Date.now(),
  }))
}
