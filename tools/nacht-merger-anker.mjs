/**
 * Ankerprüfung des Nacht-Mergers gegen Basis+PR (Q7a, Nachtbericht 04.12.2026; Q8f, 05.12.2026): Der Merger läuft ohne git-Verlauf des PR (flacher Checkout
 * von main) und liest alles über die REST-Schnittstelle. Geprüft wird mit `ankerRot` aus `mutationsanker.mjs` genau das, was auch die PR-Vorprüfung prüft
 * (Listen des Diffs und Listen mit Ziel im Diff). Nur Node-Bordmittel.
 *
 * Stand „Basis + PR“, zwei Wege:
 *  1. Der Test-Merge von GitHub (`merge_commit_sha`), solange sein erster Elternteil die jetzige Basis ist.
 *  2. Sonst (Q8f): GitHub rechnet den Test-Merge nach einer Basisbewegung ohne PR-Ereignis nicht neu (gemessen 05.12.2026: 35 min nach der Bewegung noch
 *     der alte Elternteil, der Merger mergte seit 02:35 UTC nichts). Dann liest der Merger selbst die Überlagerung: Dateien, die der PR ändert, vom Kopf des PR,
 *     alle anderen von der Basis. Das ist genau der Merge-Stand, solange Basis und PR keine gemeinsame Datei ändern, die für die Anker zählt (eine
 *     Mutationsliste oder ein Ziel einer Liste); sonst „unklar“ (kein Merge, im Zweifel nichts tun). Ausnahme (Q9ad): eine gemeinsame Datei, die die
 *     `.gitattributes` der Basis mit `merge=union` führt (check-logic-liste.txt u. a.), ist ableitbar: Zeilen der Basis ohne die vom PR entfernten, plus die
 *     vom PR hinzugefügten (`unionStand`); fehlt der gemeinsame Vorfahr oder die Datei auf einer Seite, bleibt es „unklar“. Zweite Ausnahme (28.12.2026):
 *     sind es nur Mutantenlisten und belegt `beleg` (`zug-listen-stand.mjs`) genau diesen gemergten Stand, sind die Anker dort schon geprüft.
 *
 * Kosten: Das Verzeichnis `tools/mutationen` wird je PR einmal gelistet (ein Aufruf); der Inhalt einer Liste wird über ihre Blob-Kennung gelesen und im
 * `speicher` (je Lauf) behalten: zwei PRs teilen sich fast alle Listen, die erste Prüfung eines Laufs liest sie einmal. Die Überlagerung braucht je PR einen
 * Vergleich (Basis gegen PR-Kopf) mehr.
 *
 * Vorladen (N-357, 13.12.2026): Den Kaltstart zahlt sonst der erste geprüfte PR eines Laufs mit seiner Zeit: in sieben Läufen der Nacht 12./13.12. brauchte „anker“
 * des ersten PR 167 bis 253 s, die der übrigen 2 bis 12 s; bei 180 s Grenze je PR fiel der erste PR durch (Läufe 03:05 und 03:45 UTC ohne Merge). `listenVorladen`
 * liest alle Listen der Basis in den `speicher`, bevor die Zeit des PR läuft (`nacht-merger.mjs` bucht es als eigenen Schritt „kaltstart“ außerhalb der Grenze).
 *
 * Kaltstart (N-331): Der Merger läuft im Checkout von main, also liegen fast alle Listen der Basis schon auf der Platte. Eine Liste, deren Git-Blob-Kennung
 * (SHA-1 über „blob <Länge>“, ein Nullbyte und den Inhalt) der Kennung im Verzeichnis der Basis gleicht, ist byteweise dieselbe Datei und wird von der Platte
 * gelesen (`lokalLesen`), ohne Abruf; nur abweichende oder fehlende Listen gehen über die Schnittstelle. Das Ergebnis ist gleich, weil die Kennung den Inhalt festlegt.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ankerRot, istMutationsliste } from './mutationsanker.mjs'
import { gitLokal } from './pr-nachrechnen-zug.mjs'
import { unionPfade } from './union-pfade.mjs'

const LISTEN = 'tools/mutationen'
const ROH = 'Accept: application/vnd.github.raw'
const WURZEL = fileURLToPath(new URL('..', import.meta.url))
const istListe = (e) => e.type === 'file' && e.name.endsWith('.json')
/** Der Vergleich liefert höchstens 300 Dateien; ab dort ist die Liste möglicherweise abgeschnitten. */
export const VERGLEICH_GRENZE = 300

/** Git-Blob-Kennung eines Inhalts (Bytes): dieselbe, die GitHub im Verzeichnis einer Liste nennt. */
export function blobKennung(inhalt) {
  const bytes = Buffer.from(inhalt)
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
}

/** Text von `pfad` im Checkout, wenn dessen Blob-Kennung `kennung` gleicht, sonst null (Datei fehlt, anderer Stand, nicht lesbar). */
export function lokalLesen(pfad, kennung, wurzel = WURZEL) {
  try {
    const bytes = readFileSync(`${wurzel}${pfad}`)
    return blobKennung(bytes) === kennung ? bytes.toString('utf8') : null
  } catch (e) {
    if (e?.code !== 'ENOENT') console.warn(`nacht-merger-anker: ${pfad} nicht von der Platte lesbar (${e?.code ?? e}), Abruf über die Schnittstelle`)
    return null
  }
}

/** Stand zum PR: { sha } (Test-Merge gilt gegen die jetzige Basis), { basis } (Überlagerung nötig) oder { unklar }. */
function testMerge(gh, repo, nummer) {
  const pr = JSON.parse(gh(['api', `repos/${repo}/pulls/${nummer}`]))
  if (!pr.base?.ref) return { unklar: 'Basisname des PR fehlt' }
  const basis = gh(['api', `repos/${repo}/git/ref/heads/${pr.base.ref}`, '--jq', '.object.sha']).trim()
  const sha = pr.merge_commit_sha
  if (typeof sha === 'string' && sha !== '') {
    const elternteil = gh(['api', `repos/${repo}/commits/${sha}`, '--jq', '.parents[0].sha']).trim()
    if (elternteil === basis) return { sha }
  }
  return { basis }
}

/**
 * Text von `pfad` am Stand `ref` (404 = null: die Datei gibt es dort nicht), je Lauf im `speicher` gemerkt. Mit `kennung` (Blob einer Liste) wird der Blob
 * gelesen und unter der Kennung gemerkt, sonst der Pfad am Stand.
 */
function liesAm(gh, repo, pfad, ref, speicher, kennung, lokal = () => null) {
  const schluessel = kennung ?? `${ref}:${pfad}`
  if (speicher.has(schluessel)) return speicher.get(schluessel)
  let text = kennung !== undefined ? lokal(pfad, kennung) : null
  try {
    if (text === null) text = kennung !== undefined ? gh(['api', `repos/${repo}/git/blobs/${kennung}`, '-H', ROH]) : gh(['api', `repos/${repo}/contents/${pfad}?ref=${ref}`, '-H', ROH])
  } catch (e) {
    if (!/HTTP 404/.test(String(e.message))) throw e
    text = null
  }
  speicher.set(schluessel, text)
  return text
}

/**
 * Lesefunktion `lies(pfad)` und Listenverzeichnis `listen()` am Stand `{ basis, kopf, pfade }`: Pfade aus `pfade` vom `kopf`, alle anderen von `basis`
 * (beim Test-Merge sind beide gleich). Listen der Basis über ihre Blob-Kennung (gemerkt), alles andere über den Pfad; 404 = null (Datei gibt es dort nicht).
 */
function lieser(gh, repo, { basis, kopf, pfade }, speicher, lokal) {
  const eintraege = JSON.parse(gh(['api', `repos/${repo}/contents/${LISTEN}?ref=${basis}`])).filter(istListe)
  const blob = new Map(eintraege.map((e) => [e.path, e.sha]))
  const geaendert = new Set(pfade)
  const lies = (pfad) => {
    const vomKopf = geaendert.has(pfad)
    return liesAm(gh, repo, pfad, vomKopf ? kopf : basis, speicher, vomKopf ? undefined : blob.get(pfad), lokal)
  }
  return { lies, listen: () => [...blob.keys()] }
}

/**
 * Liest alle Listen der Basis `basisName` in den `speicher` (Blob-Kennung, wie `lieser`), damit die Ankerprüfung des ersten PR eines Laufs sie nicht mehr
 * einzeln holt. Rückgabe: Zahl der Listen. Ein Fehler wirft (der Aufrufer behandelt ihn: die Prüfung holt dann wie bisher).
 */
export function listenVorladen(gh, repo, basisName, speicher, lokal = lokalLesen) {
  const basis = gh(['api', `repos/${repo}/git/ref/heads/${basisName}`, '--jq', '.object.sha']).trim()
  const { lies, listen } = lieser(gh, repo, { basis, kopf: basis, pfade: [] }, speicher, lokal)
  const namen = listen()
  for (const n of namen) lies(n)
  return namen.length
}

/**
 * `ankerVorladen(pr)` der echten Welt: lädt die Listen der Basis des PR einmal je Lauf und Basis in den `speicher` (true = hat gearbeitet, sonst false). Ein Fehler
 * wirft nicht, sondern steht als Zeile im Protokoll (`zeile`); die Ankerprüfung holt die Listen dann selbst, und der Versuch wird nicht wiederholt.
 */
export function ankerVorlader(gh, repo, speicher, zeile, lokal = lokalLesen) {
  const vorgeladen = new Set()
  return (pr) => {
    if (!pr.basis || vorgeladen.has(pr.basis)) return false
    vorgeladen.add(pr.basis)
    try {
      listenVorladen(gh, repo, pr.basis, speicher, lokal)
    } catch (e) {
      zeile(`Vorladen der Mutationslisten für ${pr.basis} fehlgeschlagen (${String(e.message).split('\n')[0]}); die Ankerprüfung holt sie selbst`)
    }
    return true
  }
}

/**
 * Dateien, die die Basis `basis` (Commit) seit dem Vorfahr `vorfahr` geändert hat, über git im Checkout (Baum-Diff, ohne Umbenennungserkennung: beide Namen
 * zählen; vollständig, anders als der Vergleich der Schnittstelle mit seinen höchstens 300 Dateien, N-366). Im flachen Checkout werden beide Commits mit
 * Tiefe 1 geholt (das Repo ist öffentlich). `null` = nicht lesbar (dann bleibt es „unklar“).
 */
export function basisPfadeSeit(vorfahr, basis, git = gitLokal) {
  try {
    const flach = git(['rev-parse', '--is-shallow-repository']).trim() === 'true'
    git(['fetch', '--quiet', '--no-tags', ...(flach ? ['--depth=1'] : []), 'origin', vorfahr, basis])
    return git(['diff', '--name-only', '--no-renames', vorfahr, basis]).split('\n').filter((z) => z !== '')
  } catch (e) {
    console.warn(`nacht-merger-anker: Dateien der Basis seit ${vorfahr.slice(0, 9)} über git nicht lesbar (${String(e?.message ?? e).split('\n')[0]})`)
    return null
  }
}

/**
 * `{ dateien, mergeBasis }`: Dateien, die die Basis seit der Abzweigung des PR geändert hat (mit Umbenennungs-Ursprung), und der gemeinsame Vorfahr
 * (`undefined`, wenn die Antwort ihn nicht nennt); `null`, wenn die Liste nicht vollständig zu haben ist. Hat der Vergleich `VERGLEICH_GRENZE` oder mehr
 * Dateien (möglicherweise abgeschnitten, z. B. nach einem großen main-Merge in zug), wird nur der Vorfahr daraus genommen und die Dateiliste per git
 * aus dem Baum-Diff Vorfahr -> Basis gelesen (`basisPfadeSeit`); fehlt der Vorfahr oder scheitert git, gilt weiter „unklar“ (fail closed).
 */
function basisDateien(gh, repo, kopf, basis, git) {
  const vergleich = JSON.parse(gh(['api', `repos/${repo}/compare/${kopf}...${basis}`]))
  const dateien = vergleich.files ?? []
  const mergeBasis = vergleich.merge_base_commit?.sha
  if (dateien.length >= VERGLEICH_GRENZE) {
    const aus = typeof mergeBasis === 'string' && mergeBasis !== '' ? basisPfadeSeit(mergeBasis, basis, git) : null
    return aus === null ? null : { dateien: new Set(aus), mergeBasis }
  }
  return { dateien: new Set(dateien.flatMap((d) => [d.filename, d.previous_filename].filter(Boolean))), mergeBasis }
}

/** Gemeinsame Dateien von Basis und PR, die für die Anker zählen: eine Mutationsliste oder ein Pfad, den eine Liste der Basis nennt. */
function gemeinsamRelevant(gemeinsam, { lies, listen }) {
  const texte = gemeinsam.some((p) => !istMutationsliste(p)) ? listen().map((n) => lies(n) ?? '') : []
  return gemeinsam.filter((p) => istMutationsliste(p) || texte.some((t) => t.includes(p)))
}

/**
 * Merge-Stand einer `merge=union`-Datei: Zeilen der Basis ohne die, die der PR seit dem Vorfahr entfernt hat, danach die Zeilen, die der PR hinzugefügt hat
 * und die die Basis noch nicht hat. Die Reihenfolge ist bei diesen Listen ohne Bedeutung (tools/liste-pruefen.mjs); Leerzeilen zählen nicht.
 */
export function unionStand(basis, vorfahr, kopf) {
  const zeilen = (t) => t.split(/\r?\n/)
  const echt = (z) => z.trim() !== ''
  const alt = new Set(zeilen(vorfahr))
  const neu = new Set(zeilen(kopf))
  const jetzt = zeilen(basis).filter(echt)
  const dazu = [...neu].filter((z) => echt(z) && !alt.has(z) && !jetzt.includes(z))
  return [...jetzt.filter((z) => !(alt.has(z) && !neu.has(z))), ...dazu].join('\n') + '\n'
}

/**
 * Merge-Stände der gemeinsamen `merge=union`-Dateien `pfade`: { texte: Map } oder { unklar }. Unklar, wenn der gemeinsame Vorfahr fehlt oder die Datei
 * auf der Basis oder im PR nicht (mehr) da ist (Löschen gegen Ändern löst `union` nicht auf).
 */
function unionStaende(gh, repo, { basis, kopf, vorfahr }, pfade, speicher) {
  if (!vorfahr) return { unklar: 'der gemeinsame Vorfahr von Basis und PR fehlt im Vergleich' }
  const texte = new Map()
  for (const p of pfade) {
    const [b, k] = [liesAm(gh, repo, p, basis, speicher), liesAm(gh, repo, p, kopf, speicher)]
    if (b === null || k === null) return { unklar: `${p} fehlt auf der Basis oder im PR-Kopf` }
    texte.set(p, unionStand(b, liesAm(gh, repo, p, vorfahr, speicher) ?? '', k))
  }
  return { texte }
}

/** Ableitung ohne gültigen Test-Merge (siehe Kopfkommentar, Weg 2): { unklar, fehler } wie `ankerRotAmTestMerge`. */
function ueberlagert(gh, repo, pr, basis, { speicher, lokal, git, beleg }) {
  const aus = basisDateien(gh, repo, pr.kopf, basis, git)
  if (aus === null) return { unklar: `Vergleich Basis gegen PR-Kopf hat ${VERGLEICH_GRENZE} oder mehr Dateien, möglicherweise abgeschnitten`, fehler: [], dauerhaft: true }
  const stand = lieser(gh, repo, { basis, kopf: pr.kopf, pfade: pr.pfade }, speicher, lokal)
  const relevant = gemeinsamRelevant(pr.pfade.filter((p) => aus.dateien.has(p)), stand)
  const union = relevant.length > 0 ? unionPfade(liesAm(gh, repo, '.gitattributes', basis, speicher) ?? '', relevant) : []
  const unklar = relevant.filter((p) => !union.includes(p))
  if (unklar.length > 0 && beleg?.({ basis: aus.mergeBasis, kopf: pr.kopf, gemeinsam: unklar, spitze: basis }).frei === true) return { unklar: null, fehler: [] }
  if (unklar.length > 0) return { unklar: `Basis und PR ändern beide ${unklar.slice(0, 3).join(', ')}; der Merge-Stand ist hier nicht abgeleitet`, fehler: [] }
  const s = union.length > 0 ? unionStaende(gh, repo, { basis, kopf: pr.kopf, vorfahr: aus.mergeBasis }, union, speicher) : { texte: new Map() }
  if (s.unklar) return { unklar: `Basis und PR ändern beide ${union.slice(0, 3).join(', ')} (merge=union): ${s.unklar}`, fehler: [] }
  return { unklar: null, fehler: ankerRot(pr.pfade, (p) => (s.texte.has(p) ? s.texte.get(p) : stand.lies(p)), stand.listen) }
}

/**
 * `welt.ankerRot(pr)`: { unklar: null | Text, fehler: [Zeilen] }. `pr.pfade` sind die Dateien des PR (auch Umbenennungs-Ursprünge), `pr.kopf` sein Kopf.
 * `speicher` = Map, die der Aufrufer je Lauf hält (gleiche Blob-Kennung = gleicher Inhalt).
 */
export function ankerRotAmTestMerge(gh, repo, pr, speicher = new Map(), lokal = lokalLesen, git = gitLokal, beleg = null) {
  const t = testMerge(gh, repo, pr.nummer)
  if (t.unklar) return { unklar: t.unklar, fehler: [] }
  if (!t.sha) return ueberlagert(gh, repo, pr, t.basis, { speicher, lokal, git, beleg })
  const { lies, listen } = lieser(gh, repo, { basis: t.sha, kopf: t.sha, pfade: [] }, speicher, lokal)
  return { unklar: null, fehler: ankerRot(pr.pfade, lies, listen) }
}
