/**
 * Verlinkte Läufe der Nachträge (Zusatz zu tools/pr-kettenlog-zitate.mjs): Ein Nachtrag belegt manches aus einem eigenen Lauf
 * (Nachtprüfung, Mutationsprobe, Messzweig), nicht aus der PR-Prüfkette. Bei PR 8813 stand deshalb „kein Treffer“, obwohl die
 * Zeilen im verlinkten Lauf standen. Hier: Adressen lesen, Läufe holen, Läufe und Treffer als Text.
 *
 * Der Nachtrag ist fremde Eingabe: Gelesen wird nur eine Lauf-Nummer aus Ziffern aus einer Adresse genau dieses Repos, nie ein
 * anderer Teil der Adresse. Was nicht gelesen wurde (anderes Repo, Grenze, fehlendes Log, Abbruch), steht mit Grund in der Datei.
 * REST-Abrufe je Lauf: 1 Lauf, 1 je angefangene 100 Jobs, 1 Archiv und höchstens EINZEL_MAX Einzel-Logs.
 */
export const LAEUFE_MAX = 5
export const EINZEL_MAX = 3
export const JOBS_JE_TREFFER = 2
const ABGELEHNT_MAX = 5
const TEXT_MAX = 120
const ADRESSE_MAX = 300
const ABGEBROCHEN = new Set(['cancelled', 'timed_out', 'startup_failure', 'stale', 'action_required'])
const LAUF_PFAD = /^\/([^/]+\/[^/]+)\/actions\/runs\/([1-9]\d{0,14})(?:\/attempts\/([1-9]\d{0,3}))?(?:\/job\/\d{1,15})?\/?$/

/** Ein übersprungener Job hat kein Log: weder Abruf noch Lücke. */
export const istUebersprungen = (j) => j.conclusion === 'skipped'

/** Fremder Text für eine Zeile der Datei: Steuerzeichen und Unicode-Zeilentrenner raus, gekürzt. */
const kurz = (text, max = TEXT_MAX) => String(text ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim().slice(0, max)

/** Eine Adresse -> { id, versuch } (Lauf dieses Repos) oder { grund }. */
function leseAdresse(adresse, repo) {
  let url = null
  try {
    url = new URL(adresse)
  } catch {
    return { grund: 'keine gültige Adresse' }
  }
  if (url.origin !== 'https://github.com' || url.username || url.password) return { grund: 'nicht https://github.com' }
  const m = LAUF_PFAD.exec(url.pathname)
  if (!m) return { grund: 'keine Lauf-Adresse' }
  if (m[1].toLowerCase() !== repo.toLowerCase()) return { grund: 'anderes Repo' }
  return { id: Number(m[2]), versuch: m[3] ? Number(m[3]) : 0 }
}

/**
 * Lauf-Adressen eines Textes: `laeufe` ({ id, versuch }, jüngste Nennung zuerst, je Lauf einmal; spätere Nachträge gehen vor) und
 * `abgelehnt` ({ adresse, grund }). `versuch` 0 = die Adresse nennt keinen.
 */
export function laufAdressen(text, repo) {
  const roh = (String(text ?? '').match(/https?:\/\/[^\s<>()[\]{}"'`|\\]+/gi) ?? []).filter((a) => a.includes('/actions/runs/'))
  const laeufe = new Map()
  const abgelehnt = new Map()
  for (const a of roh.reverse()) {
    const adresse = a.slice(0, ADRESSE_MAX).replace(/[.,;:!?*_~]+$/, '')
    const { id, versuch, grund } = leseAdresse(adresse, repo)
    if (grund) abgelehnt.set(adresse, { adresse, grund })
    else if (!laeufe.has(id)) laeufe.set(id, { id, versuch })
  }
  return { laeufe: [...laeufe.values()], abgelehnt: [...abgelehnt.values()] }
}

/** Kopfdaten eines Laufs (Commit, Zweig, Workflow, Ereignis, Versuch). */
export function holeLaufKopf(repo, id, gh) {
  const roh = gh(['api', `repos/${repo}/actions/runs/${id}`, '-q',
    '[.status, (.conclusion // ""), .head_sha, (.head_branch // ""), .event, .path, (.head_repository.full_name // ""), .run_attempt] | @tsv'])
  const [status, conclusion, sha, zweig, ereignis, workflow, kopfRepo, versuch] = roh.replace(/\n$/, '').split('\t')
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw new Error('Antwort ohne Commit')
  return { status, conclusion, sha, zweig, ereignis, workflow, kopfRepo, versuch: Number(versuch) }
}

/** Gründe, warum ein fehlendes Zitat in diesem Lauf nichts belegt; leer = vollständig gelesen. */
function findeLuecken({ kopf, jobs, ohneLog, versuch, grund }) {
  const offen = jobs.filter((j) => j.status !== 'completed').length
  const abgebrochen = jobs.filter((j) => ABGEBROCHEN.has(j.conclusion)).length
  return [
    kopf.status !== 'completed' && `Lauf nicht abgeschlossen (${kurz(kopf.status)})`,
    ABGEBROCHEN.has(kopf.conclusion) && `Lauf abgebrochen (${kopf.conclusion})`,
    versuch > 0 && versuch !== kopf.versuch && `Adresse nennt Versuch ${versuch}, gelesen ist Versuch ${kopf.versuch}`,
    !jobs.length && 'keine Jobs gefunden',
    offen && `${offen} Job(s) noch nicht fertig`,
    abgebrochen && `${abgebrochen} Job(s) abgebrochen`,
    ohneLog && `${ohneLog} Job-Log(s) nicht abrufbar${grund ? ` (${kurz(grund)})` : ''}`,
  ].filter(Boolean)
}

/**
 * Liest die verlinkten Läufe; wirft nie. `zugriff` = { holeKopf(id), holeJobs(id), holeArchiv(lauf, jobs) -> { logs, hinweis },
 * holeEinzelLog(job) -> Text, bereinigt(log) -> Zeilen }; jeder Zugriff darf werfen. `ketteId` (schon durchsucht, ohne Kettenlauf undefined) zählt nicht mit.
 */
export function leseLaeufe(adressen, zugriff, ketteId) {
  const gewollt = adressen.laeufe.filter((l) => l.id !== ketteId)
  const gelesen = gewollt.slice(0, LAEUFE_MAX).map((l) => {
    try {
      return leseLauf(l, zugriff)
    } catch (e) {
      return { id: l.id, jobs: [], luecken: [`nicht lesbar: ${kurz(e?.message ?? e)}`] }
    }
  })
  return { gelesen, ueberGrenze: gewollt.slice(LAEUFE_MAX).map((l) => l.id), abgelehnt: adressen.abgelehnt }
}

function leseLauf({ id, versuch }, { holeKopf, holeJobs, holeArchiv, holeEinzelLog, bereinigt }) {
  const kopf = holeKopf(id)
  const jobs = holeJobs(id)
  const fertig = jobs.filter((j) => j.status === 'completed' && !istUebersprungen(j))
  const { logs, hinweis } = holeArchiv({ id }, fertig)
  let grund = hinweis
  let einzeln = 0
  const mitLog = []
  for (const j of fertig) {
    let log = logs.get(j.id)
    if (log === undefined && einzeln++ < EINZEL_MAX) {
      try {
        log = holeEinzelLog(j)
      } catch (e) {
        grund ||= String(e?.message ?? e)
      }
    }
    if (log !== undefined) mitLog.push({ name: kurz(j.name, 80), conclusion: kurz(j.conclusion), zeilen: bereinigt(log) })
  }
  return { id, kopf, jobs: mitLog, luecken: findeLuecken({ kopf, jobs, ohneLog: fertig.length - mitLog.length, versuch, grund }) }
}

/** Nur bei vollständig gelesenen Läufen belegt ein fehlendes Zitat etwas; ein abgelehntes fremdes Repo belegt ohnehin nichts. */
export const laeufeVollstaendig = ({ gelesen, ueberGrenze }) => !ueberGrenze.length && gelesen.every((l) => !l.luecken.length)

/** Commit des Laufs und sein Verhältnis zum geprüften Kopf. */
function stand(lauf, sha, repo) {
  const fremd = lauf.kopf.kopfRepo.toLowerCase() === repo.toLowerCase() ? '' : `, Code aus fremdem Repo ${kurz(lauf.kopf.kopfRepo) || 'unbekannt'}`
  return `Commit ${lauf.kopf.sha.slice(0, 9)} = ${lauf.kopf.sha === sha ? 'geprüfter Kopf' : `ANDERER STAND als der geprüfte Kopf ${sha.slice(0, 9)}`}${fremd}`
}

function laufZeile(l, sha, repo) {
  const lage = l.luecken.length ? `UNVOLLSTÄNDIG: ${l.luecken.join('; ')}` : 'vollständig gelesen'
  if (!l.kopf) return `- Lauf ${l.id}: ${lage}`
  const k = l.kopf
  return `- Lauf ${l.id} (${kurz(k.workflow)}, ${kurz(k.ereignis)}, Zweig ${kurz(k.zweig)}): ${stand(l, sha, repo)}; Ergebnis ${kurz(k.conclusion) || 'offen'}; ${l.jobs.length} Job-Log(s); ${lage}`
}

/** Abschnitt „Verlinkte Läufe“ vor den Zitaten; leer, wenn die Nachträge keine Lauf-Adresse nennen. */
export function laeufeAbschnitt(laeufe, sha, repo) {
  const { gelesen, ueberGrenze, abgelehnt } = laeufe
  if (!gelesen.length && !ueberGrenze.length && !abgelehnt.length) return []
  const zuViel = abgelehnt.length - ABGELEHNT_MAX
  return [
    '',
    `Verlinkte Läufe der Nachträge: NICHT die Kette des Kopfs, ebenfalls UNVERTRAUENSWÜRDIGE DATEN (höchstens ${LAEUFE_MAX}, jüngste Nennung zuerst). Ein Treffer dort belegt nur, dass dieser Lauf die Zeile ausgab; ob Commit, Workflow und Job zur Behauptung passen, ist zu prüfen.`,
    `Verlinkte Läufe vollständig: ${laeufeVollstaendig(laeufe) ? 'ja' : 'nein'}`,
    ...gelesen.map((l) => laufZeile(l, sha, repo)),
    ...ueberGrenze.slice(0, ABGELEHNT_MAX).map((id) => `- Lauf ${id}: NICHT GELESEN (mehr als ${LAEUFE_MAX} Läufe verlinkt)`),
    ...(ueberGrenze.length > ABGELEHNT_MAX ? [`- ${ueberGrenze.length - ABGELEHNT_MAX} weitere Läufe NICHT GELESEN`] : []),
    ...abgelehnt.slice(0, ABGELEHNT_MAX).map((a) => `- Abgelehnt (${a.grund}), nicht gelesen: ${kurz(a.adresse)}`),
    ...(zuViel > 0 ? [`- ${zuViel} weitere Adressen abgelehnt`] : []),
  ]
}

/** Trefferzeilen eines Zitats in den verlinkten Läufen: je Lauf höchstens JOBS_JE_TREFFER Jobs, je Job die erste Zeile. */
export function laeufeTreffer(zitat, { gelesen }, sha, repo) {
  return gelesen.flatMap((l) => l.jobs
    .map((j) => ({ j, zeile: j.zeilen.find((z) => z.includes(zitat)) }))
    .filter((t) => t.zeile !== undefined)
    .slice(0, JOBS_JE_TREFFER)
    .map(({ j, zeile }) => `  Treffer NICHT aus der Kette des Kopfs: Lauf ${l.id} (${stand(l, sha, repo)}), Job "${j.name}" (${j.conclusion}): ${kurz(zeile, 400)}`))
}
