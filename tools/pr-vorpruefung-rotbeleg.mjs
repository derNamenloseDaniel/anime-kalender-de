/**
 * Teil der Vorprüfung (`pr-vorpruefung.mjs`), 22.12.2026: Beleg für neue Tests und neue Aufrufe. Auswertung der 215 Urteile „aendern“ seit dem 14.12.2026:
 * docs/wissen/betrieb/vorpruefung-haeufigste-auflagen-22-12-2026.md.
 *
 * Rot: Der Diff bringt neue oder erweiterte Tests und ändert ihren Prüfling, der PR-Text nennt aber weder „rot an der Basis“ noch einen Mutantenbeleg (Lehre 152).
 * Hinweis: Steht nur der Mutantenbeleg da, fehlt der Basislauf (für ganz neue Testdateien meldet das schon `neuerTestBasisHinweise`).
 * Hinweis: Eine bestehende Datei ruft einen neu importierten Namen auf, und keine Mutantenliste des Diffs hat dort einen Mutanten (Verdrahtung, häufigste Auflage).
 */
import { leseDiff } from './lib/diff-lesen.mjs'
import { pruefling } from './pr-vorpruefung-hinweise.mjs'

const TEST = /(?:\.test\.(?:mjs|cjs|js|ts|tsx)$|^pipeline\/check-[^/]+\.tsx?$|^\.claude\/hooks\/[^/]+-test\.mjs$)/
const CODE = /\.(?:mjs|cjs|js|ts|tsx)$/
const LISTE = /^tools\/mutationen\/.*\.json$/
const ZUSICHERUNG = /assert|pruefe|ok\(|gleich|erwarte|check\(|fall\(/i
/** Ab so vielen neuen Zusicherungs-Zeilen gilt ein bestehender Test als erweitert (eine Zeile ist meist ein nachgezogener Wert). */
const ERWEITERT_AB = 2

const STAND = String.raw`(?:basis\w*|zug|main|alte[nrsm]?|vorher|bisherige[nrsm]?|ohne)`
const ROT = String.raw`(?:rot|rote[nrsm]?|fehlschl\w*|schlägt fehl|exit 1|scheitert|bricht)`
const BASISBELEG = new RegExp(String.raw`\b${STAND}\b[^\n]{0,200}\b${ROT}\b|\b${ROT}\b[^\n]{0,200}\b${STAND}\b`, 'i')
const MUTANTENBELEG = /muta(?:nt|tion)[^\n]{0,200}\b(?:rot|gefangen|überlebt|überlebende)(?!\p{L})|(?<!\p{L})(?:rot|gefangen|überlebt|überlebende)\b[^\n]{0,200}muta(?:nt|tion)/iu

const ohneEndung = (p) => p.replace(CODE, '')
const eintraege = (nameStatus) => nameStatus.split('\n').map((z) => z.split('\t')).filter(([s, p]) => s && p)

/** Neue oder erweiterte Tests des Diffs, deren Prüfling (Import oder genannter Pfad) der Diff ebenfalls ändert. */
export function testsMitPruefling(nameStatus, diff, lies) {
  const dateien = leseDiff(diff)
  const alle = eintraege(nameStatus)
  const code = new Set(alle.filter(([, p]) => CODE.test(p) && !TEST.test(p)).map(([, p]) => ohneEndung(p)))
  const erweitert = (p) => (dateien.get(p)?.plus ?? []).filter((z) => ZUSICHERUNG.test(z)).length >= ERWEITERT_AB
  return alle
    .filter(([s, p]) => TEST.test(p) && (s === 'A' || (s === 'M' && erweitert(p))))
    .filter(([, p]) => pruefling(p, lies(p) ?? '').some((ziel) => code.has(ohneEndung(ziel))))
    .map(([status, pfad]) => ({ status, pfad }))
}

/** `{ rot, gelb }` zum Beleg der neuen Tests im PR-Text. */
export function rotBeleg({ nameStatus, diff, text, lies }) {
  if (BASISBELEG.test(text)) return { rot: [], gelb: [] }
  const tests = testsMitPruefling(nameStatus, diff, lies)
  if (MUTANTENBELEG.test(text)) {
    const alte = tests.filter((t) => t.status === 'M').map((t) => t.pfad)
    return { rot: [], gelb: alte.length ? [`Erweiterter Test ${alte.join(', ')}: nur Mutantenbeleg, kein Lauf gegen die Basis im PR-Text (Lehre 152); der Prüfer verlangt ihn meist nach.`] : [] }
  }
  if (!tests.length) return { rot: [], gelb: [] }
  const namen = tests.map((t) => t.pfad).join(', ')
  return {
    rot: [`Test ohne Beleg, dass er etwas fängt: ${namen}. Den Test gegen den alten Prüfling fahren (git show origin/zug:<prüfling> in eine Kopie) und die rote Zeile in den PR-Text schreiben („An der Basis rot: …“); bei reinem Umbau genügt „N Mutanten, alle rot“ (Lehre 152).`],
    gelb: [],
  }
}

/** Namen, die hinzugefügte Zeilen aus einer Repo-Datei importieren (ohne reine Typen). */
function neueImporte(zeilen) {
  return zeilen.flatMap((z) => {
    const m = /^\s*import\s*\{([^}]*)\}\s*from\s*['"]\.{1,2}\//.exec(z)
    return m ? m[1].split(',').map((n) => n.trim()).filter((n) => n && !n.startsWith('type ')).map((n) => n.split(/\s+as\s+/).pop()) : []
  })
}

/** Hinweise: bestehende Dateien mit neuem Aufruf eines neu importierten Namens, ohne neuen Mutanten in dieser Datei. */
export function verdrahtungHinweise({ nameStatus, diff }) {
  const dateien = leseDiff(diff)
  const alle = eintraege(nameStatus)
  const listen = alle.filter(([, p]) => LISTE.test(p)).map(([, p]) => (dateien.get(p)?.plus ?? []).join('\n')).join('\n')
  return alle
    .filter(([s, p]) => s === 'M' && CODE.test(p) && !TEST.test(p) && !listen.includes(`"${p}"`))
    .flatMap(([, p]) => {
      const zeilen = dateien.get(p)?.plus ?? []
      const gerufen = neueImporte(zeilen).filter((n) => zeilen.some((z) => z.includes(`${n}(`)))
      return gerufen.length ? [`Verdrahtung ${p}: neuer Aufruf ${gerufen.join(', ')} ohne Mutant in dieser Datei. Fällt der Aufruf weg, muss ein Test rot werden (Mutant „Aufruf weg“, Test über den echten Aufrufer).`] : []
    })
}
