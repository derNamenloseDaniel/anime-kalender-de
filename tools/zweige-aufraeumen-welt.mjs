/**
 * Anschluss von `zweige-aufraeumen.mjs` an git und gh (Tests setzen `ausfuehren` ein oder nutzen ein Wegwerf-Repo):
 *  - Zweigliste `git ls-remote --heads`, Commit-Zeiten `git fetch --filter=tree:0` in den privaten Namensraum refs/aufraeumen/ (nach dem Lesen entfernt);
 *  - PRs `gh pr list` (GraphQL, eigener Eimer): offene vollständig (bei Erreichen der Grenze Abbruch), alle anderen im Fenster der jüngsten `PR_FENSTER`;
 *    ein PR außerhalb des Fensters fehlt dann, der Zweig fällt höchstens auf Regel c (30 Tage), nie früher;
 *  - Löschen `git push --force-with-lease=<ref>:<sha> origin :<ref>`: Lease statt REST, bewegt sich der Zweig, bleibt er.
 * Jeder Wert geht als Argument-Feld, nie in einen Shell-Text; Zweignamen sind vorher auf NAME_FORM geprüft (kein führendes `-`).
 */
import { execFileSync } from 'node:child_process'
import { mitLimit } from './kind-mit-limit.mjs'

/** Erlaubte Zweignamen (kein führendes `-`, nie `..`, `//`, Ende `/` oder `.lock`); alles andere wird nie gelöscht. */
export const NAME_FORM = /^[A-Za-z0-9._][A-Za-z0-9._/-]*$/
export const namenOk = (n) => NAME_FORM.test(n) && !n.includes('..') && !n.includes('//') && !n.endsWith('/') && !n.endsWith('.lock')

export const PR_FENSTER = 3000
export const OFFEN_GRENZE = 1000
const LIMIT_GIT_MS = 120_000
const LIMIT_HOLEN_MS = 600_000
const LIMIT_GH_MS = 300_000
const PRIVAT = 'refs/aufraeumen'

/** `git ls-remote --heads` → Map Name → sha. */
export function liesLsRemote(text) {
  const karte = new Map()
  for (const z of text.split('\n')) {
    const m = /^([0-9a-f]{40})\trefs\/heads\/(.+)$/.exec(z)
    if (m) karte.set(m[2], m[1])
  }
  return karte
}

/** `git for-each-ref --format=%(objectname)<Tab>%(committerdate:unix)<Tab>%(refname)` über refs/aufraeumen/ → Map Name → { sha, zeit(ms) }. */
export function liesCommitZeiten(text) {
  const karte = new Map()
  for (const z of text.split('\n')) {
    const [sha, sek, ref] = z.split('\t')
    if (ref?.startsWith(`${PRIVAT}/`) && /^[0-9a-f]{40}$/.test(sha) && /^\d+$/.test(sek)) karte.set(ref.slice(PRIVAT.length + 1), { sha, zeit: Number(sek) * 1000 })
  }
  return karte
}

/** PR-Zeile von `gh pr list --json …` in die Form des Urteils. */
export function prZeile(p) {
  return {
    nummer: p.number,
    zweig: p.headRefName,
    kopf: p.headRefOid,
    basis: p.baseRefName,
    status: p.state,
    geschlossenAm: p.closedAt ? Date.parse(p.closedAt) : null,
    fremd: p.isCrossRepository === true,
  }
}

/** Ausgang eines `git push` mit Lease: ok / bewegt (stale info, nicht gleich der geplanten sha) / weg (Zweig gab es nicht mehr) / fehler. */
export function pushAusgang(fehlerText) {
  if (/stale info|\[rejected\]|failed to push some refs.*(stale|lease)/i.test(fehlerText)) return /does not exist|no such ref|unable to delete/i.test(fehlerText) ? 'weg' : 'bewegt'
  if (/remote ref does not exist|unable to delete .*: remote ref does not exist/i.test(fehlerText)) return 'weg'
  return 'fehler'
}

export function echteWelt({ ausfuehren = execFileSync, repo = process.env.GITHUB_REPOSITORY, remote = 'origin', zeile = (t) => console.log(t), prFenster = PR_FENSTER } = {}) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('GITHUB_REPOSITORY ungültig')
  const lauf = (befehl, args, limitMs, optionen = {}) => mitLimit(befehl, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'], ...optionen }, { limitMs, ausfuehren })
  const git = (args, limitMs = LIMIT_GIT_MS, optionen) => lauf('git', args, limitMs, optionen)
  const gh = (args) => JSON.parse(mitLimit('gh', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }, { limitMs: LIMIT_GH_MS, ausfuehren }))
  return {
    repo,
    zeile,
    zweige() {
      const koepfe = liesLsRemote(git(['ls-remote', '--heads', remote]))
      try {
        git(['fetch', '--no-tags', '--quiet', '--filter=tree:0', remote, `+refs/heads/*:${PRIVAT}/*`], LIMIT_HOLEN_MS)
        const zeiten = liesCommitZeiten(git(['for-each-ref', '--format=%(objectname)%09%(committerdate:unix)%09%(refname)', `${PRIVAT}/`]))
        // Spitze nach dem Abruf ≠ Spitze der Liste: der Zweig hat sich bewegt, Commit-Zeit unbekannt (Regeln b und c warten auf den nächsten Lauf)
        return [...koepfe].map(([name, sha]) => ({ name, sha, zeit: zeiten.get(name)?.sha === sha ? zeiten.get(name).zeit : null }))
      } finally {
        const refs = git(['for-each-ref', '--format=delete %(refname)', `${PRIVAT}/`]).trim()
        if (refs) git(['update-ref', '--stdin'], LIMIT_GIT_MS, { input: `${refs}\n` })
      }
    },
    prs() {
      const felder = 'number,headRefName,headRefOid,baseRefName,isCrossRepository,state,closedAt'
      const offen = gh(['pr', 'list', '--repo', repo, '--state', 'open', '--limit', String(OFFEN_GRENZE), '--json', felder])
      if (offen.length >= OFFEN_GRENZE) throw new Error(`${offen.length} offene PRs gelesen, Grenze ${OFFEN_GRENZE}: Liste vielleicht unvollständig, nichts geplant`)
      const alle = gh(['pr', 'list', '--repo', repo, '--state', 'all', '--limit', String(prFenster), '--json', felder])
      const offenNr = new Set(offen.map((p) => p.number))
      return [...offen, ...alle.filter((p) => p.state !== 'OPEN' && !offenNr.has(p.number))].map(prZeile)
    },
    loesche(zweig, sha) {
      if (!namenOk(zweig) || !/^[0-9a-f]{40}$/.test(sha)) return { status: 'fehler', text: 'Name oder sha unzulässig' }
      const ref = `refs/heads/${zweig}`
      try {
        git(['push', '--porcelain', `--force-with-lease=${ref}:${sha}`, remote, `:${ref}`])
        return { status: 'ok' }
      } catch (e) {
        const text = `${e.message}\n${e.stderr ?? ''}\n${e.stdout ?? ''}`
        return { status: pushAusgang(text), text: text.split('\n').find((z) => z.trim() !== '')?.slice(0, 160) }
      }
    },
  }
}
