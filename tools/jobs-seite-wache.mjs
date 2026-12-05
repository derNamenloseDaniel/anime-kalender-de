/**
 * Wächter gegen Job-Abrufe ohne `per_page`: `actions/runs/<id>/jobs` liefert ohne `per_page` nur 30 Jobs, die PR-Prüfkette hat 31
 * (PR 6032: der Sammeljob steht zuletzt, der Treffer scheiterte an „Seite 2“). Jeder Abruf braucht `?per_page=100`.
 * Das Scannen ist reine Funktion (Text rein, Fundstellen raus); `tools/jobs-seite-wache.test.mjs` fährt sie über Repo-Quelltext.
 * Grenze: gefunden wird nur die Adresse im Quelltext (eine Zeile); `gh run view --json jobs` und über Zeilen gebaute Adressen nicht.
 */

/** Adresse `actions/runs/…/jobs` ohne Job-Kennung dahinter; Gruppe 1 ist der Abfrageteil (`?…`), falls vorhanden. */
const JOB_ABRUF = /actions\/runs\/[^\s`'"]*?\/jobs(\?[^\s`'"]*)?(?=[\s`'")\]]|$)/g

/** Zeilennummern (ab 1) im Text, deren Job-Abruf kein `per_page` trägt. */
export function jobsOhnePerPage(text) {
  const funde = []
  text.split(/\r?\n/).forEach((zeile, i) => {
    for (const m of zeile.matchAll(JOB_ABRUF)) if (!/[?&]per_page=/.test(m[1] ?? '')) funde.push(i + 1)
  })
  return funde
}
