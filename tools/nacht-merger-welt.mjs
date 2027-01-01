/**
 * Echte Seiteneffekte des Nacht-Mergers (`gh`, `pr-stufe`, `pr-nachrechnen`); die Regeln stehen in `nacht-merger-wahl.mjs`, der Ablauf in
 * `nacht-merger.mjs`. Nur Node-Bordmittel und Werkzeuge aus tools/: der Workflow läuft ohne `npm ci`.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bestandRotAlarm } from './bestand-rot-alarm.mjs'
import { LIMIT_STAPEL_MS, mitLimit } from './kind-mit-limit.mjs'
import { ankerRotAmTestMerge, ankerVorlader } from './nacht-merger-anker.mjs'
import { mitZaehler, zaehlTeil } from './nacht-merger-ereignis.mjs'
import { holen, tokenEnv, unionNachzug, vorgaengerKette } from './nacht-merger-union.mjs'
import { pruefLaeufeLesen } from './pruefer-laeuft.mjs'
import { basisGrund, warAbgenommen } from './nacht-merger-wahl.mjs'
import { main as nachrechnenMain, schlafe } from './pr-nachrechnen.mjs'
import { aktualisiereZweig } from './pr-nachrechnen-zweig.mjs'
import { gitLokal, zugStandAmKopf } from './pr-nachrechnen-zug.mjs'
import { nurErweiterungPr } from './pr-nur-erweiterung.mjs'
import { ZUG, leseZugAktiv } from './zug-aktiv.mjs'
import { listenBeleg } from './zug-listen-stand.mjs'
import { FAHRT_KOEPFE } from './zug-tor.mjs'
import { zugTestsTor } from './zug-tests.mjs'

const BAU = 'bestand-bauen.yml'
/** Frist für `pr-stufe` (lädt den Diff über gh): Messung steht beim Eintrag in der PR-Beschreibung. */
const STUFE_LIMIT_MS = 60_000
const zeilen = (text) => text.split(/\r?\n/).filter((z) => z.trim() !== '')

/** Pause vor der einen Wiederholung nach einem GitHub-5xx (z. B. HTTP 504, Lauf vom 13.11.2026 23:55 UTC rot). */
export const GH_5XX_PAUSE_MS = 5000

/** `gh` einmal wiederholen, wenn die Antwort ein GitHub-5xx war; der zweite Fehler (und jeder andere) wird unverändert weitergereicht. */
export function ghMitWiederholung(gh, schlafen = schlafe) {
  const mitWiederholung = (args) => {
    try {
      return gh(args)
    } catch (e) {
      // merge/close/reopen nie wiederholen: nach einem 504 kann die Änderung schon durch sein (sonst falsches „already merged/closed“); `merge` prüft den Zustand selbst
      if (args[0] === 'pr' && ['merge', 'close', 'reopen'].includes(args[1])) throw e
      // update-branch (PUT) nie wiederholen: kam der erste durch, scheitert der zweite mit expected_head_sha; `aktualisiereZweig` prüft den Kopf selbst
      if (args[0] === 'api' && args.some((a) => /\/update-branch$/.test(a))) throw e
      if (!/HTTP 5\d\d/.test(`${e.message}\n${e.stderr ?? ''}`)) throw e
      schlafen(GH_5XX_PAUSE_MS)
      return gh(args)
    }
  }
  mitWiederholung.wiederholt5xx = true
  return mitWiederholung
}

/** Squash-Merge; bei GitHub-5xx entscheidet der Zustand des PR (`MERGED` = durch, sonst Fehler weiterreichen). */
export function mergeMit5xxPruefung(gh, pr) {
  try {
    return gh(['pr', 'merge', String(pr.nummer), '--squash', '--subject', `${pr.titel} (#${pr.nummer})`, '--match-head-commit', pr.kopf])
  } catch (e) {
    if (!/HTTP 5\d\d/.test(`${e.message}\n${e.stderr ?? ''}`)) throw e
    if (gh(['pr', 'view', String(pr.nummer), '--json', 'state', '--jq', '.state']).trim() === 'MERGED') return ''
    throw e
  }
}

/** Zählt jeden echten gh-Aufruf, auch die Wiederholung nach einem 5xx (Abrufzeile je Lauf, 10.12.2026; `welt.abrufe()` liest `ghEcht.zaehler`). */
const ghGezaehlt = mitZaehler((args) => mitLimit('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }, { limitMs: LIMIT_STAPEL_MS }))
export const ghEcht = Object.assign(ghMitWiederholung(ghGezaehlt), { zaehler: ghGezaehlt.zaehler })

/** Läuft der Bestandsbau gerade im Schritt „Änderungen committen“? (`jobs`: Antwort von `gh run view --json jobs`.) Ein Merge dann erzwingt einen zweiten Bau. */
export const bauCommittetGerade = (jobs) => jobs.some((j) => (j.steps ?? []).some((s) => s.status === 'in_progress' && s.name.includes('Änderungen committen')))

/** Ist der Bestandsbau seit dem letzten grünen Lauf rot? Dann kommt ein PR mit der Zeile „Behebt roten Bestandsbau“ zuerst. */
export const bestandIstRot = (laeufe, jetztMs) => bestandRotAlarm(laeufe, jetztMs, 0).alarm

/** Stufe aus der JSON-Ausgabe von `pr-stufe`; alles Unlesbare gilt als 2 (nur von Hand). */
export function stufeVon(nummer, ausfuehren) {
  try {
    const s = JSON.parse(ausfuehren([process.execPath, 'tools/pr-stufe.mjs', String(nummer)])).stufe
    return Number.isInteger(s) ? s : 2
  } catch {
    return 2
  }
}

const ERSETZER_LISTE = 'pr list --state open --limit 200 --json number,title,body'
const FESTER_COMMIT = /^repos\/\{owner\}\/\{repo\}\/commits\/[0-9a-f]{40}$/

/**
 * `gh` mit Speicher je Lauf für die Abrufe, die `pr-nachrechnen` je PR wiederholt und die sich im Lauf nicht ändern (R3, Ratenlimit des Merger-Kontos):
 *  - die Liste der offenen PR für den Ersetzt-Wächter (`ersetzer`): einmal je Lauf gelesen, danach ohne die in diesem Lauf gemergten PR (`gemergt`: Set der Nummern);
 *    ein PR, der erst während des Laufs geöffnet wird, fehlt darin (der Stand der Liste ist der Stand des Laufbeginns, wie `offene()`);
 *  - die Commit-Zeit eines Kopfs über seine volle Kennung (`kopfZeitVon`): ein Commit ändert sich nie.
 * Alles andere, auch jeder Fehler, geht unverändert an `gh`; Fehler werden nicht gemerkt.
 */
export function mitLaufSpeicher(gh, gemergt = new Set()) {
  const speicher = new Map()
  const gemerkt = (schluessel, hole) => {
    if (!speicher.has(schluessel)) speicher.set(schluessel, hole())
    return speicher.get(schluessel)
  }
  return (args) => {
    if (args.join(' ') === ERSETZER_LISTE) return JSON.stringify(JSON.parse(gemerkt('ersetzer', () => gh(args))).filter((p) => !gemergt.has(p.number)))
    if (args[0] === 'api' && FESTER_COMMIT.test(args[1] ?? '') && args.includes('--jq')) return gemerkt(JSON.stringify(args), () => gh(args))
    return gh(args)
  }
}

/** Frist je git-Aufruf (Abruf ohne Blobs: 3 s für den ganzen zug-Verlauf, gemessen 07.12.2026 in der Cloud-Sitzung; der Rest ist Reserve). */
export const GIT_LIMIT_MS = 120_000

/** git in `ordner`; die Umgebung des Prozesses plus `grundEnv` (Token) plus die des Aufrufs. Rückgabe { status, stdout, stderr }, wirft nur, wenn git nicht startet. */
export function gitIn(ordner, grundEnv = {}) {
  return (args, { env = {} } = {}) => {
    const r = spawnSync('git', ['-C', ordner, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: GIT_LIMIT_MS, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...grundEnv, ...env } })
    if (r.error) throw r.error
    return { status: r.status, stdout: r.stdout, stderr: r.stderr }
  }
}

/** Leeres bare-Repo im Temp-Ordner mit `origin` = dieses Repo auf GitHub, ohne Blobs (Promisor: git lädt fehlende Blobs bei Bedarf nach). */
export function arbeitsRepoAnlegen(repo, token, ordner = mkdtempSync(join(tmpdir(), 'nacht-merger-'))) {
  mkdirSync(ordner, { recursive: true })
  const git = gitIn(ordner, tokenEnv(token))
  const schritte = [['init', '-q', '--bare'], ['remote', 'add', 'origin', `https://github.com/${repo}.git`], ['config', 'remote.origin.promisor', 'true'], ['config', 'remote.origin.partialclonefilter', 'blob:none']]
  for (const args of schritte) {
    const r = git(args)
    if (r.status !== 0) throw new Error(`Arbeits-Repo: git ${args[0]} Exit ${r.status}: ${r.stderr.split('\n')[0]}`)
  }
  return git
}

/**
 * Union-Nachzug und Vorgänger-Köpfe der echten Welt (`nacht-merger-union.mjs`): ein Arbeits-Repo je Lauf, erst beim ersten Bedarf angelegt.
 * `vorgaenger(pr)`: [] auch, wenn der Zweig inzwischen einen anderen Kopf hat.
 */
export function nachzugWelt(repo, token, anlegen = arbeitsRepoAnlegen) {
  let arbeitsRepo = null
  const arbeitsGit = () => {
    arbeitsRepo ??= anlegen(repo, token)
    return arbeitsRepo
  }
  return {
    vorgaenger: (pr) => {
      const git = arbeitsGit()
      const { kopf } = holen(git, { basis: pr.basis, zweig: pr.zweig })
      return kopf === pr.kopf ? vorgaengerKette(git, kopf, `refs/remotes/origin/${pr.basis}`) : []
    },
    unionNachziehen: (pr, trocken) => unionNachzug(arbeitsGit(), pr, { trocken }),
  }
}

/**
 * Tor am PR nach zug (07.12.2026): `hinterZug` = Commits, die zug dem Kopf voraus hat (ein REST-Abruf je geprüftem Kandidaten), nur für Basis zug bei
 * gelegtem Schalter; ein Abruffehler heißt `hinterZug: null` (unlesbar, `kandidat` weist ab). Seit F176 (11.12.2026) dazu `zugUeberschneidung`
 * (`zugStandAmKopf`: Dateien des PR aus demselben compare, die zug-Seite über git im Checkout; null = unlesbar, dann Nachzug wie bisher).
 * Je Kandidat frisch gerechnet: nach einem Merge im selben Lauf gilt die neue Spitze. `zugLage` = was der Beleg braucht (`listenStandVon`).
 */
export function hinterZugFeld(gh, repo, pr, git = gitLokal) {
  if (pr.zugAktiv !== true || pr.basis !== ZUG) return {}
  try {
    let zugLage = null
    const stand = zugStandAmKopf(gh, repo, pr.kopf, git, (lage) => {
      zugLage = lage
      return { frei: false }
    })
    return { hinterZug: stand.hinter, zugUeberschneidung: stand.ueberschneidung, zugLage }
  } catch {
    return { hinterZug: null, zugUeberschneidung: null }
  }
}

/**
 * Beleg am gemergten Stand (`zug-listen-stand.mjs`) für einen gelesenen PR, dem nur Mutantenlisten im Weg stehen: Trägt er, gilt die Überschneidung als
 * keine. Eine Zeile nennt das Ergebnis. Eigener Schritt, weil er den Kopf holt und rechnet: `details` liest auch PRs, die gar nicht frei sind.
 */
export function listenStandVon(pr, beleg, zeile) {
  const { frei, text } = beleg(pr.zugLage)
  zeile(`MUTANTENLISTEN #${pr.nummer}: ${text}`)
  return frei ? { zugUeberschneidung: [] } : {}
}

/**
 * Stand eines offenen zug-PR für `unterwegs` (Auftrag C, 07.12.2026): erst die Kommentare (1 Abruf); Prüfkette und zug-Stand nur bei einem PR, der
 * schon abgenommen war (2 weitere). Abruffehler bei Kommentaren oder Kette werden geworfen, der zug-Stand wird null (beides: „unklar“ beim Läufer).
 */
export function zugStandVon(welt, gh, repo, pr, git = gitLokal) {
  const kommentare = welt.kommentareVon(pr.nummer)
  if (!warAbgenommen(kommentare)) return { ...pr, kommentare }
  return { ...pr, kommentare, checks: welt.checksVon(pr.nummer), ...hinterZugFeld(gh, repo, pr, git) }
}

const KETTE_LAEUFE_JQ = '[.workflow_runs[] | {kopf: .head_sha, status, ergebnis: .conclusion, start: .run_started_at, ende: .updated_at}]'
/** Läufe der Prüfkette am Kopf eines PR für `ketteLaufUrteil` (1 REST-Abruf); Abruffehler und unlesbares JSON werden geworfen, nie „kein Lauf“. */
export const ketteLaeufeVon = (gh, repo, pr) => JSON.parse(gh(['api', `repos/${repo}/actions/workflows/pr-pruefung.yml/runs?head_sha=${pr.kopf}&per_page=100`, '--jq', KETTE_LAEUFE_JQ]))

/**
 * Kopf-Stand eines Kandidaten ohne Prüfkette (Nachbesserung C, 07.12.2026; 2 REST-Abrufe): Committer-Datum des Kopfes und das jüngste Wiederöffnen
 * des PR (Ereignis `reopened`, '' = nie). Abruffehler werden geworfen (beim Läufer „vielleicht unterwegs“).
 */
export function ketteFehltStandVon(gh, repo, pr) {
  const kopfZeit = gh(['api', `repos/${repo}/commits/${pr.kopf}`, '--jq', '.commit.committer.date']).trim()
  const auf = zeilen(gh(['api', `repos/${repo}/issues/${pr.nummer}/events?per_page=100`, '--paginate', '--jq', '.[] | select(.event == "reopened") | .created_at']))
  return { kopfZeit, angestossen: auf.sort().at(-1) ?? '' }
}

/**
 * Prüfkette neu anstoßen, Kopf unverändert: PR per REST schließen und wieder öffnen (`reopened` ist in pr-pruefung.yml ein Auslöser; der Merger
 * nutzt `NACHT_MERGER_TOKEN`, dessen Ereignisse Workflows starten). Scheitert das Öffnen, ein zweiter Versuch; dann Fehler mit „PR geschlossen“.
 */
export function neuAnstossenVon(gh, repo, n) {
  const setze = (state) => gh(['api', '-X', 'PATCH', `repos/${repo}/pulls/${n}`, '-f', `state=${state}`, '--jq', '.state'])
  setze('closed')
  try {
    setze('open')
  } catch {
    try {
      setze('open')
    } catch (e) {
      throw new Error(`PR geschlossen, Wiederöffnen gescheitert: ${String(e?.message ?? e).split('\n')[0]}`)
    }
  }
}

/** Labels und Kommentare am PR (Issues-Schnittstelle): Merger-Label, Nachprüfung, Konflikt-Alarm (`nacht-merger-konflikt.mjs`). */
export function labelWelt(gh, repo) {
  return {
    // Das Label entsteht beim ersten Setzen von selbst (Labels-Schnittstelle legt Unbekanntes an)
    markiere: (nummer, label) => gh(['api', '-X', 'POST', `repos/${repo}/issues/${nummer}/labels`, '-f', `labels[]=${label}`]),
    // Text nur über -f (kein Shell), Label-Name ohne Sonderzeichen
    kommentiere: (nummer, text) => gh(['api', '-X', 'POST', `repos/${repo}/issues/${nummer}/comments`, '-f', `body=${text}`, '--jq', '.id']),
    labelEntfernen: (nummer, label) => gh(['api', '-X', 'DELETE', `repos/${repo}/issues/${nummer}/labels/${label}`]),
  }
}

/**
 * Feld `nurErweiterung` eines PR der Liste (28.12.2026): nur gelesen (2 REST-Abrufe, dazu 2 je Mutantenliste), wenn es entscheidet: Basis main, sonst nicht
 * erlaubt, kein Entwurf, kein Fork, weder Daten-PR noch Fahrt. Gilt nur für den Kopf der Liste; Lesefehler heißen nein mit Grund.
 */
export function nurErweiterungFeld(gh, repo, pr) {
  if (pr.basis !== 'main' || pr.entwurf || pr.fremd || pr.zweig.startsWith('daten/') || FAHRT_KOEPFE.includes(pr.zweig) || basisGrund(pr) === null) return {}
  return { nurErweiterung: nurErweiterungPr(gh, repo, pr.nummer, pr.kopf) }
}

export function echteWelt({ gh = ghEcht, stufeAus, repo = process.env.GITHUB_REPOSITORY, zeileAus = (t) => console.log(t), zugAktiv = leseZugAktiv, gitToken = process.env.GH_TOKEN, git = gitLokal, zugTests = zugTestsTor({ gh, repoPfad: repo, git }), beleg = listenBeleg({ git }) } = {}) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('GITHUB_REPOSITORY fehlt oder ist ungültig')
  const stufeSkript = stufeAus ?? ((args) => mitLimit(args[0], args.slice(1), { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }, { limitMs: STUFE_LIMIT_MS }))
  const zusammenfassung = process.env.GITHUB_STEP_SUMMARY
  const ankerSpeicher = new Map()
  const gemergt = new Set()
  const ghNachrechnen = mitLaufSpeicher(gh, gemergt)
  const welt = {
    zeile: (t) => {
      zeileAus(t)
      if (zusammenfassung) appendFileSync(zusammenfassung, `${t}\n`)
    },
    offene: () => {
      // Schalter aus dem Checkout (der Merger läuft auf main): einmal je Liste, nicht je PR
      const aktiv = zugAktiv()
      return JSON.parse(gh(['pr', 'list', '--state', 'open', '--limit', '100', '--json', 'number,title,body,headRefOid,headRefName,baseRefName,labels,isDraft,createdAt,reviewDecision,mergeStateStatus,changedFiles,isCrossRepository'])).map((p) => ({
        nummer: p.number,
        titel: p.title,
        beschreibung: p.body ?? '',
        kopf: p.headRefOid,
        zweig: p.headRefName,
        entwurf: p.isDraft,
        offen: true,
        erstellt: p.createdAt,
        reviewDecision: p.reviewDecision,
        mergeStateStatus: p.mergeStateStatus,
        geaenderteDateien: p.changedFiles,
        basis: p.baseRefName,
        labels: (p.labels ?? []).map((l) => l.name),
        zugAktiv: aktiv,
        fremd: p.isCrossRepository === true,
      })).map((pr) => ({ ...pr, ...nurErweiterungFeld(gh, repo, pr) }))
    },
    ...nachzugWelt(repo, gitToken),
    checksVon: (n) => JSON.parse(gh(['pr', 'view', String(n), '--json', 'statusCheckRollup', '--jq', '.statusCheckRollup'])), // alle Läufe am Kopf
    // Kommentare eines PR als { login, assoc, at, body }
    kommentareVon: (n) => zeilen(gh(['api', `repos/${repo}/issues/${n}/comments?per_page=100`, '--paginate', '--jq', '.[] | {login: .user.login, assoc: .author_association, at: .created_at, body: .body}'])).map((z) => JSON.parse(z)),
    // Ohne Prüfstufe (die startet je PR ein pr-stufe): genügt für die Frage, ob eine verworfene Freigabe zurückgeholt werden soll
    leicht: (pr) => ({
      ...pr,
      pfade: zeilen(gh(['api', `repos/${repo}/pulls/${pr.nummer}/files?per_page=100`, '--paginate', '--jq', '.[] | .filename, (.previous_filename // empty)'])),
      checks: welt.checksVon(pr.nummer),
      kommentare: welt.kommentareVon(pr.nummer),
    }),
    details: (pr) => ({ ...welt.leicht(pr), stufe: stufeVon(pr.nummer, stufeSkript), ...hinterZugFeld(gh, repo, pr, git) }),
    zugStand: (pr) => zugStandVon(welt, gh, repo, pr, git),
    listenStand: (pr) => listenStandVon(pr, beleg, welt.zeile),
    ketteLaeufe: (pr) => ketteLaeufeVon(gh, repo, pr),
    ketteFehltStand: (pr) => ketteFehltStandVon(gh, repo, pr),
    neuAnstossen: (n) => neuAnstossenVon(gh, repo, n),
    warte: schlafe,
    kopfVon: (n) => gh(['pr', 'view', String(n), '--json', 'headRefOid', '--jq', '.headRefOid']).trim(),
    // main (bzw. die Basis) per update-branch in den PR-Zweig; neuer Kopf, null bei 4xx-Abweisung, Fehler bei unklarem Ausgang (nie wiederholen: `pr-nachrechnen-zweig.mjs`)
    nachziehen: (n, kopf) => aktualisiereZweig(gh, n, kopf, schlafe, (t) => welt.zeile(t)),
    ankerRot: (pr) => ankerRotAmTestMerge(gh, repo, pr, ankerSpeicher, undefined, git, beleg), // Mutationsanker gegen den Test-Merge (Basis + PR); der Speicher gilt für den ganzen Lauf
    ankerVorladen: ankerVorlader(gh, repo, ankerSpeicher, (t) => welt.zeile(t)), // Kaltstart der Listen einmal je Lauf, außerhalb der PR-Zeit (N-357)
    mergeStatus: (n) => gh(['pr', 'view', String(n), '--json', 'mergeStateStatus', '--jq', '.mergeStateStatus']).trim(),
    // nachrechnen liest nur (seit 21.11.2026 kein Nachzug bei bewegtem main), darum auch im Trockenlauf ohne Riegel
    nachrechnen: (n) => {
      const meldungen = []
      const exit = nachrechnenMain([String(n)], ghNachrechnen, (t) => meldungen.push(t), undefined, git, null, beleg)
      return { exit, text: meldungen.join(' | ') }
    },
    zugTests: (pr) => zugTests(pr.kopf, { fremd: pr.fremd }),
    bauCommittet: () => {
      const id = gh(['run', 'list', '--workflow', BAU, '--status', 'in_progress', '--limit', '1', '--json', 'databaseId', '--jq', '.[0].databaseId']).trim()
      return id !== '' && id !== 'null' && bauCommittetGerade(JSON.parse(gh(['run', 'view', id, '--json', 'jobs'])).jobs)
    },
    bestandRot: () => bestandIstRot(JSON.parse(gh(['run', 'list', '--workflow', BAU, '--limit', '30', '--json', 'status,conclusion,createdAt'])), Date.now()),
    jetzt: () => Date.now(),
    ...zaehlTeil(gh),
    merge: (pr) => {
      mergeMit5xxPruefung(gh, pr)
      gemergt.add(pr.nummer)
    },
    ...labelWelt(gh, repo),
    ...prueferLaufWelt(gh),
  }
  return welt
}

/**
 * Prüfer-Läufe der Welt: `pruefungLaeuft` (Lauf `PR-Prüfer #<PR> <sha>`, run-name in pr-pruefer.yml, steht schon in der Warteschlange oder läuft: ein zweiter Start bräche ihn ab, concurrency),
 * `prueferLaeufe` (Liste für das Tor „Prüfer läuft noch“, `pruefer-laeuft.mjs`; wirft bei Abruffehler) und `uebernahmeAnstossen`.
 */
const prueferLaufWelt = (gh) => ({
  pruefungLaeuft: (nummer) => laeuftSchon(JSON.parse(gh(['run', 'list', '--workflow', 'pr-pruefer.yml', '--limit', '100', '--json', 'displayTitle,status'])), nummer),
  prueferLaeufe: () => pruefLaeufeLesen(gh),
  uebernahmeAnstossen: (nummer, kopf) => gh(['workflow', 'run', 'pr-pruefer.yml', '--ref', 'main', '-f', `pr=${nummer}`, '-f', `sha=${kopf}`]),
})

/** Gibt es zum PR einen Prüfer-Lauf (`displayTitle` „PR-Prüfer #<PR> …“) in der Warteschlange oder in Arbeit? */
export const laeuftSchon = (laeufe, nummer) => laeufe.some((l) => ['queued', 'in_progress', 'waiting', 'pending'].includes(l.status) && l.displayTitle.startsWith(`PR-Prüfer #${nummer} `))
