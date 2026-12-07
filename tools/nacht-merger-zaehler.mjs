/**
 * Zähl-Attrappe für Läufe des Nacht-Mergers (R3, Nacht 05./06.12.2026: das Ratenlimit des Merger-Kontos riss zweimal): ein Fake-`gh`, das jeden
 * Aufruf mitschreibt und für einen Lauf mit vielen Kandidaten (je Kandidat grüne Kette, Prüfer-Ok, Test-Merge auf der Basis) die Antworten liefert,
 * die `gh` nach `--json`/`--jq` liefert. Wegwerf-Kulisse: nichts liegt unter data/ oder public/data, kein Netz, kein Datum der Wirklichkeit.
 * Leser: `nacht-merger-aufrufe.test.mjs`.
 */
const BASIS = 'b'.repeat(40)
const TESTMERGE = 'c'.repeat(40)
const ERSTE_NUMMER = 901
const kopfVon = (nummer) => String(nummer).padStart(40, 'a')
const kurz = (k) => k.slice(0, 9)
/** Umfang eines mittleren PR: Dateien und Kommentare, die `--paginate` in Seiten holt (GitHub: 30 je Seite, wenn die Adresse kein `per_page` trägt, höchstens 100). */
export const DATEIEN_JE_PR = 45
export const KOMMENTARE_JE_PR = 35
const SEITE_VORGABE = 30

/** Name des Aufrufs für die Zählung: Befehl und erste Pfad-/Unterbefehls-Teile ohne PR-Nummern und Hashes. */
export function aufrufArt(args) {
  const j = args.join(' ')
  if (args[0] === 'api') return `api ${args.find((a) => a.startsWith('repos/'))?.replace(/\/\d+/g, '/N').replace(/\/[0-9a-f]{40}/g, '/SHA').replace(/\?.*$/, '') ?? j}`
  return args.slice(0, 2).join(' ') + (args[0] === 'pr' && args[1] === 'list' ? ` ${args[args.indexOf('--limit') + 1]}` : '')
}

/**
 * `{ gh, stufeAus, aufrufe, merges, nummern }` für `anzahl` Kandidaten (PR 901…; alle auf `zug`, alle mergebar; die Nummern in `rotKette` haben einen roten Check, `beschreibung` ist Nummer -> Text der PR-Beschreibung; gemergte PR fehlen danach in der Liste der offenen). `aufrufe` ist die Liste der
 * `gh`-Aufrufe in der Reihenfolge ihres Eintreffens (Argumentlisten), `stufeAus` zählt die `pr-stufe`-Aufrufe getrennt (`stufen`; jeder ist ein `gh pr diff`),
 * `zaehl` = { rest: REST-Anfragen samt Seiten und `pr-stufe`, graphql: Aufrufe `gh pr …` }.
 */
export function zaehlerWelt({ anzahl = 15, rotKette = [], beschreibung = {} } = {}) {
  const zaehl = { rest: 0, graphql: 0 }
  const nummern = Array.from({ length: anzahl }, (_, i) => ERSTE_NUMMER + i)
  const aufrufe = []
  const merges = []
  const stufen = []
  const urteilVon = (n) => ({ author: { login: 'github-actions' }, body: `**Prüfer-Review** für ${kurz(kopfVon(n))} - Urteil: **ok**`, createdAt: '2026-12-05T10:00:00Z' })
  const pflichtCheck = { __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', workflowName: 'x', startedAt: '2026-12-05T09:00:00Z' }
  const kette = (n) => (rotKette.includes(n) ? [pflichtCheck, { ...pflichtCheck, name: 'Kette – Logik', conclusion: 'FAILURE' }] : [pflichtCheck])
  const nummerAus = (j) => Number(/(?:pulls|issues|pr view|pr merge)[/ ](\d+)/.exec(j)?.[1] ?? /pr view (\d+)/.exec(j)?.[1])
  /** Seiten, die `gh api --paginate` für `n` Einträge bei der `per_page`-Angabe der Adresse abruft (mindestens eine). */
  const seiten = (args, n) => Math.max(1, Math.ceil(n / Math.min(100, Number(/per_page=(\d+)/.exec(args.join(' '))?.[1] ?? SEITE_VORGABE))))
  const gh = (args) => {
    aufrufe.push(args)
    if (args[0] === 'pr') zaehl.graphql += 1
    else if (!(args[0] === 'api' && args.includes('--paginate'))) zaehl.rest += 1
    const j = args.join(' ')
    const n = nummerAus(j)
    if (args[0] === 'pr' && args[1] === 'list' && j.includes('--limit 100')) {
      return JSON.stringify(nummern.map((x, i) => ({ number: x, title: `Titel ${x}`, body: beschreibung[x] ?? '', headRefOid: kopfVon(x), headRefName: `fix/t${x}`, baseRefName: 'zug', labels: [], isDraft: false, createdAt: `2026-12-05T08:${String(i).padStart(2, '0')}:00Z`, reviewDecision: '', mergeStateStatus: 'CLEAN', changedFiles: 1 })))
    }
    if (args[0] === 'pr' && args[1] === 'list' && j.includes('--limit 200')) return JSON.stringify(nummern.filter((x) => !merges.includes(x)).map((x) => ({ number: x, title: `Titel ${x}`, body: beschreibung[x] ?? '' })))
    if (args[0] === 'api' && /\/pulls\/\d+\/files/.test(j)) {
      zaehl.rest += seiten(args, DATEIEN_JE_PR)
      return `web/src/t${n}.tsx\n`
    }
    if (args[0] === 'api' && /\/issues\/\d+\/comments/.test(j)) {
      zaehl.rest += seiten(args, KOMMENTARE_JE_PR)
      return `${JSON.stringify({ login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-05T10:00:00Z', body: urteilVon(n).body })}\n`
    }
    if (args[0] === 'api' && /\/pulls\/\d+$/.test(j)) return JSON.stringify({ merge_commit_sha: TESTMERGE, base: { ref: 'zug' } })
    if (args[0] === 'api' && j.includes(`/commits/${TESTMERGE}`)) return `${BASIS}\n`
    if (args[0] === 'api' && j.includes('/git/ref/heads/zug')) return `${BASIS}\n`
    if (args[0] === 'api' && j.includes('/contents/tools/mutationen')) return JSON.stringify(['a', 'b'].map((x) => ({ type: 'file', name: `${x}.json`, path: `tools/mutationen/${x}.json`, sha: x.repeat(40) })))
    if (args[0] === 'api' && j.includes('/git/blobs/')) return '[]'
    // Tor am PR nach zug (07.12.2026): jeder Kopf enthält hier die zug-Spitze
    if (args[0] === 'api' && j.includes('/compare/zug...')) return '0\n'
    if (args[0] === 'api' && /\/commits\/[0-9a]{40}/.test(j)) return '2026-12-05T09:00:00Z\n'
    if (args[0] === 'api' && args.includes('POST')) return '[]'
    if (args[0] === 'pr' && args[1] === 'view' && j.includes('statusCheckRollup') && !j.includes('headRefOid')) return JSON.stringify(kette(n))
    if (args[0] === 'pr' && args[1] === 'view' && j.includes('--json number,state')) {
      return JSON.stringify({ number: n, state: 'OPEN', mergeable: 'MERGEABLE', headRefOid: kopfVon(n), headRefName: `fix/t${n}`, comments: [urteilVon(n)], commits: [], baseRefName: 'zug', isDraft: false, statusCheckRollup: kette(n), labels: [], author: { login: 'x' }, isCrossRepository: false })
    }
    if (args[0] === 'pr' && args[1] === 'view' && j.includes('headRefOid')) return `${kopfVon(n)}\n`
    if (args[0] === 'pr' && args[1] === 'view' && j.includes('mergeStateStatus')) return 'CLEAN\n'
    if (args[0] === 'pr' && args[1] === 'merge') {
      merges.push(n)
      return ''
    }
    if (args[0] === 'run' && args[1] === 'list') return j.includes('--jq') ? '' : '[]'
    throw new Error(`Zähl-gh kennt den Aufruf nicht: ${j}`)
  }
  const stufeAus = (args) => {
    stufen.push(args)
    zaehl.rest += 1
    return '{"stufe":1}'
  }
  return { gh, stufeAus, aufrufe, merges, stufen, nummern, zaehl }
}
