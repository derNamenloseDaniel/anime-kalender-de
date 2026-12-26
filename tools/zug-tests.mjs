/**
 * Letztes Tor vor dem Merge nach zug (22.12.2026): die Prüfungen, die am PR und zugleich an einer Datei hängen, die zug seit der Merge-Basis geändert hat,
 * laufen auf dem gemergten Stand. Anlass: PR 7788 (neuer Test `daten-detektiv-regeln-rundgang.test.ts`) und PR 7795 (Datei, die der Test mittelbar
 * importiert) waren einzeln grün, zusammen war zug rot; die Regel „gleiche Datei auf beiden Seiten“ (F176) sieht Import und Importiertes nicht.
 *
 * Urteil { art, grund, zeilen }: 'frei' (mergen), 'rot' (nicht mergen, `grund` nennt die Prüfung), 'nachziehen' (nicht mergen, erst zug in den Zweig holen: die
 * Kette am neuen Kopf fährt dann alles). `zeilen` gehören ins Protokoll (der Aufrufer stellt PR und „ZUG-TESTS“ voran).
 *  - Rot zählt nur, was zweimal auf dem gemergten Stand rot ist und auf zug allein grün. War zug dort schon rot, hält das keinen PR auf (auch nicht den, der
 *    es behebt); steht als Zeile da.
 *  - Reicht die Frist nicht für alle oder scheitert die Messung (git, Pakete, Graph): 'nachziehen'. Ist der Kopf selbst schon ein frischer Nachzug (`istFrisch`),
 *    käme man so nie ans Ziel: dann laufen die nächsten Prüfungen, soweit die Frist reicht, und der PR ist mit Warnzeile frei, wenn keine rot ist.
 *  - F176 bleibt: Der Kopf muss die zug-Spitze nicht enthalten; hängt keine Prüfung an beiden Seiten, läuft nichts.
 * Code aus dem PR läuft im Nacht-Merger nur in der Kapsel (`zug-tests-kapsel.mjs`: fremder Benutzer, eigene Prozesse, eigene Sicht auf die Platte); hält die Trennung
 * nicht, läuft keiner. Aus einem Fork läuft er nirgends. Ohne Kapsel (`getrennt: false`) fährt nur der Handweg unter Windows, Begründung in `pr-nachrechnen.mjs`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rueckwaerts } from './abhaengigkeits-graph.mjs'
import { bleibende, codeKern, wirksame } from './ohne-wirkung.mjs'
import { gitLokal, prPfadeSeit, zugAbstandVon, zugPfadeSeit } from './pr-nachrechnen-zug.mjs'
import { tempLauf } from './temp-lauf.mjs'
import { unionPfade } from './union-pfade.mjs'
import { neueBuehne, testUmgebung } from './zug-tests-buehne.mjs'
import { neueKapsel } from './zug-tests-kapsel.mjs'
import { PLAETZE } from './zug-tests-lauf.mjs'
import { betroffene, planen, pruefungen } from './zug-tests-wahl.mjs'
import { ZUG } from './zug-aktiv.mjs'

/**
 * Frist für den ersten Durchgang. 120 s rissen in 2 von 21 Toren mit Prüfungen (30 Läufe, 25. und 26.12.2026): 500 und 681 s Messdauer auf 5 Plätzen, der Läufer
 * braucht bis zum 1,5-Fachen davon, also bis 207 s. Eine Kette am nachgezogenen Kopf kostet 20 bis 30 min.
 */
export const TESTS_FRIST_MS = 240_000
/** Frist je Gegenprobe der roten Prüfungen (Wiederholung, dann zug allein). */
export const GEGENPROBE_MS = 45_000
/** So lange gilt ein Nachzug als frisch: Kette, Prüfer und Wartezeit bis zum nächsten Merger-Lauf passen hinein. */
export const FRISCH_MS = 6 * 60 * 60_000
/** Obergrenze eines Tors: Pakete 120 s, zwei Stände je 30 s, erster Durchgang und beide Gegenproben; der Nacht-Merger beginnt keins, das über sein Job-Ende hinausliefe. */
export const HOECHSTENS_MS = 510_000
/** Mehr rote Prüfungen stehen nicht im Grund. */
const ROTE_IM_GRUND = 5

const KIND_RESERVE_MS = 20_000
const ersteZeile = (e) => String(e?.message ?? e).split('\n')[0]
const namen = (liste) => `${liste.slice(0, ROTE_IM_GRUND).map((p) => p.pfad).join(', ')}${liste.length > ROTE_IM_GRUND ? ` und ${liste.length - ROTE_IM_GRUND} weitere` : ''}`

/** Fährt Prüfungen im Kindprozess (`zug-tests-lauf.mjs`); Rückgabe [{ pfad, stand, ende }]. */
export function fahreImKind(ort, liste, fristMs) {
  const skript = fileURLToPath(new URL('./zug-tests-lauf.mjs', import.meta.url))
  const r = spawnSync(process.execPath, [skript], { input: JSON.stringify({ ort, fristMs, pruefungen: liste }), encoding: 'utf8', timeout: fristMs + KIND_RESERVE_MS, maxBuffer: 64 * 1024 * 1024, windowsHide: true, env: testUmgebung() })
  if (r.status !== 0) throw new Error(`Testlauf Exit ${r.status}: ${String(r.stderr).split('\n').find((z) => /^\w*Error\b/.test(z)) ?? ersteZeile(r.error ?? r.stderr)}`)
  return JSON.parse(r.stdout)
}

/** Ist der Kopf selbst der Merge, der `basis` (die Merge-Basis mit zug) hereinholte, und jung genug? Dann bringt ein weiterer Nachzug nichts. */
export function istFrisch({ eltern, zeitMs }, basis, jetztMs) {
  return eltern.length > 1 && eltern.includes(basis) && jetztMs - zeitMs <= FRISCH_MS
}

/** Prüfungen aus `liste`, die ein weiterer Durchgang mit `stand` belegt; scheitert er, keine: ohne Gegenbeleg bleibt eine rote Prüfung rot. */
function gegenbeleg(liste, stand, lauf, zeilen) {
  try {
    const belegt = new Set(lauf().filter((e) => e.stand === stand).map((e) => e.pfad))
    return liste.filter((p) => belegt.has(p.pfad))
  } catch (e) {
    zeilen.push(`⚠ WARNUNG: Gegenprobe gescheitert (${ersteZeile(e)}), die roten Prüfungen zählen`)
    return []
  }
}

/** Die Roten, die der PR zu verantworten hat: wiederholt rot und auf zug allein nicht rot. Was wegfällt, steht in `zeilen`. */
function gegenprobe({ buehne, werk }, zugSha, rote, fahre, zeilen) {
  const wackelt = gegenbeleg(rote, 'gruen', () => fahre(werk.ort(), rote, GEGENPROBE_MS), zeilen)
  if (wackelt.length > 0) zeilen.push(`⚠ WARNUNG: erst rot, bei der Wiederholung grün: ${namen(wackelt)}`)
  const wieder = rote.filter((p) => !wackelt.includes(p))
  if (wieder.length === 0) return []
  const aufZug = () => {
    // Eine Prüfung, die erst der PR mitbringt, gibt es auf zug nicht: ihr Fehlen ist kein „schon rot“ (Fall 7788 nach 7795)
    const dort = wieder.filter((p) => buehne.gibtEs(zugSha, p.pfad))
    if (dort.length === 0) return []
    werk.stelle(zugSha)
    return fahre(werk.ort(), dort, GEGENPROBE_MS)
  }
  const schonRot = gegenbeleg(wieder, 'rot', aufZug, zeilen)
  if (schonRot.length > 0) zeilen.push(`⚠ WARNUNG: schon auf ${ZUG} allein rot, zählt nicht gegen den PR: ${namen(schonRot)}`)
  return wieder.filter((p) => !schonRot.includes(p))
}

/** Was die Auswahl wegließ, für das Protokoll: höchstens eine Zeile, dazu eine Warnung, wenn diese Node-Fassung nicht vergleichen kann. */
function auswahlZeilen(entfallen, pr, zug) {
  const warnung = codeKern('') === null ? [`⚠ WARNUNG: Node ${process.versions.node} vergleicht keine Quelltexte (tools/ohne-wirkung.mjs), jede geänderte Datei zählt`] : []
  if (entfallen === 0) return warnung
  return [...warnung, `${entfallen} Prüfungen entfallen: sie hängen nur über Dateien ohne Wirkung zusammen (Kommentar, Typ oder „export“ dazu): ${[...pr, ...zug].join(', ')}`]
}

/**
 * Auswahl auf dem gemergten Stand `sha`: { plan, rest, zeilen } (siehe `planen`). Die Seite des PR ist, was `sha` von zug unterscheidet, die Seite von zug, was ihn vom
 * Kopf unterscheidet: Sieht eine Prüfung nur eine davon, kennt sie den Stand schon von der anderen. Was beide gleich geändert haben, steht damit auf keiner Seite, und
 * wohin git eine auf zug umbenannte Datei des PR legt, zählt unter dem neuen Namen. Dateien, deren Änderung für andere nichts ändert, verbinden nicht (`ohne-wirkung.mjs`).
 * Union-Listen (`.gitattributes`) zählen nicht als geändert: fast jeder PR ergänzt `check-logic-liste.txt`, daran hingen im Fall 7788/7795 47 von 99 Prüfungen, und
 * zwei neue Zeilen stören sich dort nicht.
 */
function waehle(buehne, { sha, kopf, zugSha }, plaetze) {
  const { alle, texte } = buehne.lese(sha)
  const ohneListen = (pfade) => {
    const union = new Set(unionPfade(texte.get('.gitattributes') ?? '', pfade))
    return pfade.filter((p) => !union.has(p))
  }
  const [liste, zurueck] = [pruefungen(texte), rueckwaerts(texte, alle)]
  const [vomPr, vomZug] = [ohneListen(buehne.verschieden(zugSha, sha)), ohneListen(buehne.verschieden(kopf, sha))]
  const gewaehlt = betroffene(liste, zurueck, vomPr, vomZug)
  if (gewaehlt.length === 0) return { plan: [], rest: [], zeilen: [] }
  const seite = (pfade, stand) => wirksame(pfade, { alt: buehne.inhalte(stand, pfade), neu: buehne.inhalte(sha, pfade), texte, pruefungen: new Set(liste.map((p) => p.pfad)) })
  const [pr, zug] = [seite(vomPr, zugSha), seite(vomZug, kopf)]
  const bleibt = bleibende(gewaehlt, betroffene(liste, zurueck, pr.start, zug.start), texte)
  return { ...planen(bleibt, TESTS_FRIST_MS / 1000, plaetze), zeilen: auswahlZeilen(gewaehlt.length - bleibt.length, pr.ohne, zug.ohne) }
}

/** Fährt den Plan und urteilt; `rest` = Prüfungen, für die die Frist schon nach der Planung nicht reicht. */
function messeStand({ buehne, werk }, { sha, zugSha, plan, rest }, fahre) {
  werk.stelle(sha)
  const ergebnis = new Map(fahre(werk.ort(), plan, TESTS_FRIST_MS).map((e) => [e.pfad, e]))
  const mit = (stand) => plan.filter((p) => ergebnis.get(p.pfad)?.stand === stand)
  const zeilen = [`${mit('gruen').length} von ${plan.length + rest.length} Prüfungen auf ${ZUG} + PR grün`]
  const rote = mit('rot')
  const rot = rote.length === 0 ? [] : gegenprobe({ buehne, werk }, zugSha, rote, fahre, zeilen)
  // Alles rot, auch auf zug: eher ist die Umgebung kaputt als jede Prüfung; das ist kein „frei“
  if (rote.length > 0 && rot.length === 0 && mit('gruen').length === 0) throw new Error(`keine Prüfung lief grün: ${namen(rote)}`)
  for (const p of rot.slice(0, ROTE_IM_GRUND)) zeilen.push(`--- ${p.pfad}, letzte Zeilen:`, ...ergebnis.get(p.pfad).ende.map((z) => `    ${z}`))
  return { rot, offen: [...mit('zeit'), ...rest], zeilen }
}

function urteil(lage, { buehne, werk, git, gh, repoPfad, fahre, plaetze, jetzt }) {
  const { kopf, basis } = lage
  const zugPfade = zugPfadeSeit(basis, { gh, git, repoPfad })
  const prPfade = prPfadeSeit(basis, kopf, git)
  if (zugPfade === null || prPfade === null) throw new Error('geänderte Dateien unlesbar')
  const zugSha = git(['rev-parse', `refs/remotes/origin/${ZUG}`]).trim()
  const { sha, konflikt } = buehne.zusammen(basis, zugSha, kopf)
  if (konflikt !== undefined) return { art: 'nachziehen', grund: `Konflikt mit ${ZUG} in ${konflikt.join(', ')}`, zeilen: [] }
  lage.frisch = istFrisch(buehne.commit(kopf), basis, jetzt())
  const { plan, rest, zeilen } = waehle(buehne, { sha, kopf, zugSha }, plaetze)
  if (plan.length + rest.length === 0) return { art: 'frei', zeilen: [...zeilen, `keine Prüfung hängt am PR und an ${zugPfade.length} auf ${ZUG} geänderten Dateien`] }
  const zuViele = (offen) => `Frist ${TESTS_FRIST_MS / 1000} s reicht nicht für ${offen.length} von ${plan.length + rest.length} Prüfungen (${namen(offen)})`
  if (rest.length > 0 && !lage.frisch) return { art: 'nachziehen', grund: zuViele(rest), zeilen }
  const m = messeStand({ buehne, werk }, { sha, zugSha, plan, rest }, fahre)
  m.zeilen.unshift(...zeilen)
  if (m.rot.length > 0) return { art: 'rot', grund: `auf ${ZUG} + PR rot, auf ${ZUG} allein grün: ${namen(m.rot)}`, zeilen: m.zeilen }
  if (m.offen.length === 0) return { art: 'frei', zeilen: m.zeilen }
  if (!lage.frisch) return { art: 'nachziehen', grund: zuViele(m.offen), zeilen: m.zeilen }
  return { art: 'frei', zeilen: [...m.zeilen, `⚠ WARNUNG UNVOLLSTÄNDIG: ${zuViele(m.offen)}; Kopf ist frisch nachgezogen, darum frei`] }
}

/** Bühne (hier rechnet der Merger) und Werk (hier läuft PR-Code) in einem Temp-Ordner, der mit dem Prozess verschwindet. */
function richteEin({ git, getrennt, buehne }) {
  if (buehne !== undefined && !getrennt) return { buehne, werk: buehne }
  const wurzel = fileURLToPath(new URL('..', import.meta.url))
  let kapsel = null
  // Vor `tempLauf` angemeldet: was in der Kapsel entstand, gehört einem anderen Benutzer und muss vor dem Temp-Ordner weg
  process.on('exit', () => kapsel?.ende())
  const { ordner } = tempLauf()
  // Eigene Unterordner: der Temp-Ordner selbst ist nur für den Merger lesbar, die Bühne liest in der Kapsel auch der Fremde
  const unter = (name) => {
    mkdirSync(join(ordner, name))
    return join(ordner, name)
  }
  const eigene = buehne ?? neueBuehne({ git, ordner: unter('buehne'), wurzel })
  if (!getrennt) return { buehne: eigene, werk: eigene }
  kapsel = neueKapsel({ buehne: eigene, ordner: unter('kapsel'), wurzel })
  return { buehne: eigene, werk: kapsel }
}

/**
 * Das Tor als Funktion `(kopf, { fremd }) -> Urteil`; Bühne und Pakete bleiben über mehrere PRs eines Laufs stehen. Ein unlesbarer `compare` wirft (wie im Tor davor),
 * jeder andere Fehler wird zum Urteil. `getrennt: false` fährt PR-Code ohne Kapsel. `fahre`, `buehne`, `plaetze`, `jetzt` sind für Tests einspeisbar.
 */
export function zugTestsTor({ gh, repoPfad = '{owner}/{repo}', git = gitLokal, getrennt = true, buehne, fahre = fahreImKind, plaetze = PLAETZE, jetzt = Date.now }) {
  let platz = null
  return (kopf, { fremd = false } = {}) => {
    const { hinter, basis } = zugAbstandVon(gh, repoPfad, kopf)
    if (hinter === 0) return { art: 'frei', zeilen: [] }
    if (fremd) return { art: 'nachziehen', grund: 'Zweig aus einem Fork: sein Code läuft hier nicht', zeilen: [] }
    const lage = { kopf, basis, frisch: false }
    try {
      if (basis === null) throw new Error('Merge-Basis unlesbar')
      platz ??= richteEin({ git, getrennt, buehne })
      return urteil(lage, { ...platz, git, gh, repoPfad, fahre, plaetze, jetzt })
    } catch (e) {
      const grund = `Prüfungen auf ${ZUG} + PR nicht messbar (${ersteZeile(e)})`
      return lage.frisch ? { art: 'frei', zeilen: [`⚠ WARNUNG AUSGEFALLEN: ${grund}; Kopf ist frisch nachgezogen, darum frei`] } : { art: 'nachziehen', grund, zeilen: [] }
    }
  }
}
