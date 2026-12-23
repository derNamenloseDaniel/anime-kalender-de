/**
 * Sollfassung der Jobs `scope` und `modschnell` der PR-Prüfkette (Mod-Schnellweg, 20.11.2026), Teil von `tools/pr-kette-pruefen.mjs`.
 * `scope` entscheidet mit tools/pr-nur-mod.mjs, ob der PR nur die Mod `arbeitsliste` (und Skill-Markdown) ändert; dann überspringen alle anderen Jobs sich
 * (`needs.scope.outputs.nur_mod`), und `modschnell` fährt genau die Prüfungen, die eine Mod-Änderung berühren. Der Sammeljob zählt übersprungen nur dann
 * als bestanden (tools/kette-urteil.mjs). Beide Jobs werden als Ganzes gegen die Sollfassung verglichen (wie `PR-Datenbau`).
 * Doku-Schnellweg (16.12.2026): `scope` fragt zusätzlich tools/pr-nur-doku.mjs (`nur_doku`); bei Nur-Doku entfallen ebenfalls alle Teiljobs, und `dokuschnell`
 * fährt nur die Prüfungen aus tools/check-doku-liste.txt, die Markdown-Texte der Wissens- und Rollenordner lesen. Auch dieser Job steht hier in Sollfassung.
 */
import { isDeepStrictEqual } from 'node:util'

export const SCOPE_NAME = 'Kette – Umfang'
export const SCHNELLWEG_NAME = 'Kette – Mod-Schnellweg'
export const DOKU_NAME = 'Kette – Doku-Schnellweg'
const NICHT_DATEN = "!startsWith(github.head_ref, 'daten/') && !github.event.pull_request.draft"
/** Bedingung, die jeder andere Job zusätzlich trägt: bei Nur-Mod entfällt er. */
export const KEIN_NUR_MOD = "needs.scope.outputs.nur_mod != '1'"
/** Ebenso bei Nur-Doku (Doku-Schnellweg, 16.12.2026). */
export const KEIN_NUR_DOKU = "needs.scope.outputs.nur_doku != '1'"
/** `if` jedes Jobs, der bei Nur-Mod oder Nur-Doku entfällt (Teiljobs, Datenbau, Aussehen). */
export const IF_VOLLE_KETTE = `\${{ ${KEIN_NUR_MOD} && ${KEIN_NUR_DOKU} && ${NICHT_DATEN} }}`
export const NEEDS_SCOPE = ['scope']
/** Die Aussehen-Teile warten zusätzlich auf ihren gemeinsamen Bau (tools/pr-kette-aussehen.mjs). */
const NEEDS_AUSSEHEN = ['scope', 'aussehen-bau']
/** Bedingung der Aussehen-Jobs (27.11.2026): zusätzlich nur bei Oberflächen-PRs; fehlt die Ausgabe (leer), läuft die volle Kette. `tools/kette-urteil.mjs` lässt übersprungene Aussehen-Jobs nur bei genau '0' zu. */
export const IF_AUSSEHEN = `\${{ ${KEIN_NUR_MOD} && ${KEIN_NUR_DOKU} && needs.scope.outputs.aussehen != '0' && ${NICHT_DATEN} }}`

/** Die Claude-Code-Version der Mod-Tests (tools/mod-tests.test.mjs, `CLI`); ein Test hält beide gleich. */
export const CLI_VERSION = '@anthropic-ai/claude-code@2.1.347'

export const SOLL_SCOPE = {
  name: SCOPE_NAME,
  if: `\${{ ${NICHT_DATEN} }}`,
  'runs-on': 'ubuntu-latest',
  'timeout-minutes': 5,
  outputs: { nur_mod: '${{ steps.pfad.outputs.nur_mod }}', aussehen: '${{ steps.aussehen.outputs.aussehen }}', nur_doku: '${{ steps.doku.outputs.nur_doku }}' },
  steps: [
    // Tiefe 2: HEAD^1 ist die Basis (main im Merge-Ref), HEAD der Merge-Commit. Nur tools/ und .github/ mit Inhalt (17.12.2026, 16 s Checkout gespart).
    { uses: 'actions/checkout@v4', with: { 'fetch-depth': 2, filter: 'blob:none', 'sparse-checkout': 'tools\n.github\n' } },
    { name: 'Nur Mod-Dateien?', id: 'pfad', run: 'node tools/pr-nur-mod.mjs HEAD^1 HEAD >> "$GITHUB_OUTPUT"' },
    { name: 'Betrifft der PR die Oberfläche?', id: 'aussehen', run: 'node tools/pr-aussehen-betroffen.mjs HEAD^1 HEAD >> "$GITHUB_OUTPUT"' },
    { name: 'Nur Doku-Markdown?', id: 'doku', run: 'node tools/pr-nur-doku.mjs HEAD^1 HEAD >> "$GITHUB_OUTPUT"' },
  ],
}

export const SOLL_SCHNELLWEG = {
  name: SCHNELLWEG_NAME,
  needs: NEEDS_SCOPE,
  if: `\${{ needs.scope.outputs.nur_mod == '1' && ${NICHT_DATEN} }}`,
  'runs-on': 'ubuntu-latest',
  'timeout-minutes': 15,
  steps: [
    { uses: 'actions/checkout@v4' },
    { uses: './.github/actions/kette-einrichten' },
    // Läuft unter dem Workflow-Namen „PR-Prüfkette“: ohne Claude-CLI scheitert der Test hier, statt zu überspringen (tools/browser-weiche.mjs).
    { name: 'Mod-Tests (claude plugin test)', run: 'node tools/mod-tests.test.mjs' },
    { name: 'Mod-Prüfung (claude plugin validate)', run: `npx --yes ${CLI_VERSION} plugin validate .claude/mods/arbeitsliste` },
    // Leser der Mod außerhalb von ihr: Rangfolge-Test (importiert stand-kennzeichen), Autorfeld der plugin.json, Mutationsanker auf Mod-Dateien,
    // Skill-Markdown, Umfangsgrenzen.
    {
      name: 'Prüfungen, die Mod und Skill-Texte lesen',
      run: 'node tools/naechster.test.mjs && npx tsx pipeline/check-privatkennungen.ts && node tools/mutationsanker-alle.test.mjs && node tools/claude-global-privat.test.mjs && node tools/umfang-pruefen.mjs',
    },
  ],
}

/** Doku-Schnellweg (16.12.2026): fährt die Liste tools/check-doku-liste.txt mit dem Pool von `check:logic` (ohne Bestandssperre, Name `check:doku`). Frist weit über der Messung (Ziel < 3 min). */
export const SOLL_DOKU = {
  name: DOKU_NAME,
  needs: NEEDS_SCOPE,
  if: `\${{ needs.scope.outputs.nur_doku == '1' && ${NICHT_DATEN} }}`,
  'runs-on': 'ubuntu-latest',
  'timeout-minutes': 10,
  steps: [
    { uses: 'actions/checkout@v4' },
    { uses: './.github/actions/kette-einrichten' },
    // Jede Prüfung, die Markdown aus den Doku-Ordnern liest (Begründung je Eintrag: DOKU_PRUEFUNGEN in tools/pr-nur-doku.mjs). Alle laufen durch (CI=true), auch nach einer roten.
    { name: 'Prüfungen, die Doku-Markdown lesen', run: 'node tools/check-logic-alle.mjs tools/check-doku-liste.txt check:doku' },
    // `check:wachen` liest docs/wissen/betrieb.md (zugangs-waechter --register-pruefen, Spur 16.12.2026) und kostet 6 s: ganz mit, statt nur den einen Aufruf.
    { name: 'Wachen (Zugangsregister gegen docs/wissen/betrieb.md)', run: 'npm run check:wachen' },
  ],
}

/** Verstöße der Jobs `scope`, `modschnell` und `dokuschnell` (gesucht am Namen, verglichen als Ganzes) und der Anbindung der Aussehen-Jobs. */
export function pruefeSchnellweg(jobs) {
  const fehler = []
  for (const [name, soll] of [[SCOPE_NAME, SOLL_SCOPE], [SCHNELLWEG_NAME, SOLL_SCHNELLWEG], [DOKU_NAME, SOLL_DOKU]]) {
    const treffer = Object.entries(jobs).filter(([, j]) => j.name === name)
    if (treffer.length !== 1) fehler.push(`Kein (oder mehr als ein) Job mit dem Namen "${name}" (Schnellweg)`)
    else if (!isDeepStrictEqual(treffer[0][1], soll)) fehler.push(`Job "${treffer[0][0]}" (${name}) weicht von der Sollfassung in tools/pr-kette-schnellweg.mjs ab`)
  }
  if (jobs.scope?.name !== SCOPE_NAME) fehler.push(`Der Job mit dem Schlüssel "scope" fehlt oder heißt nicht "${SCOPE_NAME}" (needs.scope in kette-urteil.mjs)`)
  if (jobs.modschnell?.name !== SCHNELLWEG_NAME) fehler.push(`Der Job mit dem Schlüssel "modschnell" fehlt oder heißt nicht "${SCHNELLWEG_NAME}"`)
  if (jobs.dokuschnell?.name !== DOKU_NAME) fehler.push(`Der Job mit dem Schlüssel "dokuschnell" fehlt oder heißt nicht "${DOKU_NAME}" (DOKU_JOB in kette-urteil.mjs)`)
  for (const [id, job] of Object.entries(jobs)) {
    if (!String(job.name ?? '').startsWith('PR-Aussehen')) continue
    const needs = id === 'aussehen-bau' ? NEEDS_SCOPE : NEEDS_AUSSEHEN
    if (!isDeepStrictEqual(job.needs, needs)) fehler.push(`Aussehen-Job "${id}": needs ist nicht exakt ${JSON.stringify(needs)}`)
    if (job.if !== IF_AUSSEHEN) fehler.push(`Aussehen-Job "${id}": if ist nicht textgleich "${IF_AUSSEHEN}"`)
  }
  return fehler
}
