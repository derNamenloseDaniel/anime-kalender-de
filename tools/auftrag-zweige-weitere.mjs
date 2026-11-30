/**
 * Weitere Zweige zum Räumen (neben `claude/auftrag-*`): jeder Zweig, dessen Pull Requests alle gemergt oder geschlossen sind
 * (Anlass: 467 Zweige, davon 105 `prtext/*`, Prüfbericht 30.11.2026). Behalten wird alles andere:
 * main/zug, geschützte Zweige, `daten/*`/`data/*`, Zweige ohne PR (Ausnahme `prtext/*` ab 24 h), Zweige mit einem offenen PR, Zweige fremder
 * Forks, und Zweige, die seit dem letzten PR weitergewandert sind (Spitze ≠ Kopf eines PR: neue Arbeit nach dem Schließen).
 */
const NIE = new Set(['main', 'zug'])
/** Sammlerreservat (`daten/…`, `data/…`): Sammler legen ihre Zweige selbst an und räumen sie selbst. */
const SAMMLER = /^(daten|data)\//
/** `prtext/*` trägt Bericht und PR-Text einer Sitzung, oft ohne je einen PR; erst nach 24 h und nur ohne PR räumbar. */
const PRTEXT_MIN_ALTER_MS = 24 * 3_600_000

/** gh gibt `{ code, out }` zurück; `out` ist TSV aus `--jq`. Fehler heißt Abbruch der ganzen Räumung (nichts löschen auf unklarer Lage). */
async function tsv(gh, pfad, jq) {
  const r = await gh(['api', '--paginate', pfad, '--jq', jq])
  if (r.code !== 0) throw new Error(`Abruf ${pfad.split('?')[0]} fehlgeschlagen: ${r.out.slice(0, 200)}`)
  return r.out.split('\n').filter(Boolean).map((z) => z.split('\t'))
}

/** Muster eines Zweignamens für die Zählung: `prtext/*`, `claude/auftrag-*`, sonst der erste Pfadteil mit `/*` oder der ganze Name. */
export function muster(name) {
  if (name.startsWith('claude/auftrag-')) return 'claude/auftrag-*'
  return name.includes('/') ? `${name.split('/')[0]}/*` : name
}

/** Anzahl je Muster, absteigend: `{ 'prtext/*': 105, … }`. */
export function zaehleMuster(namen) {
  const zaehler = {}
  for (const n of namen) zaehler[muster(n)] = (zaehler[muster(n)] ?? 0) + 1
  return Object.fromEntries(Object.entries(zaehler).sort((a, b) => b[1] - a[1]))
}

/** Löschkandidaten `[{ ref, sha, grund }]`; `grund` ist `pr-gemergt` oder `pr-geschlossen`. */
export async function weitereZweige(gh, repo, jetzt = () => Date.now()) {
  const zweige = await tsv(gh, `repos/${repo}/branches?per_page=100`, '.[]|[.name,.protected,.commit.sha]|@tsv')
  const prs = await tsv(gh, `repos/${repo}/pulls?state=all&per_page=100`, '.[]|[.head.ref,.state,.head.sha,(.head.repo.full_name // ""),(.merged_at // "")]|@tsv')
  const jeZweig = new Map()
  for (const [ref, status, kopf, herkunft, gemergt] of prs) {
    if (herkunft !== repo) continue
    const eintrag = jeZweig.get(ref) ?? { offen: false, koepfe: new Set(), gemergt: false }
    eintrag.offen ||= status === 'open'
    eintrag.koepfe.add(kopf)
    eintrag.gemergt ||= gemergt !== ''
    jeZweig.set(ref, eintrag)
  }
  const kandidaten = []
  for (const [name, geschuetzt, sha] of zweige) {
    const pr = jeZweig.get(name)
    if (NIE.has(name) || geschuetzt === 'true' || name.startsWith('claude/auftrag-') || SAMMLER.test(name) || pr?.offen) continue
    if (pr?.koepfe.has(sha)) kandidaten.push({ ref: `refs/heads/${name}`, sha, grund: pr.gemergt ? 'pr-gemergt' : 'pr-geschlossen' })
    else if (!pr && name.startsWith('prtext/') && (await altGenug(gh, repo, sha, jetzt))) kandidaten.push({ ref: `refs/heads/${name}`, sha, grund: 'prtext-ohne-pr' })
  }
  return kandidaten
}

/** Letzter Commit mindestens `PRTEXT_MIN_ALTER_MS` her; unlesbar heißt „nicht alt genug“ (behalten). */
async function altGenug(gh, repo, sha, jetzt) {
  const r = await gh(['api', `repos/${repo}/git/commits/${sha}`, '--jq', '.committer.date'])
  const zeit = Date.parse(r.out)
  return r.code === 0 && Number.isFinite(zeit) && jetzt() - zeit >= PRTEXT_MIN_ALTER_MS
}
