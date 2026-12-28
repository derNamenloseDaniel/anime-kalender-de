/**
 * Bezugsstand eines Ankers (N73): wo stand die `zeile` zuletzt richtig, und wohin ist diese Zeile seither gewandert? `--ankern` fragt den Verlauf, die Ratsche
 * (tools/mutationsanker-zeilen.mjs) nutzt dieselbe Abbildung gegen ihre Basis. Beide nur für Suchtexte auf mehreren Zeilen: dort kann die alte Zeilennummer nach einer Verschiebung zufällig noch passen („18“ steht auch im Kommentar darüber),
 * und `findeStelle` hält den Anker dann für richtig.
 * Bezug ist der Commit, der den Eintrag (datei, suche, ersetze, nr, zeile) in die Liste gebracht hat; dessen Quelle wird per `git diff` auf die heutige
 * abgebildet. War der Suchtext damals eindeutig, gilt seine Fundzeile, auch wenn die Nummer schon überholt war. Kein Bezug (null): Eintrag noch nicht
 * committet (gerade von Hand gesetzt), kein git, oder der Anker traf die Quelle von damals nicht.
 * Last: alle Anker werden vorab genannt, dafür genügen je ein git-Aufruf für Verlauf, Listenfassungen und alte Quellen (je Aufruf im großen Repo rund 0,3 s).
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { findeStelle, normalisiereListe, normalisierePfad, parseListeText, zeileVon } from './mutationslaeufer.mjs'

const LISTEN = 'tools/mutationen'
const MAX = 512 * 1024 * 1024

const schluessel = (a) => JSON.stringify([a.datei, a.suche, a.ersetze, a.nr ?? null, a.zeile])
const ohneCr = (text) => text.replaceAll('\r\n', '\n')

/** Steht der Anker mit dieser `zeile` in `text` genau dort (nicht bloß irgendwo)? */
export function stehtAuf(text, a, zeile) {
  const s = findeStelle(text, { ...a, zeile })
  return !s.fehler && !s.verrutscht
}

/** Zeile, auf der die Suche den Anker in `text` findet; null, wenn er dort nicht eindeutig trifft. */
export function fundzeile(text, a) {
  const s = findeStelle(text, a)
  return s.fehler ? null : zeileVon(text, s.index)
}

/** Die `@@`-Köpfe einer `git diff -U0`-Ausgabe als { alt, altZahl, neu, neuZahl }. */
export function leseHunks(diff) {
  return [...diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((m) => ({ alt: Number(m[1]), altZahl: Number(m[2] ?? 1), neu: Number(m[3]), neuZahl: Number(m[4] ?? 1) }))
}

/** Alte Zeile -> { zeile } (unverändert, nur verschoben) oder { bereich, nahe } (Zeile geändert oder gelöscht: die Zeilen, die ihren Block ersetzt haben, und wo er begann). */
export function kartiere(hunks, zeile) {
  let versatz = 0
  for (const h of hunks) {
    // altZahl 0: reine Einfügung NACH Zeile `alt`.
    if (h.altZahl === 0 ? h.alt < zeile : h.alt + h.altZahl - 1 < zeile) versatz += h.neuZahl - h.altZahl
    else if (h.altZahl > 0 && h.alt <= zeile) return { bereich: Array.from({ length: h.neuZahl }, (_, i) => h.neu + i), nahe: h.neu }
    else break
  }
  return { zeile: zeile + versatz }
}

const zeichen = (zeile) => new Set(zeile.match(/\w+|[^\s\w]/g))

/** Anteil gemeinsamer Wörter und Zeichen zweier Zeilen (0 bis 1). */
function aehnlichkeit(a, b) {
  const [x, y] = [zeichen(a), zeichen(b)]
  const gemeinsam = [...x].filter((t) => y.has(t)).length
  return gemeinsam / (x.size + y.size - gemeinsam || 1)
}

/** Die Kandidatenzeile, die der Zeile von damals klar am ähnlichsten ist (mindestens zur Hälfte, deutlich vor der zweiten), sonst null. */
function klarAehnlichste(wortlaut, zeilen, kandidaten) {
  const [erste, zweite] = kandidaten.map((z) => ({ z, wert: aehnlichkeit(wortlaut, zeilen[z - 1]) })).sort((x, y) => y.wert - x.wert)
  return erste && erste.wert >= 0.5 && erste.wert - (zweite?.wert ?? 0) >= 0.15 ? erste.z : null
}

/**
 * Neue Zeile eines Ankers, der in `alt` auf `a.zeile` stand: { zeile } oder { unklar: Kandidaten, nahe: Zeile, um die herum er läge }. Geänderte Zeile: zuerst die einzige wortgleiche
 * (ohne Einrückung) Zeile der neuen Quelle, sofern es sie auch vorher nur einmal gab (sonst ist sie vielleicht der übrig gebliebene Zwilling), sonst im Ersatzblock die einzige oder klar ähnlichste Zeile, auf der der Anker steht.
 */
export function zielZeile(alt, neu, hunks, a) {
  const k = kartiere(hunks, a.zeile)
  if (k.zeile !== undefined) return stehtAuf(neu, a, k.zeile) ? { zeile: k.zeile } : { unklar: [], nahe: k.zeile }
  const alte = alt.split('\n').map((z) => z.trim())
  const wortlaut = alte[a.zeile - 1]
  const zwilling = alte.indexOf(wortlaut) !== alte.lastIndexOf(wortlaut)
  const zeilen = neu.split('\n')
  const gleich = zeilen.flatMap((z, i) => (z.trim() === wortlaut && stehtAuf(neu, a, i + 1) ? [i + 1] : []))
  if (gleich.length === 1 && !zwilling) return { zeile: gleich[0] }
  const imBlock = k.bereich.filter((z) => stehtAuf(neu, a, z))
  const treffer = imBlock.length === 1 ? imBlock[0] : klarAehnlichste(wortlaut, zeilen, imBlock)
  return treffer ? { zeile: treffer } : { unklar: imBlock.length ? imBlock : gleich, nahe: k.nahe }
}

/** Die Anker einer Listenfassung als Schlüsselmenge; unlesbare oder alte Fassungen enthalten nichts. */
function eintraegeVon(text) {
  try {
    return new Set(normalisiereListe(parseListeText(text)).flatMap((m) => m.aenderungen).map(schluessel))
  } catch {
    return new Set() // Paar-Listen und kaputte Fassungen: kein Bezug aus ihnen
  }
}

/** Git-Aufruf im Repo `wurzel`; null bei Fehler (kein Repo, kein MERGE_HEAD …). */
const gitIn = (wurzel) => (args, input) => {
  try {
    return execFileSync('git', args, { cwd: wurzel, input, maxBuffer: MAX, timeout: 180_000, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'ignore'] })
  } catch (e) {
    // rev-parse fragt nur, ob es MERGE_HEAD gibt; alles andere ist ein Befund.
    if (args[0] !== 'rev-parse' && args[0] !== 'config') console.warn(`mutationsanker: git ${args[0]} fehlgeschlagen (${e.message.split('\n')[0]}), Anker ohne Bezugsstand`)
    return null
  }
}

/** `git cat-file --batch` für viele Namen auf einmal: Name -> Text; fehlende fehlen in der Karte. */
function leseObjekte(git, namen) {
  const karte = new Map()
  const aus = namen.length ? git(['cat-file', '--batch'], `${namen.join('\n')}\n`) : null
  if (!aus) return karte
  let pos = 0
  for (const name of namen) {
    const ende = aus.indexOf(10, pos)
    if (ende < 0) break
    const [, art, groesse] = aus.toString('utf8', pos, ende).split(' ')
    pos = ende + 1
    if (art !== 'blob') continue // „<name> missing“
    karte.set(name, aus.toString('utf8', pos, pos + Number(groesse)))
    pos += Number(groesse) + 1
  }
  return karte
}

/** Teilklon (`blob:none`): git holte jede alte Fassung sonst einzeln vom Server (Minuten). Hier die fehlenden der Commits/Pfade auf einmal. */
function holeFehlende(git, auswahl, pfade) {
  if (git(['config', '--get', 'remote.origin.promisor'])?.toString().trim() !== 'true' || !auswahl.length) return
  const liste = git(['rev-list', '--objects', '--missing=print', ...auswahl, '--', ...pfade])?.toString() ?? ''
  const fehlen = liste.split('\n').filter((z) => z.startsWith('?')).map((z) => z.slice(1))
  if (!fehlen.length) return
  const geholt = git(['-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head', '--recurse-submodules=no', '--filter=blob:none', '--stdin'], fehlen.join('\n'))
  if (geholt === null) console.warn(`mutationsanker: ${fehlen.length} alte Fassungen nicht gesammelt geholt, git holt sie einzeln`)
}

/** Aus `git log --raw`: Liste -> (neuer Blob -> [{ sha, vorher, nr }]); `nr` wächst mit dem Alter. */
export function leseVerlauf(ausgabe) {
  const listen = new Map()
  let sha = ''
  let nr = 0
  for (const zeile of ausgabe.split('\n')) {
    if (zeile.startsWith('C ')) sha = zeile.slice(2, 42)
    const m = /^:\d+ \d+ ([0-9a-f]+) ([0-9a-f]+) \w+\t(.+)$/.exec(zeile)
    if (!m) continue
    const [, vorher, nachher, pfad] = m
    const karte = listen.get(pfad) ?? listen.set(pfad, new Map()).get(pfad)
    if (!karte.has(nachher)) karte.set(nachher, [])
    karte.get(nachher).push({ sha, vorher, nr: nr++ })
  }
  return listen
}

/**
 * Der Commit, der den Eintrag `k` gebracht hat: von der heutigen Fassung `blob` rückwärts über alle Vorfassungen, die ihn tragen (`traegt(blob, k)`);
 * unter den Schritten, deren Vorfassung ihn nicht trägt, gilt der älteste (höchste `nr` im Verlauf).
 */
export function herkunft(erzeugt, blob, k, traegt) {
  if (!traegt(blob, k)) return null
  const offen = new Set([blob])
  let gebracht = null
  // Ein Set läuft auch über das, was währenddessen dazukommt, und jede Fassung nur einmal (Hin-und-zurück im Verlauf).
  for (const jetzt of offen) {
    for (const x of erzeugt.get(jetzt) ?? []) {
      if (traegt(x.vorher, k)) offen.add(x.vorher)
      else if (!gebracht || x.nr > gebracht.nr) gebracht = x
    }
  }
  return gebracht?.sha ?? null
}

/** Herkunfts-Commit je Anfrage { liste, a }: Schlüssel „liste anker“ -> sha. Während eines offenen Merges zählt auch MERGE_HEAD. */
function herkuenfte(git, anfragen) {
  const koepfe = ['HEAD', 'MERGE_HEAD'].filter((k) => git(['rev-parse', '--verify', '-q', k]) !== null)
  const ergebnis = new Map()
  if (!koepfe.length || !anfragen.length) return ergebnis
  holeFehlende(git, koepfe, [LISTEN])
  const verlauf = leseVerlauf(git(['log', '--full-history', '--diff-merges=separate', '--raw', '--no-abbrev', '--format=C %H', ...koepfe, '--', LISTEN])?.toString() ?? '')
  const spitzen = koepfe.map((kopf) => new Map((git(['ls-tree', '-r', kopf, '--', LISTEN])?.toString() ?? '').split('\n').filter(Boolean).map((z) => [z.slice(z.indexOf('\t') + 1), z.split(/\s+/)[2]])))
  const gefragt = new Set(anfragen.map((x) => x.liste))
  const blobs = [...gefragt].flatMap((l) => [...(verlauf.get(l) ?? new Map()).keys()])
  const texte = leseObjekte(git, [...new Set(blobs)])
  const mengen = new Map()
  const traegt = (blob, k) => (mengen.get(blob) ?? mengen.set(blob, eintraegeVon(texte.get(blob) ?? '')).get(blob)).has(k)
  for (const { liste, a } of anfragen) {
    for (const spitze of spitzen) {
      const sha = spitze.has(liste) ? herkunft(verlauf.get(liste) ?? new Map(), spitze.get(liste), schluessel(a), traegt) : null
      if (!sha) continue
      ergebnis.set(`${liste} ${schluessel(a)}`, sha)
      break
    }
  }
  return ergebnis
}

/** `@@`-Hunks zweier Texte über `git diff --no-index` in einem Wegwerfordner (ohne Repo, deshalb schnell); gleiche Texte: keine. */
export function hunksZwischen(alt, neu) {
  if (alt === neu) return []
  const ordner = mkdtempSync(join(tmpdir(), 'anker-bezug-'))
  writeFileSync(join(ordner, 'alt'), alt)
  writeFileSync(join(ordner, 'neu'), neu)
  try {
    execFileSync('git', ['diff', '--no-index', '-U0', '--diff-algorithm=histogram', '--no-color', '--no-ext-diff', 'alt', 'neu'], { cwd: ordner, maxBuffer: MAX, timeout: 60_000, stdio: ['ignore', 'pipe', 'ignore'] })
    return []
  } catch (e) {
    if (e.status !== 1) throw e // Status 1 heißt „verschieden“, alles andere ist ein echter Fehler
    return leseHunks(e.stdout.toString())
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

/**
 * Bezug für die Anker eines Repos. `anfragen` = [{ liste, a }] aller Anker, die gefragt werden; Rückgabe `bezug(liste, anker, quelleJetzt)` ->
 * { zeile } | { unklar, nahe } | null. `bezug.ohne` sammelt die gefragten Anker ohne Bezugsstand, damit der Lauf sie nennt.
 */
export function bezugAusGit(anfragen, wurzel = process.cwd()) {
  const git = gitIn(wurzel)
  const pfad = (datei) => relative(wurzel, normalisierePfad(datei, wurzel)).replaceAll('\\', '/')
  const von = herkuenfte(git, anfragen)
  const stellen = [...new Set(anfragen.flatMap(({ liste, a }) => {
    const sha = von.get(`${liste} ${schluessel(a)}`)
    return sha ? [`${sha}:${pfad(a.datei)}`] : []
  }))]
  const commits = [...new Set(stellen.map((s) => s.slice(0, 40)))]
  holeFehlende(git, commits.length ? ['--no-walk', ...commits] : [], [...new Set(stellen.map((s) => s.slice(41)))])
  const quellen = leseObjekte(git, stellen)
  const hunks = new Map()
  const ohne = new Set()
  const bezug = (liste, a, quelle) => {
    const k = `${liste} ${schluessel(a)}`
    const stelle = von.has(k) ? `${von.get(k)}:${pfad(a.datei)}` : null
    const alt = quellen.has(stelle) ? ohneCr(quellen.get(stelle)) : null
    const damals = alt === null ? null : fundzeile(alt, a)
    if (damals === null) {
      ohne.add(k)
      return null
    }
    const neu = ohneCr(quelle)
    if (!hunks.has(stelle)) hunks.set(stelle, hunksZwischen(alt, neu))
    return zielZeile(alt, neu, hunks.get(stelle), { ...a, zeile: damals })
  }
  return Object.assign(bezug, { ohne })
}
