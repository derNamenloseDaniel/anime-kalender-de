/**
 * Union-Nachzug des Nacht-Mergers (Nachtbericht 07.12.2026, Kommentar 7478509675 an Issue 4420): 11 abgenommene PRs hingen von 02:36 bis 10:00 UTC
 * als DIRTY, weil sie nur in Union-Listen (`.gitattributes` merge=union, z. B. `tools/check-logic-liste.txt`) mit `zug` kollidierten; GitHub kennt den
 * Union-Treiber nicht. Hier mergt der Merger die Basis selbst in den PR-Zweig, mit den Attributen der Basis, nie mit denen des PR.
 *
 * Nur Git, keine GitHub-API: `git(args, { env })` liefert { status, stdout, stderr } (im Test echtes git in Wegwerf-Repos). Kein Checkout des PR-Zweigs,
 * kein Code des PR läuft: `merge-tree --write-tree` rechnet den Merge-Baum, `commit-tree` baut den Commit, gepusht wird ohne `--force` (der neue Kopf hat
 * den alten als ersten Elter, ein inzwischen bewegter Zweig lässt den Push scheitern).
 *
 * Attribute: `GIT_ATTR_SOURCE=<Basis-Commit>` liest `.gitattributes` nur aus der Basis (gemessen 07.12.2026, git 2.43: ohne sie machte ein PR mit
 * `* merge=union` in der eigenen `.gitattributes` einen echten Konflikt still „sauber“). Der leere Baum als Quelle schaltet alle Treiber ab: so zeigt sich,
 * welche Dateien ohne Union-Treiber kollidiert hätten.
 */
export const LEERER_BAUM = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
/** So viele Nachzüge hintereinander darf eine Freigabe überspringen (je Nachzug ein Elter zurück). */
export const VORGAENGER_TIEFE = 3
export const NACHZUG_AUTOR = { name: 'github-actions[bot]', email: '41898282+github-actions[bot]@users.noreply.github.com' }
const SHA = /^[0-9a-f]{40}$/

const ersteZeile = (text) => String(text ?? '').split('\n').find((z) => z.trim() !== '') ?? ''

/** git mit Pflicht auf Exit 0; Rückgabe stdout ohne Zeilenende am Schluss. */
function gitOk(git, args, env) {
  const r = git(args, { env })
  if (r.status !== 0) throw new Error(`git ${args[0]} Exit ${r.status}: ${ersteZeile(r.stderr)}`)
  return r.stdout.replace(/\n$/, '')
}

/** Merge-Baum von `a` und `b` mit den Attributen aus `attrQuelle`: { sauber, baum, dateien } (dateien = Konfliktdateien). */
export function mergeBaum(git, a, b, attrQuelle) {
  const r = git(['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', a, b], { env: { GIT_ATTR_SOURCE: attrQuelle } })
  if (r.status !== 0 && r.status !== 1) throw new Error(`git merge-tree Exit ${r.status}: ${ersteZeile(r.stderr)}`)
  const teile = r.stdout.split('\0').filter((t) => t !== '')
  if (!SHA.test(teile[0] ?? '')) throw new Error(`git merge-tree ohne Baum: ${ersteZeile(r.stdout)}`)
  return { sauber: r.status === 0, baum: teile[0], dateien: [...new Set(teile.slice(1))] }
}

/**
 * Lässt sich die Basis `basisSha` in `kopf` mergen? { art: 'konflikt', dateien } (echter Konflikt, auch mit Union-Treiber) oder
 * { art: 'sauber', baum, unionDateien } (unionDateien: Dateien, die nur der Union-Treiber auflöst; leer, wenn auch ohne ihn nichts kollidiert).
 */
export function nachzugPruefen(git, kopf, basisSha) {
  const mitUnion = mergeBaum(git, kopf, basisSha, basisSha)
  if (!mitUnion.sauber) return { art: 'konflikt', dateien: mitUnion.dateien }
  const ohne = mergeBaum(git, kopf, basisSha, LEERER_BAUM)
  return { art: 'sauber', baum: mitUnion.baum, unionDateien: ohne.sauber ? [] : ohne.dateien }
}

/** Merge-Commit `kopf` + `basisSha` mit dem Baum `baum`; Autor und Committer sind fest (`NACHZUG_AUTOR`), die Nachricht nennt Basis und Zweig. */
export function nachzugCommit(git, { baum, kopf, basisSha, basis, zweig, unionDateien }) {
  const env = { GIT_AUTHOR_NAME: NACHZUG_AUTOR.name, GIT_AUTHOR_EMAIL: NACHZUG_AUTOR.email, GIT_COMMITTER_NAME: NACHZUG_AUTOR.name, GIT_COMMITTER_EMAIL: NACHZUG_AUTOR.email }
  const union = unionDateien.length > 0 ? `\n\nUnion-Treiber (.gitattributes der Basis) für: ${unionDateien.join(', ')}` : ''
  const nachricht = `Merge branch '${basis}' into ${zweig}\n\nNacht-Merger: Basis nachgezogen, ohne Handauflösung.${union}`
  return gitOk(git, ['commit-tree', baum, '-p', kopf, '-p', basisSha, '-m', nachricht], env)
}

/**
 * Ist `kopf` ein reiner Basis-Merge? Dann der erste Elter (Vorgänger-Kopf), sonst null. Rein heißt: genau zwei Eltern, der zweite liegt in der Basis
 * (`basisRef`), und der Baum von `kopf` ist genau der automatische Merge der Eltern mit den Attributen des zweiten Elters. Jede eigene Änderung im
 * Merge-Commit (Handauflösung, weitere Zeile, andere Datei) macht den Baum anders. Auch ein update-branch-Nachzug von GitHub ist so ein Merge.
 */
export function reinerBasisMerge(git, kopf, basisRef) {
  const eltern = gitOk(git, ['rev-list', '--parents', '-n', '1', kopf]).split(' ').slice(1)
  if (eltern.length !== 2) return null
  const [erster, zweiter] = eltern
  if (git(['merge-base', '--is-ancestor', zweiter, basisRef], {}).status !== 0) return null
  const m = mergeBaum(git, erster, zweiter, zweiter)
  return m.sauber && m.baum === gitOk(git, ['rev-parse', `${kopf}^{tree}`]) ? erster : null
}

/** Vorgänger-Köpfe, deren Freigabe für `kopf` weiter zählt: die Kette reiner Basis-Merges zurück, der nächste zuerst, höchstens `VORGAENGER_TIEFE`. */
export function vorgaengerKette(git, kopf, basisRef) {
  const kette = []
  let k = kopf
  while (kette.length < VORGAENGER_TIEFE) {
    const v = reinerBasisMerge(git, k, basisRef)
    if (v === null) break
    kette.push(v)
    k = v
  }
  return kette
}

/** Umgebung für git mit Token: der Kopfzeilen-Eintrag steht nur in der Umgebung, nie in den Argumenten oder in einer Datei. */
export function tokenEnv(token) {
  if (!token) return {}
  const basic = Buffer.from(`x-access-token:${token}`).toString('base64')
  return { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader', GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}` }
}

/**
 * Holt Basis und PR-Zweig in das Arbeits-Repo `ordner` (bare, ohne Blobs; fehlende Blobs lädt git bei Bedarf nach). Rückgabe { kopf, basisSha }.
 * `git` ist schon an `ordner` gebunden.
 */
export function holen(git, { basis, zweig, env }) {
  gitOk(git, ['fetch', '-q', '--no-tags', '--filter=blob:none', 'origin', `+refs/heads/${basis}:refs/remotes/origin/${basis}`, `+refs/heads/${zweig}:refs/nachzug/kopf`], env)
  return { kopf: gitOk(git, ['rev-parse', 'refs/nachzug/kopf']), basisSha: gitOk(git, ['rev-parse', `refs/remotes/origin/${basis}`]) }
}

/**
 * Ein Nachzug: `pr` = { kopf, basis, zweig }. Rückgabe { art: 'konflikt', dateien } | { art: 'kopf', jetzt } (Zweig hat sich bewegt) |
 * { art: 'trocken', unionDateien } | { art: 'nachgezogen', neu, unionDateien }. Wirft bei Git-Fehlern (auch beim abgewiesenen Push).
 */
export function unionNachzug(git, pr, { trocken = false, env = {} } = {}) {
  const { kopf, basisSha } = holen(git, { basis: pr.basis, zweig: pr.zweig, env })
  if (kopf !== pr.kopf) return { art: 'kopf', jetzt: kopf }
  const p = nachzugPruefen(git, kopf, basisSha)
  if (p.art === 'konflikt') return p
  if (trocken) return { art: 'trocken', unionDateien: p.unionDateien }
  const neu = nachzugCommit(git, { baum: p.baum, kopf, basisSha, basis: pr.basis, zweig: pr.zweig, unionDateien: p.unionDateien })
  gitOk(git, ['push', '-q', 'origin', `${neu}:refs/heads/${pr.zweig}`], env)
  return { art: 'nachgezogen', neu, unionDateien: p.unionDateien }
}
