/**
 * Ladezeit-Rückfall (26.12.2026, `ladezeiten.yml`, Job `live`): „Titel“ lag am 17.12. bei rund 15 s LCP und am 19.12. bei 6,8 s, ein Rückfall
 * fiele niemandem auf, weil nur die festen Grenzen urteilen. Meldet, wenn der Tages-Median-LCP einer Seite **an zwei Tagen in Folge** über
 * ihrem besten Tageswert der 14 Tage davor liegt (Schwelle je Seite, unten), als Auftrags-Issue (tools/auftrag-issue.mjs) oder als
 * Kommentar am offenen, mit den Merges dazwischen.
 *
 * Schwelle aus den Läufen 10.–26.12.2026 (Job-Logs, Median aus 3): Die Tagesmediane schwanken ohne Änderung meist um 2–8 % von Tag zu Tag;
 * „Titel“ lag an einzelnen Tagen bis 31 % über seinem besten Wert (5,99 s bis 7,85 s). Rückgerechnet schlägt die Regel mit 10 % (Titel 25 %)
 * allein bei „Datenbank“ am 15. und 16.12. an (13,9 und 14,1 s gegen 11,5 s); bei 5 % wären es neun Meldungen.
 *
 * Aufruf: node tools/ladezeit-rueckfall.mjs <lighthouse-live.json>     (GH_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA). Exit immer 0: Der Lauf
 * darf durch die Meldung nicht rot werden; ein Fehler steht als `::warning::` im Log. Ein unlesbarer Vortag wird übersprungen und gezählt.
 * Auf einem anderen Zweig als `main` (Handstart zum Erproben) wird nur gerechnet und nichts geschrieben.
 * Ein geschlossenes Issue gilt als entschieden, solange die Seite seit dem Schließen nie wieder innerhalb der Schwelle lag.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { berlinTag } from './alarm-issue.mjs'
import { anlegen, echtesGh } from './auftrag-issue.mjs'
import { leseZip } from './zip-lesen.mjs'

export const SCHWELLE = 0.1
export const SCHWELLE_JE_SEITE = { Titel: 0.25 }
export const FENSTER_TAGE = 14
/** Weniger Vergleichstage belegen keinen „besten Wert“ (neue Seite, Lücke). */
export const MIN_VERGLEICH = 2
export const TITEL_PRAEFIX = 'Ladezeit-Rückfall:'
const ARTEFAKT = 'leistung-live'
const DATEI = 'lighthouse-live.json'
const MERGES_MAX = 40

const tagVor = (tag, n) => new Date(Date.parse(`${tag}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)
const schwelleVon = (seite) => SCHWELLE_JE_SEITE[seite] ?? SCHWELLE

/** { Seite: LCP in ms } aus der Ausgabe von lighthouse-messen.mjs (`ergebnis`: Mediane je Seite). */
export function lcpJeSeite(json) {
  return Object.fromEntries(Object.entries(json?.ergebnis ?? {}).filter(([, w]) => Number.isFinite(w?.lcp)).map(([s, w]) => [s, w.lcp]))
}

/**
 * Rückfälle von `heute`. `tage`: Map JJJJ-MM-TT -> { lcp: {Seite: ms}, sha }. Je Seite: heute und gestern über bestem × (1 + Schwelle),
 * bester Wert aus den 14 Tagen bis vorgestern. `gut` ist der letzte Tag davor noch innerhalb der Schwelle (dort beginnt die Merge-Liste).
 */
export function rueckfaelle(tage, heute) {
  const gestern = tagVor(heute, 1)
  const ab = tagVor(heute, FENSTER_TAGE)
  const basis = [...tage.keys()].filter((t) => t >= ab && t < gestern).sort()
  const treffer = []
  for (const [seite, wert] of Object.entries(tage.get(heute)?.lcp ?? {})) {
    const vorher = tage.get(gestern)?.lcp[seite]
    const vergleich = basis.filter((t) => tage.get(t).lcp[seite] !== undefined)
    if (vorher === undefined || vergleich.length < MIN_VERGLEICH) continue
    const bestTag = vergleich.reduce((a, b) => (tage.get(b).lcp[seite] < tage.get(a).lcp[seite] ? b : a))
    const best = tage.get(bestTag).lcp[seite]
    const grenze = best * (1 + schwelleVon(seite))
    if (wert <= grenze || vorher <= grenze) continue
    const gut = vergleich.filter((t) => tage.get(t).lcp[seite] <= grenze).at(-1)
    treffer.push({ seite, heute: wert, gestern: vorher, best, bestTag, gut, prozent: Math.round((wert / best - 1) * 100) })
  }
  return treffer
}

const sek = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`

/** Nur PR-Nummer und Art des Commits: Betreffe können alles enthalten, das Issue ist öffentlich. */
export function mergeZeilen(betreffe) {
  const zeilen = betreffe.flatMap((b) => {
    const nr = /\(#(\d+)\)\s*$/.exec(b)
    return nr ? [`#${nr[1]} ${/^[a-z]+(?:\([a-z0-9._-]+\))?!?(?=:)/i.exec(b)?.[0] ?? ''}`.trim()] : []
  })
  const neueste = zeilen.slice(-MERGES_MAX).reverse()
  return zeilen.length > MERGES_MAX ? [...neueste, `… und ${zeilen.length - MERGES_MAX} ältere`] : neueste
}

/** Marke je Seite, damit ein offenes Issue nicht täglich denselben Kommentar bekommt. */
export const marke = (seite) => `<!-- rueckfall:${seite} -->`

export function abschnitt(f, merges, vergleich) {
  return [
    `**${f.seite}**: heute ${sek(f.heute)} (gestern ${sek(f.gestern)}), bester Wert ${sek(f.best)} am ${f.bestTag}, +${f.prozent} % (Schwelle ${schwelleVon(f.seite) * 100} %). ${marke(f.seite)}`,
    `Merges seit dem letzten Tag innerhalb der Schwelle (${f.gut}):`,
    ...(merges.length ? merges.map((m) => `- ${m}`) : ['- Liste nicht lesbar oder leer']),
    ...(vergleich ? [`Vergleich: ${vergleich}`] : []),
  ].join('\n')
}

/** Tageswerte aus den Artefakten der letzten 14 Tage (je Tag der letzte Lauf auf main); `api(pfad)` JSON, `zip(pfad)` Buffer. */
export function leseVerlauf({ repo, heute, api, zip }) {
  const ab = tagVor(heute, FENSTER_TAGE)
  const liste = api(`repos/${repo}/actions/artifacts?name=${ARTEFAKT}&per_page=40`).artifacts
  const jeTag = new Map()
  for (const a of [...liste].sort((x, y) => x.created_at.localeCompare(y.created_at))) {
    const tag = berlinTag(new Date(a.created_at))
    if (!a.expired && a.workflow_run?.head_branch === 'main' && tag >= ab && tag < heute) jeTag.set(tag, a)
  }
  const tage = new Map()
  const unlesbar = []
  for (const [tag, a] of jeTag) {
    // Je Tag einzeln: ein kaputtes oder gelöschtes Artefakt darf die Prüfung nicht für 14 Tage abschalten.
    try {
      const eintrag = [...leseZip(zip(`repos/${repo}/actions/artifacts/${a.id}/zip`))].find(([name]) => name.endsWith(DATEI))
      if (!eintrag) throw new Error(`${DATEI} fehlt`)
      tage.set(tag, { lcp: lcpJeSeite(JSON.parse(eintrag[1].toString('utf8'))), sha: a.workflow_run.head_sha })
    } catch (e) {
      unlesbar.push(`${tag} (${String(e.message).split('\n')[0]})`)
    }
  }
  return { tage, unlesbar }
}

/** Commit-Betreffe von `von` bis `bis`; [] bei Fehler (die Meldung geht dann ohne Liste). */
function betreffe(api, repo, von, bis) {
  const seite = (n) => api(`repos/${repo}/compare/${von}...${bis}?per_page=250&page=${n}`)
  try {
    // Die API liefert die ältesten zuerst: bei mehr als 250 Commits zählt die letzte Seite.
    const erste = seite(1)
    const letzte = Math.ceil((erste.total_commits ?? 0) / 250)
    return (letzte > 1 ? seite(letzte) : erste).commits.map((c) => String(c.commit.message).split('\n')[0])
  } catch (e) {
    console.log(`::warning::ladezeit-rueckfall: Merges nicht lesbar (${String(e.message).split('\n')[0]})`)
    return []
  }
}

/** Neue Seiten als Issue bzw. Kommentar; `gh(args)` wie in auftrag-issue.mjs ({ code, out }). Gibt 'neu', 'kommentar' oder 'bekannt' zurück. */
export async function melde({ repo, funde, abschnitte, gh }) {
  const ruf = async (args) => {
    const r = await gh(['api', ...args])
    if (r.code !== 0) throw new Error(`gh api Exit ${r.code}: ${r.out.slice(0, 200)}`)
    return r.out ? JSON.parse(r.out) : null
  }
  const alle = (await ruf([`repos/${repo}/issues?labels=auftrag&state=all&sort=updated&direction=desc&per_page=100`]))
    .filter((i) => !i.pull_request && i.title.startsWith(TITEL_PRAEFIX))
  const offen = alle.find((i) => i.state === 'open')
  const texte = async (i) => [i.body, ...(await ruf([`repos/${repo}/issues/${i.number}/comments?per_page=100`])).map((k) => k.body)].join('\n')
  // Entschieden: geschlossen, und die Seite lag seit dem Schließen nie wieder innerhalb der Schwelle (sonst ist es ein neuer Rückfall).
  const entschieden = new Set()
  for (const i of alle.filter((x) => x.state === 'closed' && x.closed_at)) {
    const zu = berlinTag(new Date(i.closed_at))
    const offeneFunde = funde.filter((f) => !entschieden.has(f.seite) && f.gut < zu)
    if (!offeneFunde.length) continue
    const text = await texte(i)
    for (const f of offeneFunde) if (text.includes(marke(f.seite))) entschieden.add(f.seite)
  }
  const rest = funde.map((f, i) => [f, abschnitte[i]]).filter(([f]) => !entschieden.has(f.seite))
  if (!rest.length) return 'bekannt'
  if (!offen) {
    const r = await anlegen({
      titel: `${TITEL_PRAEFIX} LCP ${rest.map(([f]) => f.seite).join(', ')}`,
      ziel: `Der Median-LCP der Live-Seite liegt seit zwei Tagen über dem besten Wert der letzten ${FENSTER_TAGE} Tage.\n\n${rest.map(([, a]) => a).join('\n\n')}`,
      fertig: 'Ursache benannt und behoben, oder mit Messung belegt, dass der höhere Wert gewollt ist. Messung: `ladezeiten.yml`, Job `live`.',
      rang: '2',
    }, { gh })
    if (!r.ok) throw new Error(`Issue verweigert (Privat-Prüfung: ${r.arten.join(', ')})`)
    return 'neu'
  }
  const bekannt = await texte(offen)
  const neu = rest.filter(([f]) => !bekannt.includes(marke(f.seite))).map(([, a]) => a)
  if (!neu.length) return 'bekannt'
  await ruf(['-X', 'POST', `repos/${repo}/issues/${offen.number}/comments`, '-f', `body=${neu.join('\n\n')}`])
  return 'kommentar'
}

const api = (pfad) => JSON.parse(execFileSync('gh', ['api', pfad], { encoding: 'utf8', maxBuffer: 32 << 20, timeout: 60_000 }))
const zip = (pfad) => execFileSync('gh', ['api', pfad], { maxBuffer: 32 << 20, timeout: 120_000 })

export async function lauf({ datei, env = process.env, jetzt = new Date(), holeApi = api, holeZip = zip, gh = echtesGh, ausgabe = console.log }) {
  try {
    const repo = env.GITHUB_REPOSITORY
    const heute = berlinTag(jetzt)
    const lcp = lcpJeSeite(JSON.parse(readFileSync(datei, 'utf8')))
    const { tage, unlesbar } = leseVerlauf({ repo, heute, api: holeApi, zip: holeZip })
    if (unlesbar.length) ausgabe(`::warning::ladezeit-rueckfall: ${unlesbar.length} Vortag(e) unlesbar, übersprungen: ${unlesbar.join(', ')}`)
    tage.set(heute, { lcp, sha: env.GITHUB_SHA })
    const funde = rueckfaelle(tage, heute)
    if (!funde.length) return ausgabe(`ladezeit-rueckfall: kein Rückfall (${Object.keys(lcp).length} Seiten, ${tage.size - 1} Vergleichstage)`)
    const abschnitte = funde.map((f) => {
      const von = tage.get(f.gut).sha
      const liste = mergeZeilen(betreffe(holeApi, repo, von, env.GITHUB_SHA))
      return abschnitt(f, liste, `https://github.com/${repo}/compare/${von.slice(0, 9)}...${String(env.GITHUB_SHA).slice(0, 9)}`)
    })
    const art = env.GITHUB_REF_NAME === 'main' ? await melde({ repo, funde, abschnitte, gh }) : 'trocken, nicht main'
    ausgabe(`ladezeit-rueckfall: ${funde.map((f) => `${f.seite} +${f.prozent} %`).join(', ')} (${art})`)
  } catch (e) {
    ausgabe(`::warning::ladezeit-rueckfall: nicht geprüft (${String(e.message).split('\n')[0]})`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await lauf({ datei: process.argv[2] })
