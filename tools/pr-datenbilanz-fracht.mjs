/**
 * Fracht der Zug-Fahrt für die Datenbilanz (tools/pr-datenbilanz.mjs, 05.12.2026): Der Fahrt-PR (Kopf-Zweig `zug-fahrt`) trägt einen festen Text,
 * die Erklärungen seiner Änderungen stehen in den Unter-PRs (PR 6058 rot mit 17 unerklärten Titeln, die PR 6049 alle nannte). Die Fracht sind die
 * gemergten PRs mit Basis `zug` zwischen origin/main und dem Fahrt-Kopf, ermittelt wie die Herkunftsprüfung (tools/zug-herkunft.mjs: erste Elternlinie,
 * je Commit der PR, der ihn gemergt hat). Jeder Pfad, der einen Commit oder PR nicht lesen kann, wird gezählt und im Bericht genannt, nie still übergangen.
 */
import { istMainMerge, linie, zugPrVonCommit } from './zug-herkunft.mjs'
import { FAHRT_ZWEIG } from './zug.mjs'

/** Ist der Kopf-Zweig des PR die Zug-Fahrt? */
export const istFahrt = (kopfRef) => kopfRef === FAHRT_ZWEIG

const ersteZeile = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]

/**
 * Liest Beschreibung und vertraute Kommentare jedes Fracht-PR.
 * `werkzeuge`: { git, gh, sammleText, holeKommentare(nr) → Kommentarliste, wirft bei Fehler }.
 * Rückgabe { prs: [{ nr, text, beschreibung }], ohnePr, mainMerges, unlesbar: [Grund] }
 *   ohnePr    Commits der Linie ohne gemergten Zug-PR (z. B. Revert, Marke)
 *   unlesbar  Commits oder PRs, die nicht lesbar waren (Linie, Zuordnung, Kommentare — dann zählt dort nur die Beschreibung): Grund je Eintrag
 */
export function leseFracht({ git, gh, sammleText, holeKommentare }, kopf) {
  const aus = { prs: [], ohnePr: 0, mainMerges: 0, unlesbar: [] }
  let commits
  try {
    commits = linie(git, kopf)
  } catch (e) {
    aus.unlesbar.push(`Linie origin/main..${kopf.slice(0, 9)}: ${ersteZeile(e)}`)
    return aus
  }
  const gesehen = new Set()
  for (const c of commits) {
    try {
      if (istMainMerge(git, c)) {
        aus.mainMerges++
        continue
      }
      const pr = zugPrVonCommit(gh, c.sha)
      if (!pr) {
        aus.ohnePr++
        continue
      }
      if (gesehen.has(pr.number)) continue
      gesehen.add(pr.number)
      let kommentare = []
      try {
        kommentare = holeKommentare(pr.number)
      } catch (e) {
        aus.unlesbar.push(`PR ${pr.number}: Kommentare nicht lesbar (${ersteZeile(e)})`)
      }
      aus.prs.push({ nr: pr.number, text: sammleText(pr.body, kommentare, pr.user?.login), beschreibung: pr.body ?? '' })
    } catch (e) {
      aus.unlesbar.push(`Commit ${c.sha.slice(0, 9)}: ${ersteZeile(e)}`)
    }
  }
  return aus
}

/** Zeile(n) für den Bericht: welche PRs gelesen wurden und was nicht lesbar war. Leer bei null (kein Fahrt-PR). */
export function frachtZeilen(fracht) {
  if (!fracht) return []
  const nummern = fracht.prs.map((p) => `#${p.nr}`).join(', ') || 'keine'
  const zeilen = [`Fahrt: Erklärungen aus ${fracht.prs.length} Fracht-PRs gelesen (${nummern}); ohne PR ${fracht.ohnePr}, Merges von main ${fracht.mainMerges}, nicht lesbar ${fracht.unlesbar.length}.`]
  for (const u of fracht.unlesbar) zeilen.push(`⚠ Fracht nicht vollständig gelesen: ${u}`)
  return zeilen
}
