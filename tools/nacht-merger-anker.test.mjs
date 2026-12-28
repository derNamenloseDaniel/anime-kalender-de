/**
 * Test zu tools/nacht-merger-anker.mjs (Ankerprüfung gegen den Test-Merge, Basis+PR) und zu den neuen Weltfunktionen `nachziehen` und `ankerRot`
 * in tools/nacht-merger-welt.mjs. Ersatz-`gh` als Funktion; die Antworten sind die, die GitHub liefert (REST-Formen von `pulls`, `commits`, `contents`).
 */
import { echteWelt } from './nacht-merger-welt.mjs'
import { ankerRotAmTestMerge, blobKennung, listenVorladen, lokalLesen, unionStand } from './nacht-merger-anker.mjs'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unionPfade } from './union-pfade.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(false)

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const NEU = 'f00dfeedf00dfeedf00dfeedf00dfeedf00dfeed'
const BASIS = 'b'.repeat(40)
const TESTMERGE = 'c'.repeat(40)
const VORFAHR = 'a'.repeat(40)
const liste = (datei, suche) => JSON.stringify([{ name: 'm', datei, suche, ersetze: 'X' }])
const LISTEN = { 'tools/mutationen/x.json': liste('a.ts', 'zwei'), 'tools/mutationen/y.json': liste('a.ts', 'verschwunden'), 'tools/mutationen/z.json': liste('b.ts', 'drei') }
const DATEIEN = { 'a.ts': 'eins zwei\n', 'b.ts': 'drei vier\n' }
const kennung = (pfad) => `blob-${pfad.split('/').pop()}`
/** Echte Git-Kennung des Inhalts (für Fälle, in denen die Platte die Liste liefern darf). */
const echteKennung = (pfad, listen) => blobKennung(listen[pfad])

/** Ersatz-gh über den Test-Merge `o.merge` (Standard TESTMERGE) auf Elternteil `o.eltern` (Standard BASIS); `aufrufe` sammelt jeden Aufruf. */
function ghAttrappe(o = {}) {
  const aufrufe = []
  const M = o.sha ?? TESTMERGE
  const K = o.kopf ?? KOPF
  const R = o.ref ?? M // Stand, von dem Verzeichnis und Dateien kommen (bei der Überlagerung die Basis)
  const gh = (args) => {
    const s = args.join(' ')
    aufrufe.push(s)
    if (s === 'api repos/o/r/pulls/7') return JSON.stringify({ merge_commit_sha: o.merge === undefined ? M : o.merge, base: o.base === undefined ? { ref: 'zug' } : o.base })
    if (s === `api repos/o/r/commits/${M} --jq .parents[0].sha`) return `${o.eltern ?? BASIS}\n`
    if (s.startsWith('api repos/o/r/git/ref/heads/zug ')) return `${BASIS}\n`
    if (s.startsWith(`api repos/o/r/contents/tools/mutationen?ref=${R}`) || s.startsWith(`api repos/o/r/contents/tools/mutationen?ref=${BASIS}`)) {
      // das Verzeichnis enthält auch Nicht-Listen (ein Unterordner, eine Markdown-Datei): sie dürfen nie als Liste gelesen werden
      const beiwerk = [{ type: 'dir', name: 'unter', path: 'tools/mutationen/unter', sha: 'blob-unter' }, { type: 'dir', name: 'ordner.json', path: 'tools/mutationen/ordner.json', sha: 'blob-ordner.json' }, { type: 'file', name: 'notiz.md', path: 'tools/mutationen/notiz.md', sha: 'blob-notiz.md' }]
      const listen = o.listen ?? LISTEN
      return JSON.stringify([...beiwerk, ...Object.keys(listen).map((pfad) => ({ type: 'file', name: pfad.split('/').pop(), path: pfad, sha: o.echt ? echteKennung(pfad, listen) : kennung(pfad) }))])
    }
    const blob = /^api repos\/o\/r\/git\/blobs\/(\S+) /.exec(s)
    if (blob) {
      const listen = o.listen ?? LISTEN
      const pfad = Object.keys(listen).find((p) => (o.echt ? echteKennung(p, listen) : kennung(p)) === blob[1])
      if (pfad === undefined) throw new Error(`HTTP 404: Not Found (Blob ${blob[1]})`)
      return listen[pfad]
    }
    if (s === `api repos/o/r/compare/${K}...${BASIS}`) return JSON.stringify({ files: o.vergleich ?? [], ...(o.ohneVorfahr ? {} : { merge_base_commit: { sha: VORFAHR } }) })
    const vorfahr = new RegExp(`^api repos/o/r/contents/(\\S+)\\?ref=${VORFAHR} `).exec(s)
    if (vorfahr) {
      const t = (o.dateienVorfahr ?? {})[vorfahr[1]]
      if (t === undefined) throw new Error(`HTTP 404: Not Found (${vorfahr[1]})`)
      return t
    }
    const vomKopf = new RegExp(`^api repos/o/r/contents/(\\S+)\\?ref=${K} `).exec(s)
    if (vomKopf) {
      const t = (o.dateienKopf ?? {})[vomKopf[1]]
      if (t === undefined) throw new Error(`HTTP 404: Not Found (${vomKopf[1]})`)
      return t
    }
    const datei = new RegExp(`^api repos/o/r/contents/(\\S+)\\?ref=${R} `).exec(s)
    if (datei) {
      if (o.datei500 === datei[1]) throw new Error('HTTP 500: Server Error')
      const text = (o.dateien ?? DATEIEN)[datei[1]]
      if (text === undefined) throw new Error(`HTTP 404: Not Found (${datei[1]})`)
      return text
    }
    throw new Error(`Ersatz-gh kennt den Aufruf nicht: ${s}`)
  }
  return { gh, aufrufe }
}
const pr = { nummer: 7, kopf: KOPF, pfade: ['a.ts'] }
const zaehle = (aufrufe, muster) => aufrufe.filter((a) => muster.test(a)).length

{
  const { gh, aufrufe } = ghAttrappe()
  const speicher = new Map()
  const r = ankerRotAmTestMerge(gh, 'o/r', pr, speicher)
  pruefe('Test-Merge: ein toter Anker (y.json) gegen Basis+PR, der lebende (x.json) und die unberührte Liste (z.json) bleiben still', r.unklar === null && r.fehler.length === 1 && r.fehler[0].includes('y.json') && r.fehler[0].includes('nicht gefunden'), JSON.stringify(r))
  pruefe('Test-Merge: gelesen wird am Test-Merge (commits/ und ref/heads/zug verglichen), a.ts einmal, b.ts nie (keine Liste mit Ziel b.ts im Diff nötig)', zaehle(aufrufe, /contents\/a\.ts\?ref=c{40}/) === 1 && zaehle(aufrufe, /contents\/b\.ts/) === 0, aufrufe)
  const vorher = zaehle(aufrufe, /git\/blobs\//)
  ankerRotAmTestMerge(gh, 'o/r', pr, speicher)
  pruefe('Speicher: die Listen werden je Lauf einmal gelesen (drei Blobs, zweite Prüfung liest keine neu)', vorher === 3 && zaehle(aufrufe, /git\/blobs\//) === 3, String(vorher))
}
// --- Test-Merge veraltet oder fehlt (Q8f): der Merger leitet Basis+PR selbst ab -------------------------------------------
const BEWEGT = { eltern: 'd'.repeat(40), ref: BASIS } // GitHub rechnet nach der Basisbewegung nicht neu: Elternteil alt, Basis neu
const TOT_ZWEI = { 'a.ts': 'eins drei\n' } // Kopf des PR: a.ts ohne „zwei“ und ohne „verschwunden“ -> x.json und y.json tot
{
  const { gh, aufrufe } = ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'neu1.md' }, { filename: 'neu2.md' }], dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'c.md'] })
  pruefe('Basis bewegt, Test-Merge alt: wird geprüft (nicht „unklar“); a.ts vom PR-Kopf, b.ts von der Basis: zwei tote Anker (x.json, y.json), z.json still', r.unklar === null && r.fehler.length === 2 && r.fehler.some((f) => f.includes('x.json')) && r.fehler.some((f) => f.includes('y.json')) && !r.fehler.some((f) => f.includes('z.json')), JSON.stringify(r))
  pruefe('Überlagerung: a.ts nur vom PR-Kopf gelesen (nie vom veralteten Test-Merge), Vergleich Basis gegen Kopf einmal', zaehle(aufrufe, /contents\/a\.ts\?ref=a1b2c3d4/) === 1 && zaehle(aufrufe, /contents\/a\.ts\?ref=[bc]/) === 0 && zaehle(aufrufe, /\/compare\//) === 1, aufrufe)
}
{
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'neu1.md' }, { filename: 'neu2.md' }], dateienKopf: { 'a.ts': 'eins zwei verschwunden\n' } })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'c.md'] })
  pruefe('Basis bewegt, Test-Merge alt, PR-Kopf hält beide Anker (zwei Wörter): sauber, kein „unklar“', r.unklar === null && r.fehler.length === 0, JSON.stringify(r))
}
{
  const { gh } = ghAttrappe({ merge: null, ref: BASIS, vergleich: [], dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Test-Merge fehlt (merge_commit_sha null): Überlagerung statt „unklar“, zwei tote Anker', r.unklar === null && r.fehler.length === 2, JSON.stringify(r))
}
{
  // Basis und PR ändern beide eine Datei, die für die Anker zählt (Ziel von Listen; eine Liste selbst): kein Merge-Stand ableitbar
  const ziel = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'a.ts' }, { filename: 'neu1.md' }], dateienKopf: TOT_ZWEI }).gh, 'o/r', pr)
  pruefe('Gemeinsame Zieldatei (a.ts) in Basis und PR: unklar mit Dateiname, nichts gemeldet', typeof ziel.unklar === 'string' && ziel.unklar.includes('a.ts') && ziel.fehler.length === 0, JSON.stringify(ziel))
  const umbenannt = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'a2.ts', previous_filename: 'a.ts' }], dateienKopf: TOT_ZWEI }).gh, 'o/r', pr)
  pruefe('Basis hat a.ts umbenannt (Ursprungsname zählt): unklar', typeof umbenannt.unklar === 'string' && umbenannt.unklar.includes('a.ts'))
  const liste = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'tools/mutationen/y.json' }], dateienKopf: { 'tools/mutationen/y.json': LISTEN['tools/mutationen/y.json'] } }).gh, 'o/r', { ...pr, pfade: ['tools/mutationen/y.json'] })
  pruefe('Gemeinsame Mutationsliste (y.json) in Basis und PR: unklar', typeof liste.unklar === 'string' && liste.unklar.includes('y.json'))
  // Belegt der gemergte Stand die Listen (`zug-listen-stand.mjs`), sind die Anker dort schon geprüft; gefragt wird mit der Spitze von jetzt
  const gefragt = []
  const mitBeleg = (frei) => ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'tools/mutationen/y.json' }], dateienKopf: { 'tools/mutationen/y.json': LISTEN['tools/mutationen/y.json'] } }).gh, 'o/r', { ...pr, pfade: ['tools/mutationen/y.json'] }, new Map(), undefined, undefined, (lage) => {
    gefragt.push(lage)
    return { frei }
  })
  pruefe('… mit Beleg: keine Befunde, kein „unklar“', JSON.stringify(mitBeleg(true)) === '{"unklar":null,"fehler":[]}')
  pruefe('… der Beleg bekommt Merge-Basis, Kopf, Listen und die jetzige Spitze', JSON.stringify(gefragt) === JSON.stringify([{ basis: VORFAHR, kopf: KOPF, gemeinsam: ['tools/mutationen/y.json'], spitze: BASIS }]), JSON.stringify(gefragt))
  pruefe('… abgelehnter Beleg: weiter unklar', mitBeleg(false).unklar === liste.unklar)
}
{
  // gemeinsame Datei, die keine Liste nennt (zwei Markdown-Dateien): zählt nicht, der Merge-Stand ist ableitbar
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'docs/eins.md' }, { filename: 'docs/zwei.md' }], dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'docs/eins.md', 'docs/zwei.md'] })
  pruefe('Gemeinsame Dateien ohne Bezug zu Listen (docs/eins.md, docs/zwei.md): kein „unklar“, die zwei toten Anker kommen', r.unklar === null && r.fehler.length === 2, JSON.stringify(r))
}
// --- gemeinsame Dateien mit merge=union: der Merge-Stand ist ableitbar (Q9ad) ----------------------------------------------
const ATTR = 'tools/u1.txt merge=union\ntools/u2.txt merge=union\ntools/n1.txt merge=text\n'
const ziel = (datei, suche) => ({ name: `${datei}:${suche}`, datei, suche, ersetze: 'X' })
const UNION_LISTEN = { 'tools/mutationen/u.json': JSON.stringify([ziel('tools/u1.txt', 'alpha'), ziel('tools/u1.txt', 'beta'), ziel('tools/u1.txt', 'gamma'), ziel('tools/u2.txt', 'delta')]) }
const NICHT_UNION_LISTEN = { 'tools/mutationen/n.json': JSON.stringify([ziel('tools/n1.txt', 'eins'), ziel('tools/n2.txt', 'zwei')]) }
const UNION_VORFAHR = { 'tools/u1.txt': 'alpha\n', 'tools/u2.txt': 'delta\n' }
const UNION_BASIS = { '.gitattributes': ATTR, 'tools/u1.txt': 'alpha\nbeta\n', 'tools/u2.txt': 'delta\nbasis2\n' }
const UNION_VERGLEICH = [{ filename: 'tools/u1.txt' }, { filename: 'tools/u2.txt' }]
const unionPr = { ...pr, pfade: ['tools/u1.txt', 'tools/u2.txt'] }
const unionLauf = (kopf, extra = {}) => ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, listen: UNION_LISTEN, vergleich: UNION_VERGLEICH, dateien: UNION_BASIS, dateienVorfahr: UNION_VORFAHR, dateienKopf: kopf, ...extra }).gh, 'o/r', unionPr)
{
  // Basis hängt beta an u1 und basis2 an u2, der PR gamma an u1 und omega an u2: alle Anker (alpha, beta, gamma, delta) leben im Merge-Stand
  const r = unionLauf({ 'tools/u1.txt': 'alpha\ngamma\n', 'tools/u2.txt': 'delta\nomega\n' })
  pruefe('Union-Dateien u1 und u2 in Basis und PR geändert: abgeleitet (nicht unklar), alle vier Anker leben (beta kommt von der Basis, gamma vom PR)', r.unklar === null && r.fehler.length === 0, JSON.stringify(r))
}
{
  // der PR entfernt alpha aus u1 und delta aus u2: im Merge-Stand fehlen sie, die Anker darauf sind tot (zwei Funde, beta und gamma leben)
  const r = unionLauf({ 'tools/u1.txt': 'gamma\n', 'tools/u2.txt': 'omega\n' })
  pruefe('Union-Dateien: der PR entfernt alpha (u1) und delta (u2): abgeleitet, genau zwei tote Anker', r.unklar === null && r.fehler.length === 2 && r.fehler.some((f) => f.includes('alpha')) && r.fehler.some((f) => f.includes('delta')), JSON.stringify(r))
}
{
  // Nicht-Union beidseitig: n1 (merge=text) und n2 (kein Eintrag) bleiben unklar, je einzeln und zusammen mit einer Union-Datei
  const basis = { '.gitattributes': ATTR, 'tools/n1.txt': 'eins\n', 'tools/n2.txt': 'zwei\n', 'tools/u1.txt': 'alpha\n' }
  const lauf = (pfade, vergleich) => ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, listen: { ...NICHT_UNION_LISTEN, ...UNION_LISTEN }, vergleich: vergleich.map((filename) => ({ filename })), dateien: basis, dateienVorfahr: basis, dateienKopf: { 'tools/n1.txt': 'eins\n', 'tools/n2.txt': 'zwei\n', 'tools/u1.txt': 'alpha\n' } }).gh, 'o/r', { ...pr, pfade })
  const a = lauf(['tools/n1.txt'], ['tools/n1.txt'])
  const b = lauf(['tools/n2.txt'], ['tools/n2.txt'])
  const c = lauf(['tools/u1.txt', 'tools/n2.txt'], ['tools/u1.txt', 'tools/n2.txt'])
  pruefe('Nicht-Union-Dateien beidseitig geändert (n1 mit merge=text, n2 ohne Eintrag): unklar mit Dateiname', typeof a.unklar === 'string' && a.unklar.includes('n1.txt') && typeof b.unklar === 'string' && b.unklar.includes('n2.txt') && a.fehler.length + b.fehler.length === 0, JSON.stringify([a, b]))
  pruefe('Union-Datei (u1) und Nicht-Union-Datei (n2) beidseitig: unklar nennt nur n2', typeof c.unklar === 'string' && c.unklar.includes('n2.txt') && !c.unklar.includes('u1.txt'), JSON.stringify(c))
}
{
  const kopf = { 'tools/u1.txt': 'alpha\ngamma\n', 'tools/u2.txt': 'delta\nomega\n' }
  const ohneVorfahr = unionLauf(kopf, { ohneVorfahr: true })
  const ohneAttribute = unionLauf(kopf, { dateien: { ...UNION_BASIS, '.gitattributes': 'tools/u3.txt merge=union\n' } })
  const geloescht = unionLauf({ 'tools/u2.txt': 'delta\n' })
  const basisGeloescht = unionLauf({ 'tools/u1.txt': 'alpha\ngamma\n', 'tools/u2.txt': 'delta\n' }, { dateien: { '.gitattributes': ATTR, 'tools/u2.txt': 'delta\n' } })
  pruefe('Union-Datei u1 auf der Basis gelöscht (404), im PR geändert: unklar', typeof basisGeloescht.unklar === 'string' && basisGeloescht.unklar.includes('tools/u1.txt') && basisGeloescht.fehler.length === 0, JSON.stringify(basisGeloescht))
  // beide Seiten legen die Datei neu an (kein Vorfahr-Text): union führt beide Seiten zusammen, beta (Basis) und gamma (PR) leben, alpha ebenso
  const beideNeu = unionLauf({ 'tools/u1.txt': 'alpha\ngamma\n', 'tools/u2.txt': 'delta\n' }, { dateienVorfahr: {} })
  pruefe('Union-Datei auf beiden Seiten neu angelegt (Vorfahr ohne Datei): abgeleitet, alle Anker leben', beideNeu.unklar === null && beideNeu.fehler.length === 0, JSON.stringify(beideNeu))
  // ohne gemeinsame Datei braucht der Merger den Vorfahr nicht
  const ohneGemeinsam = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, ohneVorfahr: true, listen: UNION_LISTEN, dateien: UNION_BASIS, dateienKopf: { 'tools/u1.txt': 'alpha\nbeta\ngamma\n', 'tools/u2.txt': 'delta\n' } }).gh, 'o/r', unionPr)
  pruefe('Keine gemeinsame Datei und kein Vorfahr im Vergleich: kein „unklar“, die Anker werden am Kopf des PR geprüft', ohneGemeinsam.unklar === null && ohneGemeinsam.fehler.length === 0, JSON.stringify(ohneGemeinsam))
  pruefe('Union-Datei ohne Vorfahr im Vergleich: unklar (u1), nichts gemeldet', typeof ohneVorfahr.unklar === 'string' && ohneVorfahr.unklar.includes('tools/u1.txt') && ohneVorfahr.fehler.length === 0, JSON.stringify(ohneVorfahr))
  pruefe('Basis ohne merge=union für u1/u2 in .gitattributes: wie bisher unklar', typeof ohneAttribute.unklar === 'string' && ohneAttribute.unklar.includes('tools/u1.txt'), JSON.stringify(ohneAttribute))
  pruefe('Union-Datei u1 im PR-Kopf gelöscht (404): unklar, Löschen gegen Ändern löst union nicht auf', typeof geloescht.unklar === 'string' && geloescht.unklar.includes('tools/u1.txt') && geloescht.fehler.length === 0, JSON.stringify(geloescht))
}
{
  const attr = 'tools/u1.txt merge=union\ntools/u2.txt merge=union\ntools/u2.txt -merge\ntools/*.txt merge=union\n'
  const r = unionPfade(attr, ['tools/u1.txt', 'tools/u2.txt', 'tools/u3.txt'])
  pruefe('unionPfade: nur ganze Pfade mit letztem Wort merge=union (u1); u2 durch -merge aufgehoben, u3 nur über Platzhalter: nicht union', r.length === 1 && r[0] === 'tools/u1.txt', JSON.stringify(r))
  pruefe('unionPfade: ohne Attributtext oder mit merge=text keine Union', unionPfade('', ['a']).length === 0 && unionPfade('a merge=text\n', ['a']).length === 0)
  pruefe('unionStand: Basis-Zeilen minus Entferntes des PR, plus Hinzugefügtes des PR, Zeilen einmal', unionStand('a\nb\nc\n', 'a\nb\n', 'a\nd\n') === 'a\nc\nd\n' && unionStand('a\nb\nx\n', 'a\nb\n', 'a\nb\nx\n') === 'a\nb\nx\n' && unionStand('a\n', 'a\nb\n', 'a\nb\nz\n') === 'a\nz\n', unionStand('a\nb\nc\n', 'a\nb\n', 'a\nd\n'))
}
{
  const viele = Array.from({ length: 300 }, (_, i) => ({ filename: `f${i}.md` }))
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr, new Map(), undefined, () => { throw new Error('git nicht erreichbar') })
  const knapp = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele.slice(1), dateienKopf: TOT_ZWEI }).gh, 'o/r', pr, new Map(), undefined, () => { throw new Error('git nicht erreichbar') })
  pruefe('Vergleich mit 300 Dateien, git nicht lesbar: unklar; mit 299 wird geprüft', typeof r.unklar === 'string' && r.fehler.length === 0 && knapp.unklar === null && knapp.fehler.length === 2, JSON.stringify([r.unklar, knapp.unklar]))
  // N-149: ein abgeschnittener Vergleich ändert sich durch Warten nicht: der Merger wiederholt die Frage nicht (`ankerTor`); ein anderes „unklar“ (Test-Merge) schon
  pruefe('Vergleich mit 300 Dateien: dauerhaft (nicht durch Warten lösbar)', r.dauerhaft === true && knapp.dauerhaft === undefined)
  const ziel = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: [{ filename: 'a.ts' }, { filename: 'neu1.md' }], dateienKopf: TOT_ZWEI }).gh, 'o/r', pr)
  pruefe('„unklar“ wegen gemeinsamer Datei ist nicht als dauerhaft gekennzeichnet', typeof ziel.unklar === 'string' && ziel.dauerhaft === undefined, JSON.stringify(ziel))
}
{
  // N-366: Vergleich mit 300 oder mehr Dateien (nach einem großen main-Merge in zug): Dateiliste der Basis aus git (Baum-Diff Vorfahr -> Basis), vollständig.
  const viele = Array.from({ length: 300 }, (_, i) => ({ filename: `f${i}.md` }))
  const GIT_DATEIEN = Array.from({ length: 450 }, (_, i) => `g${i}.md`).join('\n') + '\n'
  /** Ersatz-git: meldet die Dateien der Basis; `aufrufe` sammelt jeden Aufruf. */
  const gitAttrappe = (diffText, o = {}) => {
    const aufrufe = []
    const git = (args) => {
      aufrufe.push(args.join(' '))
      if (o.wirft) throw new Error('git fetch Exit 128: nicht erreichbar')
      if (args[0] === 'rev-parse') return `${o.flach ?? 'true'}\n`
      if (args[0] === 'fetch') return ''
      if (args[0] === 'diff') return diffText
      throw new Error(`Ersatz-git kennt den Aufruf nicht: ${args.join(' ')}`)
    }
    return { git, aufrufe }
  }
  // zwei PRs hinter zug mit 300+ Dateien im Vergleich, zwei normale
  const gross = [{ ...pr, pfade: ['a.ts'] }, { ...pr, pfade: ['a.ts', 'c.md'] }]
  for (const p of gross) {
    const g = gitAttrappe(GIT_DATEIEN)
    const r = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI }).gh, 'o/r', p, new Map(), undefined, g.git)
    pruefe(`N-366 großer Vergleich (${p.pfade.length} PR-Dateien): geprüft statt „unklar“, die zwei toten Anker kommen`, r.unklar === null && r.fehler.length === 2 && r.dauerhaft === undefined, JSON.stringify(r))
    pruefe('N-366 git: beide Commits mit Tiefe 1 geholt, Diff Vorfahr -> Basis ohne Umbenennungserkennung', g.aufrufe.includes(`fetch --quiet --no-tags --depth=1 origin ${VORFAHR} ${BASIS}`) && g.aufrufe.includes(`diff --name-only --no-renames ${VORFAHR} ${BASIS}`), g.aufrufe.join(' | '))
  }
  const normal = [{ ...pr }, { ...pr, pfade: ['a.ts', 'c.md'] }]
  for (const p of normal) {
    const g = gitAttrappe(GIT_DATEIEN)
    const r = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele.slice(1), dateienKopf: TOT_ZWEI }).gh, 'o/r', p, new Map(), undefined, g.git)
    pruefe('N-366 normaler Vergleich (299 Dateien): wie bisher aus dem Vergleich, git wird nicht gefragt', r.unklar === null && r.fehler.length === 2 && g.aufrufe.length === 0, g.aufrufe.join(' | '))
  }
  // fail closed: gemeinsame Zieldatei steht in der git-Liste, der PR ändert sie auch
  const gemeinsam = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI }).gh, 'o/r', pr, new Map(), undefined, gitAttrappe(`${GIT_DATEIEN}a.ts\n`).git)
  pruefe('N-366 Zieldatei a.ts steht in der git-Liste der Basis und im PR: unklar (nicht dauerhaft), nichts gemeldet', typeof gemeinsam.unklar === 'string' && gemeinsam.unklar.includes('a.ts') && gemeinsam.fehler.length === 0 && gemeinsam.dauerhaft === undefined, JSON.stringify(gemeinsam))
  const umbenennung = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI }).gh, 'o/r', pr, new Map(), undefined, gitAttrappe(`${GIT_DATEIEN}a.ts\nb2.ts\n`).git)
  pruefe('N-366 git-Liste mit Ursprungsname (a.ts bei Umbenennung): unklar', typeof umbenennung.unklar === 'string' && umbenennung.unklar.includes('a.ts'))
  const kaputt = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI }).gh, 'o/r', pr, new Map(), undefined, gitAttrappe('', { wirft: true }).git)
  pruefe('N-366 git scheitert: weiter „unklar“, dauerhaft (fail closed)', typeof kaputt.unklar === 'string' && /300 oder mehr Dateien/.test(kaputt.unklar) && kaputt.dauerhaft === true && kaputt.fehler.length === 0, JSON.stringify(kaputt))
  const gV = gitAttrappe(GIT_DATEIEN)
  const ohneVorfahr = ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, ohneVorfahr: true, vergleich: viele, dateienKopf: TOT_ZWEI }).gh, 'o/r', pr, new Map(), undefined, gV.git)
  pruefe('N-366 Vorfahr fehlt in der Antwort: unklar, dauerhaft, git wird nicht gefragt', typeof ohneVorfahr.unklar === 'string' && ohneVorfahr.dauerhaft === true && gV.aufrufe.length === 0)
  // die echte Welt reicht ihr git an die Prüfung weiter (Mutant: Welt lässt es weg -> Vorgabe gitLokal, hier unerreichbar)
  const gW = gitAttrappe(GIT_DATEIEN)
  const welt = echteWelt({ gh: ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI }).gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true, git: gW.git })
  const rW = welt.ankerRot(pr)
  pruefe('N-366 Welt: ankerRot nutzt das git der Welt, großer Vergleich wird geprüft (zwei tote Anker)', rW.unklar === null && rW.fehler.length === 2 && gW.aufrufe.length === 3, JSON.stringify(rW) + gW.aufrufe.join(' | '))
  const g2 = gitAttrappe(GIT_DATEIEN, { flach: 'false' })
  ankerRotAmTestMerge(ghAttrappe({ ...BEWEGT, vergleich: viele, dateienKopf: TOT_ZWEI }).gh, 'o/r', pr, new Map(), undefined, g2.git)
  pruefe('N-366 vollständiger Klon: ohne --depth geholt', g2.aufrufe.includes(`fetch --quiet --no-tags origin ${VORFAHR} ${BASIS}`), g2.aufrufe.join(' | '))
}
{
  // Der PR löscht eine Liste der Basis (y.json: 404 am Kopf) und legt eine neue mit totem Anker an: nur die neue wird gemeldet
  const neu = liste('a.ts', 'fehlt-ganz')
  const { gh } = ghAttrappe({ ...BEWEGT, dateienKopf: { 'a.ts': 'eins zwei\n', 'tools/mutationen/neu.json': neu } })
  const r = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['a.ts', 'tools/mutationen/y.json', 'tools/mutationen/neu.json'] })
  pruefe('Überlagerung: gelöschte Liste (y.json) schweigt, neue Liste (neu.json) mit totem Anker wird gefunden, x.json lebt', r.unklar === null && r.fehler.length === 1 && r.fehler[0].includes('neu.json'), JSON.stringify(r))
}
{
  const { gh } = ghAttrappe({ ...BEWEGT, vergleich: [], dateienKopf: {} })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Überlagerung: Datei am PR-Kopf gelöscht (404): die Listen mit Ziel melden „fehlt“ (zwei)', r.fehler.length === 2 && r.fehler.every((f) => f.includes('a.ts fehlt')), JSON.stringify(r))
}
{
  const { gh, aufrufe } = ghAttrappe({ base: null })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Antwort ohne Basisnamen: unklar, es wird weder die Basis noch eine Datei gelesen', typeof r.unklar === 'string' && zaehle(aufrufe, /git\/ref|contents|blobs/) === 0, JSON.stringify(r))
}
{
  // Zwei Test-Merges (zwei PR) teilen den Speicher des Laufs: gleiche Datei, anderer Test-Merge, anderer Inhalt -> anderer Befund
  const speicher = new Map()
  const alt = ghAttrappe({ sha: TESTMERGE, dateien: { 'a.ts': 'eins zwei\n', 'b.ts': 'drei\n' } })
  const neu = ghAttrappe({ sha: 'e'.repeat(40), dateien: { 'a.ts': 'eins zwei verschwunden\n', 'b.ts': 'drei\n' } })
  const ersterBefund = ankerRotAmTestMerge(alt.gh, 'o/r', pr, speicher).fehler.length
  const zweiterBefund = ankerRotAmTestMerge(neu.gh, 'o/r', pr, speicher).fehler.length
  pruefe('Speicher: Dateien gelten je Test-Merge (alt 1 toter Anker in y.json, neu 0, weil a.ts dort das Wort enthält)', ersterBefund === 1 && zweiterBefund === 0, `${ersterBefund} ${zweiterBefund}`)
}
{
  const { gh } = ghAttrappe({ dateien: { 'b.ts': 'drei vier\n' } })
  const r = ankerRotAmTestMerge(gh, 'o/r', pr)
  pruefe('Datei am Test-Merge gelöscht (404): die Listen mit Ziel melden „fehlt“', r.fehler.length === 2 && r.fehler.every((f) => f.includes('a.ts fehlt')), JSON.stringify(r))
}
{
  const { gh } = ghAttrappe({ datei500: 'a.ts' })
  let msg = ''
  try {
    ankerRotAmTestMerge(gh, 'o/r', pr)
  } catch (e) {
    msg = e.message
  }
  pruefe('anderer Lesefehler als 404 wird weitergereicht (nie als „Datei fehlt“ gelesen)', msg === 'HTTP 500: Server Error', msg)
}
{
  const nur = { 'tools/mutationen/y.json': LISTEN['tools/mutationen/y.json'] }
  const { gh } = ghAttrappe({ listen: nur })
  const r = ankerRotAmTestMerge(gh, 'o/r', { nummer: 7, pfade: ['tools/mutationen/y.json'] })
  pruefe('Liste im Diff des PR: wird geprüft, auch ohne dass ihre Zieldatei im Diff steht', r.fehler.length === 1 && r.fehler[0].includes('y.json'), JSON.stringify(r))
}

{
  // Zwei PR mit derselben Datei a.ts, aber verschiedenem Kopf, teilen den Speicher des Laufs: jeder sieht seinen eigenen Inhalt
  const KOPF2 = '9'.repeat(40)
  const speicher = new Map()
  const eins = ghAttrappe({ ...BEWEGT, dateienKopf: TOT_ZWEI })
  const zwei = ghAttrappe({ ...BEWEGT, kopf: KOPF2, dateienKopf: { 'a.ts': 'eins zwei verschwunden\n' } })
  const a = ankerRotAmTestMerge(eins.gh, 'o/r', pr, speicher).fehler.length
  const b = ankerRotAmTestMerge(zwei.gh, 'o/r', { ...pr, kopf: KOPF2 }, speicher).fehler.length
  pruefe('Überlagerung: Speicher gilt je PR-Kopf (PR 1 zwei tote Anker, PR 2 mit anderem Kopf keiner)', a === 2 && b === 0, `${a} ${b}`)
}

// --- echteWelt: nachziehen und ankerRot ---------------------------------------------------------------------------------
{
  const aufrufe = []
  const gh = (args) => {
    const s = args.join(' ')
    aufrufe.push(s)
    if (s === `api -X PUT repos/{owner}/{repo}/pulls/7/update-branch -f expected_head_sha=${KOPF}`) return ''
    if (s === 'api repos/{owner}/{repo}/pulls/7 --jq .head.sha') return `${NEU}\n`
    throw new Error(`Ersatz-gh kennt den Aufruf nicht: ${s}`)
  }
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  pruefe('echteWelt.nachziehen: PUT update-branch mit dem erwarteten Kopf, Rückgabe ist der neue Kopf', w.nachziehen(7, KOPF) === NEU && aufrufe.length === 2, aufrufe.join(' | '))
}
{
  // GitHub braucht einen Moment: der Kopf ist beim ersten Lesen noch der alte, die Welt wartet (echter `schlafe`) und liest erneut
  const koepfe = [KOPF, NEU]
  const gh = (args) => {
    const s = args.join(' ')
    if (s.startsWith('api -X PUT')) return ''
    if (s === 'api repos/{owner}/{repo}/pulls/7 --jq .head.sha') return `${koepfe.shift()}\n`
    throw new Error(`Ersatz-gh kennt den Aufruf nicht: ${s}`)
  }
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  const neu = w.nachziehen(7, KOPF)
  pruefe('echteWelt.nachziehen: alter Kopf beim ersten Lesen: die Welt wartet (echter Schlaf) und liefert danach den neuen Kopf', neu === NEU && koepfe.length === 0, String(neu))
}
{
  const gh = () => {
    throw new Error('HTTP 422: merge conflict between base and head')
  }
  const meldungen = []
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: (t) => meldungen.push(t), zugAktiv: () => true })
  pruefe('echteWelt.nachziehen: 4xx-Abweisung: null und eine Zeile im Protokoll', w.nachziehen(7, KOPF) === null && meldungen.length === 1 && meldungen[0].includes('update-branch abgewiesen'), meldungen.join('|'))
}
{
  const { gh, aufrufe } = ghAttrappe()
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  const r1 = w.ankerRot(pr)
  const r2 = w.ankerRot(pr)
  pruefe('echteWelt.ankerRot: Befund wie das Modul, der Blob-Speicher gilt für die ganze Welt (Lauf)', r1.fehler.length === 1 && r2.fehler.length === 1 && zaehle(aufrufe, /git\/blobs\//) === 3, aufrufe.join(' | '))
}

// --- Kaltstart (N-331): Listen mit gleicher Blob-Kennung kommen von der Platte, nur der Rest über die Schnittstelle ----------
pruefe('blobKennung: Werte von git hash-object („hallo“, leer, Umlaute zählen als Bytes)', blobKennung('hallo\n') === '4cf5aa5f9a644263dbe3d6e78bcbef45487a802c' && blobKennung('') === 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391' && blobKennung('Grüße\n') === '05bb5b40eaf6cd35f14fb829a0a85d61c8875418')
{
  const wurzel = mkdtempSync(join(tmpdir(), 'n331-test-'))
  try {
    mkdirSync(join(wurzel, 'tools/mutationen'), { recursive: true })
    writeFileSync(join(wurzel, 'tools/mutationen/x.json'), LISTEN['tools/mutationen/x.json'])
    const f = `${wurzel}/`
    const k = echteKennung('tools/mutationen/x.json', LISTEN)
    pruefe('lokalLesen: gleiche Kennung = Text der Platte', lokalLesen('tools/mutationen/x.json', k, f) === LISTEN['tools/mutationen/x.json'])
    pruefe('lokalLesen: andere Kennung (Platte hat einen anderen Stand) = null', lokalLesen('tools/mutationen/x.json', 'e'.repeat(40), f) === null)
    pruefe('lokalLesen: Datei fehlt auf der Platte = null', lokalLesen('tools/mutationen/fehlt.json', k, f) === null)
    // Ende zu Ende mit echten Kennungen: x.json und z.json auf der Platte (gleicher Stand), y.json mit altem Inhalt (anderer Stand)
    writeFileSync(join(wurzel, 'tools/mutationen/z.json'), LISTEN['tools/mutationen/z.json'])
    writeFileSync(join(wurzel, 'tools/mutationen/y.json'), liste('a.ts', 'uralt'))
    const lokal = (p, kn) => lokalLesen(p, kn, f)
    const ohne = ghAttrappe({ echt: true })
    const mit = ghAttrappe({ echt: true })
    const rOhne = ankerRotAmTestMerge(ohne.gh, 'o/r', pr, new Map(), () => null)
    const rMit = ankerRotAmTestMerge(mit.gh, 'o/r', pr, new Map(), lokal)
    pruefe('Kaltstart: ohne Platte drei Blob-Abrufe, mit Platte einer (nur y.json, dessen Stand abweicht)', zaehle(ohne.aufrufe, /git\/blobs\//) === 3 && zaehle(mit.aufrufe, /git\/blobs\//) === 1, `${zaehle(ohne.aufrufe, /git\/blobs\//)} / ${zaehle(mit.aufrufe, /git\/blobs\//)}`)
    pruefe('Kaltstart: gleiches Ergebnis mit und ohne Platte, y.json zählt mit dem Stand der Schnittstelle (Anker „verschwunden“ tot), nicht mit dem der Platte', JSON.stringify(rMit) === JSON.stringify(rOhne) && rMit.fehler.length === 1 && rMit.fehler[0].includes('y.json') && rMit.fehler[0].includes('nicht gefunden'), JSON.stringify(rMit))
    // Lesefehler außer „fehlt“ (N-340): ein Verzeichnis statt der Datei (EISDIR) = null, Warnung auf stderr, der Blob kommt über die Schnittstelle; „fehlt“ warnt nicht
    const warnungen = []
    const warnAlt = console.warn
    console.warn = (...a) => warnungen.push(a.join(' '))
    try {
      pruefe('lokalLesen: Datei fehlt (ENOENT) = null ohne Warnung', lokalLesen('tools/mutationen/fehlt.json', k, f) === null && warnungen.length === 0, warnungen.join(' | '))
      mkdirSync(join(wurzel, 'tools/mutationen/verz.json'))
      pruefe('lokalLesen: Verzeichnis statt Datei (EISDIR) = null mit einer Warnung, die Pfad und Fehlercode nennt', lokalLesen('tools/mutationen/verz.json', k, f) === null && warnungen.length === 1 && warnungen[0].includes('verz.json') && warnungen[0].includes('EISDIR'), warnungen.join(' | '))
      warnungen.length = 0
      rmSync(join(wurzel, 'tools/mutationen/y.json'))
      mkdirSync(join(wurzel, 'tools/mutationen/y.json'))
      const kaputt = ghAttrappe({ echt: true })
      const rKaputt = ankerRotAmTestMerge(kaputt.gh, 'o/r', pr, new Map(), lokal)
      pruefe('Lesefehler der Platte: y.json (Verzeichnis) geht über die Schnittstelle (ein Blob-Abruf), eine Warnung, derselbe Befund wie ohne Platte', zaehle(kaputt.aufrufe, /git\/blobs\//) === 1 && warnungen.length === 1 && warnungen[0].includes('y.json') && JSON.stringify(rKaputt) === JSON.stringify(rOhne), `${zaehle(kaputt.aufrufe, /git\/blobs\//)} / ${warnungen.join(' | ')}`)
    } finally {
      console.warn = warnAlt
    }
    rmSync(join(wurzel, 'tools/mutationen/y.json'), { recursive: true })
    const alles = ghAttrappe({ echt: true })
    writeFileSync(join(wurzel, 'tools/mutationen/y.json'), LISTEN['tools/mutationen/y.json'])
    const rAlles = ankerRotAmTestMerge(alles.gh, 'o/r', pr, new Map(), lokal)
    pruefe('Kaltstart: stimmen alle Listen, kein einziger Blob-Abruf und derselbe Befund', zaehle(alles.aufrufe, /git\/blobs\//) === 0 && JSON.stringify(rAlles) === JSON.stringify(rOhne), String(zaehle(alles.aufrufe, /git\/blobs\//)))
    // Standard ohne `lokal`: der Checkout, in dem das Modul liegt (hier eine echte Liste dieses Repos, dessen Stand die Platte hat)
    const echtPfad = 'tools/mutationen/nacht-merger-zeit.json'
    const echtText = readFileSync(new URL(`../${echtPfad}`, import.meta.url), 'utf8')
    const standard = ghAttrappe({ echt: true, listen: { [echtPfad]: echtText } })
    ankerRotAmTestMerge(standard.gh, 'o/r', pr)
    pruefe('Standard: ohne Angabe liest das Modul die Listen vom eigenen Checkout (kein Blob-Abruf für eine Liste, die dort gleich ist)', zaehle(standard.aufrufe, /git\/blobs\//) === 0, standard.aufrufe.join(' | '))
    // Überlagerung (Basis bewegt): derselbe Weg
    const bew = ghAttrappe({ ...BEWEGT, echt: true, vergleich: [], dateienKopf: TOT_ZWEI })
    const rBew = ankerRotAmTestMerge(bew.gh, 'o/r', pr, new Map(), lokal)
    pruefe('Kaltstart bei bewegter Basis: ebenfalls ohne Blob-Abruf, zwei tote Anker', zaehle(bew.aufrufe, /git\/blobs\//) === 0 && rBew.fehler.length === 2, JSON.stringify(rBew))
    // Liste, die der PR selbst ändert: nie von der Platte (die Platte kennt den PR nicht), sondern vom Kopf
    const eigene = ghAttrappe({ ...BEWEGT, echt: true, vergleich: [], dateienKopf: { 'tools/mutationen/y.json': liste('a.ts', 'eins'), 'a.ts': 'eins zwei\n' } })
    const rEigene = ankerRotAmTestMerge(eigene.gh, 'o/r', { ...pr, pfade: ['tools/mutationen/y.json'] }, new Map(), lokal)
    pruefe('Liste des PR kommt vom Kopf, nicht von der Platte: y.json des PR (Anker „eins“) ist lebendig, kein Befund', rEigene.unklar === null && rEigene.fehler.length === 0 && zaehle(eigene.aufrufe, /contents\/tools\/mutationen\/y\.json\?ref=a1b2c3d4/) === 1, JSON.stringify(rEigene))
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

// --- Vorladen (N-357): der Kaltstart der Listen fällt nicht mehr in die Zeit des ersten PR ------------------------------------
{
  // Modul: nach dem Vorladen liest die Prüfung des ersten wie des zweiten PR keinen Blob mehr; Befund gleich wie ohne Vorladen
  const ohne = ghAttrappe()
  const rOhne = ankerRotAmTestMerge(ohne.gh, 'o/r', pr, new Map(), () => null)
  const { gh, aufrufe } = ghAttrappe()
  const speicher = new Map()
  const n = listenVorladen(gh, 'o/r', 'zug', speicher, () => null)
  const nachVorladen = zaehle(aufrufe, /git\/blobs\//)
  const erster = ankerRotAmTestMerge(gh, 'o/r', pr, speicher, () => null)
  const zweiter = ankerRotAmTestMerge(gh, 'o/r', { ...pr, pfade: ['b.ts'] }, speicher, () => null)
  pruefe('Vorladen: liefert die Zahl der Listen (3) und liest drei Blobs, kein Nicht-Listen-Eintrag', n === 3 && nachVorladen === 3, `${n} / ${nachVorladen}`)
  pruefe('Vorladen: erster und zweiter PR danach ohne weiteren Blob-Abruf (3 insgesamt)', zaehle(aufrufe, /git\/blobs\//) === 3, String(zaehle(aufrufe, /git\/blobs\//)))
  pruefe('Vorladen: Befund des ersten PR gleich wie ohne Vorladen (ein toter Anker y.json)', JSON.stringify(erster) === JSON.stringify(rOhne) && erster.fehler.length === 1 && zweiter.unklar === null, JSON.stringify(erster))
  const wirft = ghAttrappe()
  const gh500 = (args) => (args.join(' ').includes('/git/blobs/') ? (() => { throw new Error('HTTP 500: Server Error') })() : wirft.gh(args))
  let geworfen = null
  try {
    listenVorladen(gh500, 'o/r', 'zug', new Map(), () => null)
  } catch (e) {
    geworfen = e
  }
  pruefe('Vorladen: ein Abruffehler wirft (der Aufrufer fängt ihn)', geworfen !== null && /HTTP 500/.test(geworfen.message), String(geworfen))
}
{
  // Welt: zwei PR je Basis zug; nur der erste Aufruf von ankerVorladen arbeitet (true), der zweite nicht; ankerRot liest danach nichts mehr nach
  const { gh, aufrufe } = ghAttrappe()
  const meldungen = []
  const w = echteWelt({ gh, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: (t) => meldungen.push(t), zugAktiv: () => true })
  const eins = { ...pr, basis: 'zug' }
  const zwei = { ...pr, basis: 'zug', pfade: ['b.ts'] }
  const v1 = w.ankerVorladen(eins)
  const nachErstem = zaehle(aufrufe, /git\/blobs\//)
  const verzeichnisse = zaehle(aufrufe, /contents\/tools\/mutationen\?ref=b{40}/)
  const v2 = w.ankerVorladen(zwei)
  pruefe('Welt Vorladen: erster PR arbeitet (true, drei Blobs), zweiter nicht (false, keine neuen Aufrufe)', v1 === true && v2 === false && nachErstem === 3 && zaehle(aufrufe, /contents\/tools\/mutationen\?ref=b{40}/) === verzeichnisse, `${v1} ${v2} ${nachErstem}`)
  const r1 = w.ankerRot(eins)
  const r2 = w.ankerRot(zwei)
  const echteBlobs = zaehle(aufrufe, /git\/blobs\//)
  pruefe('Welt Vorladen: die Prüfung des ersten wie des zweiten PR liest keinen Blob mehr (Vorladen hat alle drei geholt, insgesamt drei)', nachErstem === 3 && echteBlobs === 3 && r1.fehler.length === 1 && r2.unklar === null, `${nachErstem} / ${echteBlobs}`)
  pruefe('Welt Vorladen: ohne Basisname (PR ohne basis) tut es nichts', w.ankerVorladen({ ...pr }) === false)
  const fehlschlag = (args) => {
    if (args.join(' ').startsWith('api repos/o/r/git/ref/heads/zug ')) throw new Error('HTTP 502: Bad Gateway\nZweite Zeile')
    return gh(args)
  }
  const w2 = echteWelt({ gh: fehlschlag, stufeAus: () => '{"stufe":0}', repo: 'o/r', zeileAus: (t) => meldungen.push(t), zugAktiv: () => true })
  pruefe('Welt Vorladen: Abruffehler wirft nicht, steht als Zeile im Protokoll (erste Zeile), zählt als gearbeitet und wird nicht wiederholt', w2.ankerVorladen(eins) === true && w2.ankerVorladen(zwei) === false && meldungen.filter((m) => /^Vorladen der Mutationslisten für zug fehlgeschlagen \(HTTP 502: Bad Gateway\)/.test(m)).length === 1, meldungen.join(' | '))
}

if (fehler > 0) {
  console.error(`nacht-merger-anker.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-anker.test: ${anzahl} Fälle grün (Ankerprüfung am Test-Merge, Nachzug und Anker in der echten Welt)`)
