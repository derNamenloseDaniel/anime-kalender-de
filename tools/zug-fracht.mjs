// Wache „Fracht ohne Fahrt“ (Prüfer A7, PR 5628): liegt ein Commit auf `zug` länger als FRACHT_GRENZE_MS, ohne dass eine Fahrt ihn auf main gebracht hat,
// steht der Zug still (Takt aus, Fahrt bleibt trocken, Kette hängt, Halt gesetzt). Gemessen wird „Fahrt gemergt“: Fracht zählt, bis sie auf main ist.

/**
 * Züge starten zu jeder geraden UTC-Stunde, die Kette braucht rund 30 min: Fracht kurz nach einer Abfahrt ist spätestens 2 h 30 min später auf main.
 * Der schnelle Weg ohne Kette (ab 07.12.2026, tools/zug-fahrt.mjs) ist nach wenigen Minuten da; die Grenze bleibt beim Kettenweg, er ist der langsamere.
 */
export const FRACHT_GRENZE_MS = (2 * 60 + 30) * 60_000
export const FRACHT_LESEFEHLER = 'ALARM? Sammelzug-Fracht nicht lesbar: '

const fehlerText = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]
const uhrzeit = (ms) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ')

/** Seitengröße des Vergleichs: die erste Seite trägt die ältesten Commits; mehr Fracht als eine Seite gilt als nicht lesbar. */
export const FRACHT_SEITE = 100

/**
 * Ältester Commit der ersten Elternlinie von `zug`: Kopf ist der einzige Commit, den kein anderer als Elternteil nennt, von dort über
 * `parents[0]`, solange der Elternteil noch Fracht ist. Ein Merge-Commit-PR bringt Zweig-Commits mit altem Datum mit; angekommen sind sie
 * erst mit dem Merge-Commit auf der ersten Elternlinie. `null`, wenn es nicht genau einen Kopf gibt.
 */
function ankunft(commits) {
  const je = new Map(commits.map((c) => [c.sha, c]))
  const eltern = new Set(commits.flatMap((c) => (c.parents ?? []).map((p) => p.sha)))
  const koepfe = commits.filter((c) => !eltern.has(c.sha))
  if (koepfe.length !== 1) return null
  let c = koepfe[0]
  for (let i = 0; i < commits.length && je.has(c.parents?.[0]?.sha); i++) c = je.get(c.parents[0].sha)
  return c
}

/**
 * Zeile aus der Antwort von `compare/main...zug?per_page=FRACHT_SEITE` (`ahead_by`, `commits` mit `parents`) oder `null` für „kein Zweig zug“.
 * Ankunft der Fracht ist das Committer-Datum des ältesten Commits der ersten Elternlinie (Squash-, Merge-Commit und Revert: Entstehungszeit auf `zug`).
 */
export function frachtZeile(vergleich, jetztMs) {
  if (vergleich === null) return 'Sammelzug-Fracht: kein Zweig zug'
  const zahl = vergleich?.ahead_by
  if (!Number.isInteger(zahl) || zahl < 0) return `${FRACHT_LESEFEHLER}ahead_by fehlt`
  if (zahl === 0) return 'Sammelzug-Fracht: leer'
  const commits = Array.isArray(vergleich.commits) ? vergleich.commits : []
  if (commits.length !== zahl) return `${FRACHT_LESEFEHLER}${zahl} Commits voraus, ${commits.length} gelesen`
  const erster = ankunft(commits)
  if (erster === null) return `${FRACHT_LESEFEHLER}kein eindeutiger Kopf unter ${zahl} Commits`
  const seit = Date.parse(erster.commit?.committer?.date)
  if (!Number.isFinite(seit)) return `${FRACHT_LESEFEHLER}Zeit des ältesten Commits fehlt`
  const text = `${zahl} Commits, ältester seit ${uhrzeit(seit)} UTC (${((jetztMs - seit) / 3_600_000).toFixed(1)} h)`
  if (jetztMs - seit > FRACHT_GRENZE_MS) return `ALARM Sammelzug-Fracht ohne Fahrt: ${text}; Takt, Fahrt-Läufe (zug-fahrt.yml) und Schalter prüfen`
  return `Sammelzug-Fracht: ${text}, unter 2 h 30 min`
}

/** Wache: liest den Vergleich über die API (`gh(...args)` wie in laeufe-aufraeumen); 404 heißt kein Zweig, jeder andere Fehler `ALARM?`. */
export function zugFrachtZeilen(gh, repo, jetztMs) {
  let roh
  try {
    roh = gh('api', `repos/${repo}/compare/main...zug?per_page=${FRACHT_SEITE}`)
  } catch (e) {
    if (/HTTP 404/.test(`${e?.message}\n${e?.stderr ?? ''}`)) return [frachtZeile(null, jetztMs)]
    return [`${FRACHT_LESEFEHLER}${fehlerText(e)}`]
  }
  try {
    return [frachtZeile(JSON.parse(roh), jetztMs)]
  } catch (e) {
    return [`${FRACHT_LESEFEHLER}${fehlerText(e)}`]
  }
}
