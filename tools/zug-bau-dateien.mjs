/**
 * Konfliktregel beim Holen von main (Sammelzug): In welchen Dateien gewinnt main? Gemeinsam für die Fahrt (`bereiteFahrt`, tools/zug-fahrt.mjs),
 * den Bot-Stand nach der Kette und den Nachzug (`mergeAuf`, tools/zug-abfahrt.mjs). Eigene Datei, damit beide sie ohne Kreisimport laden.
 */
import { istBotDatei } from './pr-nachrechnen-bot-pfade.mjs'

/**
 * Bot-Dateien, die ein Prüfschritt liest (darum nicht in `istBotDatei`), aber nur Bots auf main schreiben: bei Konflikt beim Holen von main gewinnt main.
 * Belege (11.12.2026, Fahrt-Lauf 48842440782): `daniel-zum-abarbeiten/00-wache.md` schreibt `delta-wache.yml` (Schritt „Änderung committen“) und
 * `claude-wache-urteil.yml` auf main; `data/meldungen-an-claude.jsonl` hängen `delta-wache.yml`, `wecker-wache.yml` und `claude-wache-urteil.yml` an.
 */
export const ZUG_BOT_DATEIEN = ['daniel-zum-abarbeiten/00-wache.md', 'data/meldungen-an-claude.jsonl']

/** Zählt die Datei bei einem Konflikt als „main gewinnt“? */
export const mainGewinnt = (datei) => ZUG_BOT_DATEIEN.includes(datei) || istBotDatei(datei)

/** Gibt es das Objekt? `git` wirft bei Exit ≠ 0. */
const gibtEs = (git, objekt) => {
  try {
    git(['cat-file', '-e', objekt])
    return true
  } catch {
    return false
  }
}

/** Konfliktdatei auf den Stand von origin/main setzen (fehlt sie dort: löschen) und vormerken. */
function nimmMain(git, datei) {
  if (!gibtEs(git, `origin/main:${datei}`)) {
    git(['rm', '-q', '-f', '--', datei])
    return
  }
  git(['checkout', '-q', 'origin/main', '--', datei])
  git(['add', '--', datei])
}

/**
 * Nach einem gescheiterten `git merge origin/main`: Liegen alle Konflikte in Dateien, in denen main gewinnt, werden sie so gelöst und der Merge
 * committet → { botDateien }. Sonst (eine andere Datei im Konflikt oder gar keine erkennbar) wird abgebrochen, nichts bleibt halb stehen
 * → { dateien }, nur die übrigen Konfliktdateien.
 */
export function loeseMergeKonflikt(git) {
  const alle = git(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean)
  const dateien = alle.filter((d) => !mainGewinnt(d))
  if (dateien.length > 0 || alle.length === 0) {
    git(['merge', '--abort'])
    return { dateien }
  }
  for (const d of alle) nimmMain(git, d)
  git(['commit', '-q', '--no-edit'])
  return { botDateien: alle }
}
