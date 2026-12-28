/**
 * Überschneidet sich ein freigegebener PR mit zug nur in Mutantenlisten (`tools/mutationen/*.json`), braucht er keinen Nachzug, wenn der gemergte Stand
 * belegt in Ordnung ist (28.12.2026, Lauf 52235319140: 8480 nachgezogen, 8485 wartete, beide nur wegen `animationsfilme-anzeige.json`; in 72 Stunden 13 von 25
 * Nachzügen). Gerechnet wird der echte Merge-Baum, geprüft jede Liste, die der PR gegenüber zug ändert oder deren Quelle er ändert: Alles andere ist dort
 * byte-gleich mit zug. Die Regeln sind die der Kette (Anker, getroffene Stellen, Mutantennamen, `tests`-Einträge), hier nur am gemergten Stand gerufen.
 * Die getroffenen Stellen vergleicht sie mit beiden Seiten: mit zug wie die Kette, mit dem Kopf des PR, weil dessen neue Einträge zug noch nicht kennt.
 *
 * Nur ein belegtes „in Ordnung“ macht frei. Andere Datei, Konflikt, Befund, unlesbar: Nachzug wie vorher. Verzeichnisse der Wissensdateien gehören nicht
 * dazu: Beide Seiten hängen unten an, das ist für GitHub immer ein Konflikt (6 von 6 Fällen), und den löst nur ein Push in den Zweig (Union-Nachzug).
 */
import { ankerFehler, istMutationsliste, ohneTestsEintrag } from './mutationsanker.mjs'
import { VERRUTSCHT_PFAD, verrutschtJeListe, zeilenRatscheRot } from './mutationsanker-zeilen.mjs'
import { parseListeText } from './mutationslaeufer.mjs'
import { REGEL_GRENZE_PFAD, regelAbweichungenJeListe } from './mutantenname-regelzeile.mjs'
import { GRENZE_PFAD, abweichungenJeListe, namenRatscheRot } from './mutantenname-zeile.mjs'
import { prPfadeSeit } from './pr-nachrechnen-zug.mjs'
import { BEKANNT_PFAD, ratscheRot } from './ratsche-basis.mjs'
import { tempLauf } from './temp-lauf.mjs'
import { ZUG } from './zug-aktiv.mjs'
import { neueBuehne } from './zug-tests-buehne.mjs'

const LISTEN_ORDNER = 'tools/mutationen/'
const BEFUNDE_IM_TEXT = 3
const ersteZeile = (e) => String(e?.message ?? e).split('\n')[0]
const dateiname = (pfad) => pfad.slice(LISTEN_ORDNER.length)

const ohneTestsJeListe = (listen, lies) => Object.fromEntries(listen.map((l) => [dateiname(l), ohneTestsEintrag(lies(l)).length]))
/** Die vier Ratschen der Kette: Grenzdatei, Zählung je Liste (gegen den Stand davor), Urteil (Ist, Grenze am Stand, Grenze auf zug). */
const RATSCHEN = [
  [VERRUTSCHT_PFAD, verrutschtJeListe, zeilenRatscheRot],
  [GRENZE_PFAD, abweichungenJeListe, namenRatscheRot],
  [REGEL_GRENZE_PFAD, regelAbweichungenJeListe, namenRatscheRot],
  [BEKANNT_PFAD, ohneTestsJeListe, ratscheRot],
]

/** Überschneidung, für die der Beleg überhaupt in Frage kommt: mindestens eine Datei, nur Mutantenlisten. */
export const nurListen = (ueber) => Array.isArray(ueber) && ueber.length > 0 && ueber.every(istMutationsliste)

/** Quelldateien der Anker, aus dem Text gelesen: Eine kaputte Liste soll hier nicht werfen, die beurteilt `ankerFehler`. */
const quellenVon = (text) => [...text.matchAll(/"datei"\s*:\s*("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1]))

function jeName(text) {
  const zahl = new Map()
  for (const m of parseListeText(text ?? '[]')) if (m.name !== undefined) zahl.set(m.name, (zahl.get(m.name) ?? 0) + 1)
  return zahl
}

/** Namen, die in der gemergten Liste öfter stehen als auf jeder der beiden Seiten. Doppelte an sich gibt es auf zug in 62 Listen (28.12.2026). */
export function neuDoppelte(gemergt, zug, kopf) {
  const [a, b] = [jeName(zug), jeName(kopf)]
  return [...jeName(gemergt)].filter(([name, n]) => n > Math.max(a.get(name) ?? 0, b.get(name) ?? 0)).map(([name]) => name)
}

/** Befunde am gemergten Stand (leer = in Ordnung, dann mit der Zahl der geprüften Listen); wirft, wenn sich etwas nicht lesen lässt. */
function pruefeStand(buehne, { basis, kopf, spitze, gemeinsam }) {
  const { sha, konflikt } = buehne.zusammen(basis, spitze, kopf)
  if (konflikt !== undefined) return { befunde: [`Konflikt in ${konflikt.join(', ')}`] }
  const geaendert = buehne.verschieden(spitze, sha)
  const alle = buehne.pfadeUnter(sha, LISTEN_ORDNER).filter(istMutationsliste)
  const texte = buehne.inhalte(sha, alle)
  const listen = alle.filter((l) => geaendert.includes(l) || geaendert.some((p) => texte.get(l).includes(p)))
  const quellnamen = [...new Set(listen.flatMap((l) => quellenVon(texte.get(l))))]
  const quellen = buehne.inhalte(sha, quellnamen)
  const lies = (p) => texte.get(p) ?? quellen.get(p) ?? null
  /** Lesefunktion für eine der beiden Seiten; was dort gleich ist, wird nicht noch einmal gelesen. */
  const seite = (stand, anders) => {
    const dort = buehne.inhalte(stand, [...listen, ...quellnamen].filter((p) => anders.includes(p)))
    return (p) => (anders.includes(p) ? (dort.get(p) ?? null) : lies(p))
  }
  const befunde = listen.flatMap((l) => ankerFehler(l, texte.get(l), lies))
  // Eine kaputte Liste können die Zählungen nicht lesen
  if (befunde.length > 0) return { befunde }
  const [aufZug, amKopf] = [buehne.inhalte(spitze, gemeinsam), buehne.inhalte(kopf, gemeinsam)]
  const beide = gemeinsam.filter((p) => texte.has(p))
  for (const l of beide) befunde.push(...neuDoppelte(texte.get(l), aufZug.get(l), amKopf.get(l)).map((n) => `${dateiname(l)}: Name „${n}“ doppelt`))
  const pfade = RATSCHEN.map(([pfad]) => pfad)
  const [grenzen, grenzenZug] = [buehne.inhalte(sha, pfade), buehne.inhalte(spitze, pfade)]
  const liesZug = seite(spitze, geaendert)
  for (const [pfad, zaehle, urteile] of RATSCHEN) befunde.push(...urteile(zaehle(listen, lies, liesZug), JSON.parse(grenzen.get(pfad)), JSON.parse(grenzenZug.get(pfad))))
  if (befunde.length === 0) befunde.push(...zeilenRatscheRot(verrutschtJeListe(beide, lies, seite(kopf, buehne.verschieden(kopf, sha))), {}, null))
  return { befunde, anzahl: listen.length }
}

/**
 * Der Beleg als Funktion `({ basis, kopf, gemeinsam, spitze? }) -> { frei, text }`: `basis` = Merge-Basis, `gemeinsam` = Überschneidung, `spitze` = zug-Commit
 * (ohne: die geholte Spitze). Je Kopf und Spitze einmal gerechnet; rückt zug vor, gilt nichts weiter. `git(args)` läuft im Klon und wirft bei Fehlern.
 */
export function listenBeleg({ git, buehne = null }) {
  const gemerkt = new Map()
  let platz = buehne
  const rechne = (lage) => {
    // Holt den Kopf in den flachen Klon; das Tor „zug + PR“ findet ihn danach schon vor
    if (prPfadeSeit(lage.basis, lage.kopf, git) === null) throw new Error('Kopf des PR nicht lesbar')
    platz ??= neueBuehne({ git, ordner: tempLauf().ordner })
    const { befunde, anzahl } = pruefeStand(platz, lage)
    if (befunde.length === 0) return { frei: true, text: `${anzahl} Listen am gemergten Stand in Ordnung` }
    return { frei: false, text: `${befunde.length} Befunde am gemergten Stand: ${befunde.slice(0, BEFUNDE_IM_TEXT).join('; ')}` }
  }
  return (lage) => {
    if (!nurListen(lage.gemeinsam)) return { frei: false, text: 'nicht nur Mutantenlisten' }
    try {
      const spitze = lage.spitze ?? git(['rev-parse', `refs/remotes/origin/${ZUG}`]).trim()
      const schluessel = `${lage.kopf} ${spitze}`
      if (!gemerkt.has(schluessel)) gemerkt.set(schluessel, rechne({ ...lage, spitze }))
      return gemerkt.get(schluessel)
    } catch (e) {
      return { frei: false, text: `nicht feststellbar (${ersteZeile(e)})` }
    }
  }
}
