/**
 * Abhängigkeitsgraph über Quelldateien: welche Prüfung hängt (auch mittelbar) an welcher Datei? Gelesen wird nur Text, kein TypeScript-Paket: der
 * Nacht-Merger fragt ohne `npm ci` (`zug-tests.mjs`). Eine Kante entsteht aus
 *  - einem Import mit relativem Pfad oder Alias (`@shared/`, `@/`), `import()`, `require()`, `new URL('./x', …)`; reine Typ-Importe zählen nicht, sie sind zur Laufzeit weg;
 *  - nur in Prüfdateien und Shell-Skripten: einem Repo-Pfad außerhalb von Kommentaren (`'tools/x.sh'`: Prozesstests, Kopierlisten) und einem Dateinamen in
 *    Anführungszeichen, der neben der Datei liegt (`join(tools, 'x.mjs')`); in Shell-Skripten dazu die Nennungen aus `importgraph.mjs`. In Modulen stehen solche
 *    Pfade meist in Meldungen; mitgezählt hingen an fast jeder Datei über 100 Prüfungen (gemessen 22.12.2026).
 * Eine bloße Nennung einer anderen Testdatei (`*.test.*`) ist keine Kante: sie steht in Beispieldaten und Meldungen. Über sie hingen am 23.12.2026
 * `zug-fahrt` und `pr-vorpruefung-lauf` an Webseite und Worker. Importe zählen weiter.
 * Nicht gesehen: `data/`, `docs/`, `public/` (Bot-Läufe ändern sie ständig), Prüfungen, die einen Ordner durchgehen (`readdirSync('tools')`: Zähl-Ratschen),
 * und zusammengesetzte Namen. Dort bleibt es beim Lauf auf zug bzw. main.
 */
import { posix } from 'node:path'
import { direkteNachbarn } from './importgraph.mjs'

/** Endungen, deren Text gelesen wird; alles andere ist ein Blatt. */
export const istQuelle = (pfad) => /\.(?:[mc]?[jt]s|[jt]sx|sh)$/.test(pfad)

/** Prüfdatei dem Namen nach: nur dort (und in Shell-Skripten) zählen Pfade im Text. */
export const istPruefung = (pfad) => /(?:[.-]test\.\w+|\/check-[^/]+)$/.test(pfad)

const IMPORT = /(\bimport\s+type\b[^;'"`]*?)?(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire(?:\.resolve)?\s*\(\s*|\bnew\s+URL\s*\(\s*)['"`]((?:\.\.?|@shared|@)\/[^'"`\s]+)['"`]/g
const TYP_EXPORT = /\bexport\s+type\s*(?:\{[^}]*\}|\*)\s*from\s*['"][^'"]+['"]/g
const REPO_PFAD = /(?<![\w./@-])(?:tools|pipeline|shared|web|worker|extension|\.claude|\.github|weiche-vercel)\/[\w.@/-]*\w\.\w+/g
const NAME = /['"`/]([\w-][\w.-]*\.(?:[mc]?[jt]s|[jt]sx|sh))['"`]/g
const TESTDATEI = /[.-]test\.\w+$/
const ENDUNGEN = ['', '.ts', '.tsx', '.mts', '.mjs', '.js', '.cjs', '/index.ts', '/index.tsx']

/** Ohne Kommentarzeilen. Zeilenweise, damit `'web/**' + '/*.ts'` in einem String nichts verschluckt; ein übersehener Kommentar gibt höchstens eine Kante zu viel. */
export const ohneKommentarzeilen = (text) => text.replace(/^[ \t]*(?:\/\/|\/?\*|#(?!!)).*$/gm, '').replace(/[ \t]\/\/ .*$/gm, '')

/** Erste vorhandene Datei zu einem Importziel (Endung darf fehlen, `.js` darf `.ts` meinen) oder null. */
function aufloesen(ziel, gibtEs) {
  for (const e of ENDUNGEN) if (gibtEs(ziel + e)) return ziel + e
  const ts = ziel.replace(/\.([mc]?)js(x?)$/, '.$1ts$2')
  return ts !== ziel && gibtEs(ts) ? ts : null
}

function importZiel(von, spez) {
  if (spez.startsWith('@shared/')) return `shared/${spez.slice(8)}`
  if (spez.startsWith('@/')) return `web/src/${spez.slice(2)}`
  return posix.join(posix.dirname(von), spez)
}

/** Dateien, auf die `pfad` mit dem Inhalt `text` direkt verweist (nur solche, die `gibtEs(pfad)` kennt), als Set. */
export function verweise(pfad, text, gibtEs) {
  const ziele = new Set()
  const nimm = (z) => z !== null && z !== pfad && ziele.add(z)
  const ordner = posix.dirname(pfad)
  for (const m of text.replace(TYP_EXPORT, '').matchAll(IMPORT)) if (m[1] === undefined) nimm(aufloesen(importZiel(pfad, m[2]), gibtEs))
  if (!istPruefung(pfad) && !pfad.endsWith('.sh')) return ziele
  const code = ohneKommentarzeilen(text)
  const genannt = (z) => !TESTDATEI.test(z) && gibtEs(z) && nimm(z)
  for (const [ziel] of code.matchAll(REPO_PFAD)) genannt(ziel)
  for (const m of code.matchAll(NAME)) genannt(posix.join(ordner, m[1]))
  if (pfad.endsWith('.sh') && ordner === 'tools') for (const n of direkteNachbarn(posix.basename(pfad), text)) if (gibtEs(`tools/${n}`)) nimm(`tools/${n}`)
  return ziele
}

/** Rückwärtskanten: Datei -> Dateien, die auf sie verweisen. `texte` = Map Datei -> Inhalt (nur Quellen zählen), `alle` = Set aller Dateien des Stands. */
export function rueckwaerts(texte, alle) {
  const zurueck = new Map()
  const gibtEs = (p) => alle.has(p)
  for (const [von, text] of texte) {
    if (!istQuelle(von)) continue
    for (const nach of verweise(von, text, gibtEs)) {
      const liste = zurueck.get(nach)
      if (liste === undefined) zurueck.set(nach, [von])
      else liste.push(von)
    }
  }
  return zurueck
}

/** Alle Dateien, die (auch mittelbar) an einer aus `start` hängen, als Map Datei -> kürzester Abstand in Kanten (`start` selbst: 0). */
export function abhaengige(zurueck, start) {
  const abstand = new Map([...start].map((p) => [p, 0]))
  // Eine Map läuft in Einfügereihenfolge und nimmt neue Einträge mit: das ist die Breitensuche
  for (const [p, n] of abstand) for (const von of zurueck.get(p) ?? []) if (!abstand.has(von)) abstand.set(von, n + 1)
  return abstand
}
