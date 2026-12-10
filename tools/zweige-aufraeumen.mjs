/**
 * Wöchentlicher Zweige-Räumer (E158, Daniel 10.12.2026: „permanent lösen“; Workflow `zweige-aufraeumen.yml`).
 * GitHub löscht beim Merge schon selbst; übrig bleiben geschlossene PRs, die `prtext/*`-Übergaben und Zweige ohne PR (216 am 10.12.2026).
 *
 * Gelöscht wird, was eine dieser Regeln trifft (Reihenfolge a, b, c; der erste Treffer nennt die Regel):
 *   a) ein PR mit genau diesem Zweignamen UND genau diesem Kopf (Spitze == headRefOid) ist geschlossen oder gemergt, seit mindestens 7 Tagen;
 *   b) `prtext/*`, letzter Commit vor mehr als 2 Tagen (die Abgabe löscht ihren Zweig selbst, tools/cloud-abgabe.mjs; das hier fängt Reste);
 *   c) kein PR mit diesem Namen und Kopf, letzter Commit vor mindestens 30 Tagen (trägt ein Zweig einen alten PR-Namen, aber einen anderen Kopf,
 *      zählt er als „ohne PR“).
 * Nie: `main`, `zug`, ein Zweig mit offenem PR (Name als Kopf- oder Basiszweig, oder Spitze gleich dem Kopf eines offenen PR), `claude/auftrag-*`
 * (Reservierungen, räumt tools/auftrag-zweige-raeumen.mjs) und `archiv/*` (bewusst aufbewahrt: kein Alter macht ihn räumbar), dazu jeder Name
 * außerhalb von [A-Za-z0-9._/-].
 *
 * Ablauf in zwei Schritten, damit die Liste vor dem ersten Löschen gesichert ist (Artefakt, 90 Tage):
 *   node tools/zweige-aufraeumen.mjs --plan <ordner>                 schreibt <ordner>/loeschliste.json und zusammenfassung.md (+ Job-Summary)
 *   node tools/zweige-aufraeumen.mjs --loeschen <ordner> [--trocken]  löscht die Liste; --trocken nur melden
 * Kontingent: höchstens 400 Löschungen je Lauf (jede als ein Abruf gezählt, obwohl sie per `git push` mit Lease laufen und nicht über REST); der Rest
 * bleibt für den nächsten Lauf liegen und wird in der Summary gemeldet. Zweigliste per `git ls-remote`, Commit-Zeiten per `git fetch --filter=tree:0`,
 * PRs per `gh pr list` (GraphQL, eigener Eimer): kein REST-Abruf vor dem Löschen. Jede Löschung prüft per Lease, dass der Zweig noch auf der
 * geplanten Spitze steht: ein neuer Push dazwischen rettet ihn.
 * Wiederherstellen: `gh api -X POST repos/<repo>/git/refs -f ref=refs/heads/<zweig> -f sha=<kopf>` (Zeile je Zweig in der Summary).
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { echteWelt, namenOk } from './zweige-aufraeumen-welt.mjs'

export { namenOk }

export const TAG_MS = 86_400_000
export const GESCHLOSSEN_TAGE = 7
export const PRTEXT_TAGE = 2
export const OHNE_PR_TAGE = 30
export const MAX_LOESCHUNGEN = 400
export const NIE = new Set(['main', 'zug'])
/** Zweige, die dieser Räumer nie anfasst, mit Grund. */
export const AUSGENOMMEN = [
  { muster: /^claude\/auftrag-/, grund: 'reservierung' },
  { muster: /^archiv\//, grund: 'archiv' },
]
const SHA_FORM = /^[0-9a-f]{40}$/

const loeschen = (regel, pr) => ({ loeschen: true, regel, pr })
const behalten = (grund) => ({ loeschen: false, grund })

/**
 * Urteil über einen Zweig. `zweig` = { name, sha, zeit } (zeit = Commit-Zeit der Spitze in ms, null = unbekannt);
 * `prs` = [{ nummer, zweig, kopf, basis, status: 'OPEN'|'CLOSED'|'MERGED', geschlossenAm (ms|null), fremd }] (fremd = PR aus einem Fork).
 */
export function urteil(zweig, prs, jetzt) {
  const { name, sha, zeit } = zweig
  if (!namenOk(name)) return behalten('unzulaessiger-name')
  if (NIE.has(name)) return behalten('geschuetzt')
  const ausnahme = AUSGENOMMEN.find((a) => a.muster.test(name))
  if (ausnahme) return behalten(ausnahme.grund)
  const offen = prs.filter((p) => p.status === 'OPEN')
  if (offen.some((p) => p.zweig === name || p.basis === name)) return behalten('offener-pr')
  if (offen.some((p) => p.kopf === sha)) return behalten('kopf-offener-pr')
  // offene PRs gleichen Namens sind oben schon ausgeschieden: hier sind es nur noch geschlossene oder gemergte
  const gleicherKopf = prs.filter((p) => !p.fremd && p.zweig === name && p.kopf === sha)
  const zu = gleicherKopf.filter((p) => p.geschlossenAm !== null && jetzt - p.geschlossenAm >= GESCHLOSSEN_TAGE * TAG_MS)
  if (zu.length > 0) return loeschen('a', Math.max(...zu.map((p) => p.nummer)))
  const alter = zeit === null ? null : jetzt - zeit
  if (name.startsWith('prtext/') && alter !== null && alter > PRTEXT_TAGE * TAG_MS) return loeschen('b', gleicherKopf.length ? Math.max(...gleicherKopf.map((p) => p.nummer)) : null)
  if (gleicherKopf.length === 0 && alter !== null && alter >= OHNE_PR_TAGE * TAG_MS) return loeschen('c', null)
  return behalten(alter === null ? 'ohne-commit-zeit' : 'zu-jung')
}

/**
 * Plan über alle Zweige: `loeschen` (höchstens `max`, älteste Spitze zuerst, dann nach Name), `verschoben` (Kandidaten über der Grenze),
 * `behalten` (Anzahl je Grund).
 */
export function plane({ zweige, prs, jetzt, max = MAX_LOESCHUNGEN }) {
  const kandidaten = []
  const behalten_ = {}
  for (const z of zweige) {
    const u = urteil(z, prs, jetzt)
    if (u.loeschen) kandidaten.push({ zweig: z.name, kopf: z.sha, regel: u.regel, pr: u.pr, zeit: z.zeit })
    else behalten_[u.grund] = (behalten_[u.grund] ?? 0) + 1
  }
  kandidaten.sort((a, b) => (a.zeit ?? 0) - (b.zeit ?? 0) || (a.zweig < b.zweig ? -1 : 1))
  const eintraege = kandidaten.slice(0, max).map(({ zweig, kopf, regel, pr }) => ({ zweig, kopf, regel, pr }))
  const verschoben = kandidaten.slice(max).map(({ zweig, kopf, regel, pr }) => ({ zweig, kopf, regel, pr }))
  return { loeschen: eintraege, verschoben, behalten: behalten_ }
}

const zaehle = (eintraege) => eintraege.reduce((z, e) => ({ ...z, [e.regel]: (z[e.regel] ?? 0) + 1 }), {})

/** Wiederherstellungsbefehl für einen Zweig (Kopf-sha bleibt auf GitHub abrufbar: PR-Köpfe dauerhaft über refs/pull/<n>/head, sonst bis zur Aufräumung). */
export const wiederherstellen = (repo, e) => `gh api -X POST repos/${repo}/git/refs -f ref=refs/heads/${e.zweig} -f sha=${e.kopf}`

/** Markdown der Job-Summary: Zahlen, Tabelle (zweig, kopf-sha, regel, pr), Wiederherstellung. */
export function zusammenfassung({ plan, repo, trocken, prAnzahl }) {
  const z = zaehle(plan.loeschen)
  const zeilen = [
    `## Zweige aufräumen${trocken ? ' (Trockenlauf, es wird nichts gelöscht)' : ''}`,
    '',
    `- ${trocken ? 'Würde löschen' : 'Löscht'}: **${plan.loeschen.length}** (Regel a ${z.a ?? 0}, b ${z.b ?? 0}, c ${z.c ?? 0})`,
    `- Auf den nächsten Lauf verschoben (Grenze ${MAX_LOESCHUNGEN} je Lauf): **${plan.verschoben.length}**`,
    `- Behalten: ${Object.entries(plan.behalten).map(([g, n]) => `${g} ${n}`).join(', ') || '–'}`,
    `- PRs gelesen: ${prAnzahl}`,
    '',
  ]
  if (plan.verschoben.length > 0) zeilen.push(`⚠ ${plan.verschoben.length} Kandidaten über der Grenze bleiben für den nächsten Lauf: ${plan.verschoben.map((e) => e.zweig).join(', ')}`, '')
  zeilen.push('| Zweig | Kopf-sha | Regel | PR |', '| --- | --- | --- | --- |')
  for (const e of plan.loeschen) zeilen.push(`| \`${e.zweig}\` | \`${e.kopf}\` | ${e.regel} | ${e.pr === null ? '–' : `#${e.pr}`} |`)
  zeilen.push('', '### Wiederherstellen', '', 'Je Zweig (Zweig und Kopf-sha aus der Tabelle oder aus `loeschliste.json` im Artefakt, 90 Tage):', '', '```', wiederherstellen(repo, { zweig: '<zweig>', kopf: '<kopf-sha>' }), '```', '')
  return zeilen.join('\n')
}

/** Liste lesen und prüfen (fail closed: ein einziger unzulässiger Eintrag, eine Liste über der Grenze oder fremder Aufbau → Fehler, nichts gelöscht). */
export function listePruefen(daten) {
  const liste = daten?.eintraege
  if (!Array.isArray(liste)) throw new Error('loeschliste.json: Feld eintraege fehlt')
  if (liste.length > MAX_LOESCHUNGEN) throw new Error(`loeschliste.json: ${liste.length} Einträge, Grenze ${MAX_LOESCHUNGEN}`)
  for (const e of liste) {
    if (typeof e?.zweig !== 'string' || !namenOk(e.zweig) || NIE.has(e.zweig) || AUSGENOMMEN.some((a) => a.muster.test(e.zweig))) throw new Error(`loeschliste.json: Zweig „${e?.zweig}“ unzulässig`)
    if (!SHA_FORM.test(e.kopf ?? '')) throw new Error(`loeschliste.json: Kopf von „${e.zweig}“ ist keine sha`)
    if (!['a', 'b', 'c'].includes(e.regel)) throw new Error(`loeschliste.json: Regel von „${e.zweig}“ unbekannt`)
  }
  return liste
}

/** Plan schreiben (`loeschliste.json`, `zusammenfassung.md`, Job-Summary); Rückgabe: der Plan. */
export function planSchreiben({ welt, ordner, jetzt = Date.now(), env = process.env }) {
  const zweige = welt.zweige()
  if (!zweige.some((z) => z.name === 'main')) throw new Error('Zweigliste ohne main: unvollständig, nichts geplant')
  const prs = welt.prs()
  const plan = plane({ zweige, prs, jetzt })
  const repo = welt.repo
  const md = zusammenfassung({ plan, repo, trocken: false, prAnzahl: prs.length })
  mkdirSync(ordner, { recursive: true })
  writeFileSync(join(ordner, 'loeschliste.json'), `${JSON.stringify({ erstellt: new Date(jetzt).toISOString(), repo, eintraege: plan.loeschen, verschoben: plan.verschoben, behalten: plan.behalten }, null, 2)}\n`)
  writeFileSync(join(ordner, 'zusammenfassung.md'), md)
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${md}\n`)
  welt.zeile(`Plan: ${plan.loeschen.length} zu löschen (${JSON.stringify(zaehle(plan.loeschen))}), ${plan.verschoben.length} verschoben, behalten ${JSON.stringify(plan.behalten)}`)
  return plan
}

/** Liste löschen; Rückgabe { ok, bewegt, weg, fehler } (Zahlen). Fehler eines Zweigs bricht die anderen nicht ab. */
export function loeschenLauf({ welt, ordner, trocken, env = process.env }) {
  const liste = listePruefen(JSON.parse(readFileSync(join(ordner, 'loeschliste.json'), 'utf8')))
  const bilanz = { ok: 0, bewegt: 0, weg: 0, fehler: 0 }
  const zeilen = []
  for (const e of liste) {
    if (trocken) {
      zeilen.push(`würde löschen: ${e.zweig} (${e.regel})`)
      bilanz.ok++
      continue
    }
    const r = welt.loesche(e.zweig, e.kopf)
    bilanz[r.status]++
    zeilen.push(`${r.status === 'ok' ? 'gelöscht' : r.status}: ${e.zweig} (${e.regel})${r.text ? ` — ${r.text}` : ''}`)
  }
  for (const z of zeilen) welt.zeile(z)
  const kopf = `${trocken ? 'Trockenlauf: ' : ''}gelöscht ${bilanz.ok}, bewegt (bleibt) ${bilanz.bewegt}, schon weg ${bilanz.weg}, Fehler ${bilanz.fehler}`
  welt.zeile(kopf)
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `### Ergebnis\n\n${kopf}\n\n${bilanz.fehler ? zeilen.filter((z) => z.startsWith('fehler')).join('\n') : ''}\n`)
  return bilanz
}

/** Einstieg; Rückgabe ist der Exit-Code (0 ok, 1 Fehler beim Löschen oder beim Planen, 2 falscher Aufruf). */
export function lauf(args, welt, optionen = {}) {
  const art = args[0]
  const ordner = args[1]
  if ((art !== '--plan' && art !== '--loeschen') || !ordner) {
    welt.zeile('Aufruf: node tools/zweige-aufraeumen.mjs --plan <ordner> | --loeschen <ordner> [--trocken]')
    return 2
  }
  try {
    if (art === '--plan') {
      planSchreiben({ welt, ordner, ...optionen })
      return 0
    }
    return loeschenLauf({ welt, ordner, trocken: args.includes('--trocken'), ...optionen }).fehler > 0 ? 1 : 0
  } catch (e) {
    welt.zeile(`FEHLER: ${e.message}`)
    return 1
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    process.exitCode = lauf(process.argv.slice(2), echteWelt())
  } catch (e) {
    console.log(`FEHLER: ${e.message}`)
    process.exitCode = 1
  }
}
