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

/**
 * Ausgaben des Bestandsbaus unter `public/data/`, die nur `pipeline/bau/` (samt den Bibliotheken, die nur er ruft) schreibt: nie von Hand, bei Konflikt beim
 * Holen von main gewinnt main, der nächste Bau erzeugt sie neu (Zug-Halt 23.12., Lauf 51247002620: `datenbank-kopf.json`). Ein Eintrag ohne Endung ist
 * ein Ordner. Nicht dabei, weil ein anderer Schreiber sie erzeugt: `voices/` (fetch-voices, fetch-ann-voices), `pruefstand.json` (tools/pruefstand.mjs),
 * `prime-suche.json` (tools/extension-offene-amazon.mjs), `pruefliste-stand.json`, `blocker.json`. Eine neue Ausgabe bleibt bis zum Eintrag hier ein Konflikt (sichere Seite).
 */
export const BAU_DATEIEN = [
  'aktionen.json', 'cartoons.json', 'datenbank-kacheln.json', 'datenbank-kopf.json', 'disc', 'eingabe-stand.json', 'empfehlung.json', 'events.json', 'feeds',
  'folgen', 'franchises.json', 'geschichte.json', 'kino-zuletzt.json', 'meldungen.json', 'meta.json', 'neu-mit-synchro.json', 'news.json', 'ohne-synchro-namen.json',
  'ohne-synchro.json', 'ohne-weg.json', 'patchnotes.json', 'reihen.json', 'releases.json', 'saison-ausblick.json', 'saison-kopf.json', 'saison.json', 'sprecher',
  'sprecher.json', 'synonyme.json', 'synopses', 'titles-core.json', 'titles.json', 'woche-kacheln.json', 'woche.json', 'worker-termine.json',
].map((name) => `public/data/${name}`)

/**
 * Erzeugte Listen der Wiedervorlage (Erzeuger `tools/extension-offene-*.mjs`, `tools/pruefstand.mjs`). Sie zählen gegenseitig aufeinander: Kollidiert eine,
 * kommen alle von main, der nächste Bau erzeugt sie neu (Zug-Halt 24.12.: Wiedervorlagen per Zug-PR neben einem Bot-Lauf).
 */
export const LISTEN_DATEIEN = [
  'extension/offene-netflix.js', 'extension/offene-amazon.js', 'extension/offene-amazon-stand.js', 'extension/offene-amazon-suche.js', 'extension/offene-disney.js',
  'public/data/pruefliste-stand.json', 'public/data/pruefstand.json', 'public/data/prime-suche.json',
]

const istBauDatei = (datei) => BAU_DATEIEN.some((p) => datei === p || (!p.endsWith('.json') && datei.startsWith(`${p}/`)))

/** Zählt die Datei bei einem Konflikt als „main gewinnt“? */
export const mainGewinnt = (datei) => ZUG_BOT_DATEIEN.includes(datei) || LISTEN_DATEIEN.includes(datei) || istBauDatei(datei) || istBotDatei(datei)

const NENNEN_HOECHSTENS = 20

/** Dateiliste für die Log-Zeile; gekürzt, weil die Zeile auch als PR-Kommentar geht und ein Bau Hunderte Dateien ändern kann. */
export const nenne = (dateien) =>
  dateien.length <= NENNEN_HOECHSTENS ? dateien.join(', ') : `${dateien.slice(0, NENNEN_HOECHSTENS).join(', ')} und ${dateien.length - NENNEN_HOECHSTENS} weitere`

/** Dateien je git-Aufruf: hält die Befehlszeile klein, auch wenn ein Bau Tausende Dateien ändert. */
const BLOCK = 500

/** Konfliktdateien auf den Stand von origin/main setzen (fehlen sie dort: löschen) und vormerken, je Block höchstens drei git-Aufrufe. */
function nimmMain(git, dateien) {
  for (let i = 0; i < dateien.length; i += BLOCK) {
    const block = dateien.slice(i, i + BLOCK)
    const aufMain = new Set(git(['ls-tree', '-r', '--name-only', 'origin/main', '--', ...block]).split('\n'))
    const weg = block.filter((d) => !aufMain.has(d))
    if (weg.length > 0) git(['rm', '-q', '-f', '--', ...weg])
    const holen = block.filter((d) => aufMain.has(d))
    if (holen.length > 0) git(['checkout', '-q', 'origin/main', '--', ...holen])
  }
}

/** Konfliktdateien, bei einer Liste darunter samt allen Listen, die es auf main gibt (nur dort fehlende bleiben, wie der Zug sie hat). */
function mitAllenListen(git, konflikte) {
  if (!konflikte.some((d) => LISTEN_DATEIEN.includes(d))) return konflikte
  const aufMain = git(['ls-tree', '-r', '--name-only', 'origin/main', '--', ...LISTEN_DATEIEN]).split('\n')
  return [...new Set([...konflikte, ...LISTEN_DATEIEN.filter((d) => aufMain.includes(d))])]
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
  const botDateien = mitAllenListen(git, alle)
  nimmMain(git, botDateien)
  git(['commit', '-q', '--no-edit'])
  return { botDateien }
}
