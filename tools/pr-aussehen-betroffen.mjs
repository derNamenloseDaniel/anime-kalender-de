/**
 * Betrifft ein PR die Oberfläche? (27.11.2026, Issue 5209) Der Job `scope` der PR-Prüfkette fragt das einmal und gibt `aussehen=1|0` aus; die 19 Jobs
 * `PR-Aussehen – …` starten nur bei 1. Vorher startete jeder von ihnen für jeden PR, prüfte in einem Schritt dieselbe Frage und endete ohne Arbeit
 * (7 von 12 Ketten, Messung 27.11.2026: 19 Jobs, zusammen 286–324 s), hinter den Ketten-Jobs anderer PRs in der Warteschlange (20-Jobs-Grenze).
 *
 * Zur Oberfläche zählt auch `shared/`, das die Seite einbindet (PR 6996 änderte nur dort, die Aussehen-Jobs liefen nicht, der Zug-Halt vom 16.12.2026 folgte).
 * Ebenso zählen genau die Erzeuger der gebauten Seitenköpfe und -körper unter `pipeline/` (N-495: PR 7159 änderte das Vorladen in `pipeline/lib/titel-seite.ts`, die Jobs
 * blieben übersprungen, die LCP-Änderung ungemessen); nicht ganz `pipeline/lib/`, sonst liefe die Kette bei jeder Datenänderung.
 * Außer der Oberfläche zählen genau die Dateien, die diese Jobs ausführen: die Werkzeuge von check:panel und check:ansichten, deren direkte Importe
 * (Liste `tools/pr-aussehen-pfade.txt`, Test `tools/pr-aussehen-pfade.test.mjs`), der Workflow und dieses Werkzeug selbst (sonst käme ein PR, der es auf `aussehen=0` umstellt, ohne Aussehen-Jobs durch).
 * `package.json` zählt nur, wenn die Oberfläche davon etwas hat (N-114; PR 6446 änderte nur `check:worker` und löste 19 Aussehen-Jobs aus): bei jeder Änderung außerhalb
 * von `scripts` und bei einem geänderten Skript, das ein Teil des Aussehen-Jobs (samt `npm run`-Ketten und pre/post-Hooks) aufruft, und bei jeder Änderung an den Install-Hooks `preinstall`, `install`, `postinstall`, `prepublish`, `prepare` (samt `preprepare`/`postprepare`), die `npm ci` im Job ausführt. Diese Skriptmenge liest das Werkzeug
 * zur Laufzeit aus dem Job `aussehen` von pr-pruefung.yml und aus package.json; im Zweifel (nicht lesbar, kaputtes JSON) zählt die Datei.
 * Aufruf (nur Node-Bordmittel, der Job hat kein `npm ci`): node tools/pr-aussehen-betroffen.mjs HEAD^1 HEAD >> "$GITHUB_OUTPUT"
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const PFADE = /^(web\/src\/|shared\/|web\/buehne\/|extension\/.*\.css$|\.github\/workflows\/pr-pruefung\.yml$|tools\/pr-aussehen-pfade\.txt$|tools\/pr-aussehen-betroffen\.mjs$|pipeline\/(?:build-share-pages|lib\/(?:titel-seite|termin-seite|ansicht-seiten|titel-verzeichnis|startseite))\.ts$)/
export const PAKET = 'package.json'
export const WORKFLOW = '.github/workflows/pr-pruefung.yml'
export const LISTE_DATEI = 'tools/pr-aussehen-pfade.txt'

/** Die Pfade der Liste (ohne Kommentar- und Leerzeilen) als Menge; sie gelten wörtlich, nie als Muster. */
export const listeAus = (text) => new Set(text.split('\n').filter((z) => z !== '' && !z.startsWith('#')))

/** Löst eine der geänderten Dateien die Aussehen-Jobs aus? `paketZaehlt` ist das Urteil über die `package.json` (`paketUrteil`); ohne Angabe zählt sie. */
export const betroffen = (dateien, liste, paketZaehlt = true) => dateien.some((d) => (d === PAKET ? paketZaehlt : PFADE.test(d) || liste.has(d)))

const NPM_LAUF = /\bnpm (?:run|run-script)\s+(?:-\S+\s+)*([\w:.-]+)|\bnpm (test|start|stop|restart)\b/g
const npmZiele = (text) => [...text.matchAll(NPM_LAUF)].map((m) => m[1] ?? m[2])

/** Zeilen des Jobs `aussehen` aus dem Workflowtext (bis zum nächsten Job auf Einrückung 2), ohne Kommentare; leer, wenn es ihn nicht gibt. */
export function aussehenZeilen(workflowText) {
  const zeilen = workflowText.split('\n')
  const start = zeilen.findIndex((z) => /^ {2}aussehen:\s*$/.test(z))
  if (start < 0) return []
  const ende = zeilen.findIndex((z, i) => i > start && /^ {2}\S/.test(z))
  return zeilen.slice(start + 1, ende < 0 ? undefined : ende).map((z) => z.replace(/\s#\s.*$/, ''))
}

/** Alle npm-Skripte, die der Job `aussehen` startet: seine `npm run`-Ziele, deren `npm run`-Aufrufe, dazu `pre<x>`/`post<x>`. Leer, wenn der Job keines nennt. */
export function aussehenSkripte(workflowText, scripts) {
  const menge = new Set()
  const offen = npmZiele(aussehenZeilen(workflowText).join('\n'))
  while (offen.length) {
    const name = offen.pop()
    if (menge.has(name)) continue
    menge.add(name)
    for (const hook of [`pre${name}`, `post${name}`]) if (typeof scripts[hook] === 'string') offen.push(hook)
    if (typeof scripts[name] === 'string') offen.push(...npmZiele(scripts[name]))
  }
  return menge
}

/**
 * Install-Hooks, die `npm ci` (über `.github/actions/kette-einrichten` in jedem Job, auch `aussehen`) selbst ausführt: `preinstall`, `install`, `postinstall`, `prepublish`,
 * `prepare` mit `preprepare`/`postprepare`. Jede Änderung daran (neu, geändert, entfernt) zählt für die Oberfläche, auch wenn kein `npm run` des Jobs sie nennt.
 */
export const INSTALL_HOOKS = ['preinstall', 'install', 'postinstall', 'prepublish', 'preprepare', 'prepare', 'postprepare']

/** Objektschlüssel in fester Reihenfolge, damit eine bloße Umsortierung nichts ändert. */
const kanonisch = (w) => (Array.isArray(w) ? w.map(kanonisch) : w && typeof w === 'object' ? Object.fromEntries(Object.keys(w).sort().map((k) => [k, kanonisch(w[k])])) : w)
const istObjekt = (w) => w !== null && typeof w === 'object' && !Array.isArray(w)

/**
 * Zählt die geänderte package.json für die Oberfläche? Ja bei jeder Änderung außerhalb von `scripts` und bei jedem geänderten, neuen oder entfernten Skript
 * aus der Menge des Aussehen-Jobs (Stand der Basis und des Kopfes). Im Zweifel (kein Objekt, kein `scripts`, leere Menge) ja.
 */
export function paketUrteil(altText, neuText, workflowText) {
  let alt, neu
  try {
    alt = JSON.parse(altText)
    neu = JSON.parse(neuText)
  } catch {
    return true
  }
  if (!istObjekt(alt) || !istObjekt(neu) || !istObjekt(alt.scripts) || !istObjekt(neu.scripts)) return true
  const { scripts: altSkripte, ...altRest } = alt
  const { scripts: neuSkripte, ...neuRest } = neu
  if (JSON.stringify(kanonisch(altRest)) !== JSON.stringify(kanonisch(neuRest))) return true
  const menge = new Set([...aussehenSkripte(workflowText, altSkripte), ...aussehenSkripte(workflowText, neuSkripte)])
  if (menge.size === 0) return true
  for (const hook of INSTALL_HOOKS) menge.add(hook)
  const namen = new Set([...Object.keys(altSkripte), ...Object.keys(neuSkripte)])
  return [...namen].some((n) => altSkripte[n] !== neuSkripte[n] && menge.has(n))
}

/** Urteil über die geänderte package.json aus Basis- und Kopfstand und dem Workflow; jeder Lesefehler heißt „zählt“ (kein stummer Weg zu „0“). */
function paketZaehltFuerAussehen(basis, kopf, ausfuehren, lies) {
  try {
    return paketUrteil(ausfuehren(['show', `${basis}:${PAKET}`]), ausfuehren(['show', `${kopf}:${PAKET}`]), lies(WORKFLOW))
  } catch (fehler) {
    console.error(`package.json: Stand nicht lesbar (${fehler.message}), sie zählt`)
    return true
  }
}

/** Zeile für `$GITHUB_OUTPUT`: immer `aussehen=1` oder `aussehen=0`, nie leer (der Sammeljob lässt nur bei „0“ übersprungene Aussehen-Jobs zu). */
export function ausgabe(basis, kopf, ausfuehren = (args) => execFileSync('git', args, { encoding: 'utf8', timeout: 30_000, windowsHide: true }), lies = (p) => readFileSync(p, 'utf8')) {
  const dateien = ausfuehren(['diff', '--name-only', basis, kopf]).split('\n').filter(Boolean)
  const paketZaehlt = !dateien.includes(PAKET) || paketZaehltFuerAussehen(basis, kopf, ausfuehren, lies)
  return `aussehen=${betroffen(dateien, listeAus(lies(LISTE_DATEI)), paketZaehlt) ? '1' : '0'}`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(ausgabe(process.argv[2] ?? 'HEAD^1', process.argv[3] ?? 'HEAD'))
}
