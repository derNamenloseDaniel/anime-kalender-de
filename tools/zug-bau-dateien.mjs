/**
 * Konfliktregel beim Holen von main (Sammelzug): In welchen Dateien gewinnt main? Gemeinsam für die Fahrt (`bereiteFahrt`, tools/zug-fahrt.mjs),
 * den Bot-Stand nach der Kette und den Nachzug (`mergeAuf`, tools/zug-abfahrt.mjs). Eigene Datei, damit beide sie ohne Kreisimport laden.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { istBotDatei } from './pr-nachrechnen-bot-pfade.mjs'
import { fuehreDateiZusammen, kannZusammenfuehren, konfliktStufen } from './zug-zusammenfuehren.mjs'

/**
 * Bot-Dateien, die ein Prüfschritt liest (darum nicht in `istBotDatei`), aber nur Bots auf main schreiben: bei Konflikt beim Holen von main gewinnt main.
 * Belege (11.12.2026, Fahrt-Lauf 48842440782): `daniel-zum-abarbeiten/00-wache.md` schreibt `delta-wache.yml` (Schritt „Änderung committen“) und
 * `claude-wache-urteil.yml` auf main; `data/meldungen-an-claude.jsonl` hängen `delta-wache.yml`, `wecker-wache.yml` und `claude-wache-urteil.yml` an.
 */
export const ZUG_BOT_DATEIEN = ['daniel-zum-abarbeiten/00-wache.md', 'data/meldungen-an-claude.jsonl']

/**
 * Ausgaben des Bestandsbaus unter `public/data/`, die nur `pipeline/bau/` (samt den Bibliotheken, die nur er ruft) schreibt: nie von Hand, bei Konflikt beim
 * Holen von main gewinnt main, der nächste Bau erzeugt sie neu (Zug-Halt 23.12., Lauf 51247002620: `datenbank-kopf.json`). Ein Eintrag ohne Endung ist
 * ein Ordner. `prime-bekannt.json` (tools/prime-bekannt.mjs) steht hier statt bei den Listen: Ein Konflikt an ihr zieht die acht nicht mit. Nicht dabei, weil ein anderer Schreiber sie erzeugt: `voices/` (fetch-voices, fetch-ann-voices), `pruefstand.json` (tools/pruefstand.mjs),
 * `prime-suche.json` (tools/extension-offene-amazon.mjs), `pruefliste-stand.json`, `blocker.json`. Eine neue Ausgabe bleibt bis zum Eintrag hier ein Konflikt (sichere Seite).
 */
export const BAU_DATEIEN = [
  'aktionen.json', 'cartoons.json', 'datenbank-kacheln.json', 'datenbank-kopf.json', 'disc', 'eingabe-stand.json', 'empfehlung.json', 'events.json', 'feeds',
  'folgen', 'franchises.json', 'geschichte.json', 'kino-zuletzt.json', 'meldungen.json', 'meta.json', 'neu-mit-synchro.json', 'news.json', 'ohne-synchro-namen.json',
  'ohne-synchro.json', 'ohne-weg.json', 'patchnotes.json', 'prime-bekannt.json', 'reihen.json', 'releases.json', 'saison-ausblick.json', 'saison-kopf.json', 'saison.json', 'sprecher',
  'sprecher.json', 'synonyme.json', 'synopses', 'titles-core.json', 'titles-rest.json', 'titles.json', 'woche-kacheln.json', 'woche.json', 'worker-termine.json',
].map((name) => `public/data/${name}`)

/**
 * Erzeugte Listen der Wiedervorlage (Erzeuger `tools/extension-offene-*.mjs`, `tools/pruefstand.mjs`). Sie zählen gegenseitig aufeinander: Kollidiert eine,
 * kommen alle von main, der nächste Bau erzeugt sie neu (Zug-Halt 24.12.: Wiedervorlagen per Zug-PR neben einem Bot-Lauf).
 */
export const LISTEN_DATEIEN = [
  'extension/offene-netflix.js', 'extension/offene-amazon.js', 'extension/offene-amazon-stand.js', 'extension/offene-amazon-suche.js', 'extension/offene-disney.js', 'extension/offene-disney-weitere.js',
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
function mitAllenListen(git, konflikte, main) {
  if (!konflikte.some((d) => LISTEN_DATEIEN.includes(d))) return konflikte
  const aufMain = git(['ls-tree', '-r', '--name-only', main, '--', ...LISTEN_DATEIEN]).split('\n')
  return [...new Set([...konflikte, ...LISTEN_DATEIEN.filter((d) => aufMain.includes(d))])]
}

/**
 * Wie werden diese Konflikte gelöst? Ein Plan für das Lösen (loeseMergeKonflikt) und das Nachrechnen vor dem Schieben (tools/zug-herkunft.mjs), ohne zu schreiben:
 *   offen     Dateien, die niemand lösen darf; bei einer zusammenführbaren mit Grund in Klammern (Widerspruch, fehlende Fassung). Nicht leer → Halt.
 *   vonMain   Dateien, in denen `main` gewinnt, bei einer Liste darunter samt allen Listen
 *   zusammen  [{ datei, text, meldung }], Feld für Feld zusammengeführt (tools/zug-zusammenfuehren.mjs)
 */
export function planeLoesung(git, konflikte, stufen, main) {
  const offen = []
  const zusammen = []
  for (const datei of konflikte.filter((d) => !mainGewinnt(d))) {
    const r = kannZusammenfuehren(datei) ? fuehreDateiZusammen(git, datei, stufen) : {}
    if (r.text === undefined) offen.push(r.grund ? `${datei} (${r.grund})` : datei)
    else zusammen.push({ datei, ...r })
  }
  return { offen, vonMain: mitAllenListen(git, konflikte.filter(mainGewinnt), main), zusammen }
}

/**
 * Nach einem gescheiterten `git merge origin/main`: Lässt sich jeder Konflikt lösen (planeLoesung), wird er so gelöst und der Merge committet
 * → { botDateien, zusammen } (`zusammen`: Meldungen fürs Log). Sonst (eine andere Datei im Konflikt oder gar keine erkennbar) wird abgebrochen, nichts
 * bleibt halb stehen → { dateien }, nur die übrigen Konfliktdateien.
 */
export function loeseMergeKonflikt(git) {
  const alle = git(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean)
  const { offen: dateien, vonMain: botDateien, zusammen } = planeLoesung(git, alle, konfliktStufen(git(['ls-files', '-u', '-z'])), 'origin/main')
  if (dateien.length > 0 || alle.length === 0) {
    git(['merge', '--abort'])
    return { dateien }
  }
  nimmMain(git, botDateien)
  for (const { datei, text } of zusammen) {
    writeFileSync(join(git(['rev-parse', '--show-toplevel']).trim(), datei), text)
    git(['add', '--', datei])
  }
  git(['commit', '-q', '--no-edit'])
  return { botDateien, zusammen: zusammen.map((z) => z.meldung) }
}
