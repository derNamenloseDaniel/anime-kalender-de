#!/usr/bin/env node
/**
 * Roter Bestandsbau durch einen Sammler-Commit: dessen Dateien auf den Stand des letzten grünen Baus zurücksetzen,
 * neu bauen und bei Grün als eigenen Commit ausliefern (Anlass 31.10.2026: Sammler-Commit 1f15f63b machte main
 * 12 Stunden rot; `bau_lauf_zuruecknehmen` in commit-data.sh nimmt nur die Ausgabe des eigenen Laufs zurück, nie einen
 * schon gepushten Commit). Nur Node-Bordmittel: der Workflow ruft das Werkzeug nach `npm ci` auf, aber ohne weitere Pakete.
 *
 * Bricht der Datensatzbau selbst ab, geht zuerst jeder Sammler-Lauf für sich zurück (`einzelneLaeufe`), damit ein unbeteiligter Fund erhalten bleibt;
 * alle zusammen erst, wenn keiner allein als Ursache belegt ist. Jeder Ausgang meldet Zahl und Grund (`meldung`).
 *
 * Aufruf: node tools/sammler-zuruecknehmen.mjs --basis <sha des letzten grünen Baus>
 * Umgebung: SZN_BAU (Standard `npm run data:build`), SZN_COMMIT (Standard `bash tools/commit-data.sh "$SZN_NACHRICHT"`).
 * Exit 0 immer, außer bei Aufruffehlern: der Lauf ist durch den früheren Fehlschlag ohnehin rot.
 */
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { auswahlZeile, liesSchuldige, paarAusGit, waehle } from './sammler-herkunft.mjs'

export const SAMMLER = 'anime-kalender-daten[bot]'
// Nur Eingabedaten, die ein Sammler liefert; Cache und Erzeugnisse nie.
const gueltigerPfad = (p) => p.startsWith('data/') && !p.startsWith('data/cache/')

const RUECKNAHME_BETREFF = 'chore(data): Sammler-Stand zurückgenommen'
const BAU_BOT = 'github-actions[bot]'

// Die App ist auch Autor gemergter PRs (Squash), deshalb zählt zusätzlich der Betreff der Sammler (gemessen 25.10.–22.12.2026: alle 2201 Sammler-Commits
// tragen ihn, keiner der 38 gemergten PRs). Anlass 20./22.12.2026: die PRs #7514 und #7722 (Patch Notes) wurden sonst mit zurückgedreht.
const SAMMLER_BETREFF = /^chore\((data|wache|kennzahlen)\)/
export const istSammler = (c) => c.autor === SAMMLER && SAMMLER_BETREFF.test(c.betreff ?? '')

/** Ein früherer Rücknahme-Commit dieses Werkzeugs: seine Dateien sind kein Zeichen fremder Arbeit. */
export const istRuecknahme = (c) => c.autor === BAU_BOT && typeof c.betreff === 'string' && c.betreff.startsWith(RUECKNAHME_BETREFF)

/**
 * Dateien, die in der Spanne nur von Sammler-Commits geändert wurden (sonst ginge fremde Arbeit verloren).
 * Jede nicht gewählte Datei steht mit ihrem Grund in der Antwort: `fremd` (kein Sammler-Commit und keine Rücknahme), `keinDatenpfad`.
 */
export function sammlerAuswahl(commits) {
  const sammler = new Set()
  const fremd = new Set()
  let ruecknahmen = 0
  for (const c of commits) {
    if (istRuecknahme(c)) {
      ruecknahmen++
      continue
    }
    for (const d of c.dateien) (istSammler(c) ? sammler : fremd).add(d)
  }
  return {
    dateien: [...sammler].filter((d) => gueltigerPfad(d) && !fremd.has(d)).sort(),
    fremd: [...sammler].filter((d) => gueltigerPfad(d) && fremd.has(d)).sort(),
    keinDatenpfad: [...sammler].filter((d) => !gueltigerPfad(d)).sort(),
    ruecknahmen,
  }
}

export const sammlerDateien = (commits) => sammlerAuswahl(commits).dateien

/** Jeder Sammler-Lauf stempelt diese Datei: sie bindet keine Läufe aneinander und bleibt stehen, wenn nur einzelne zurückgehen. */
export const STEMPEL = 'data/source-health.json'

/** Die Commits (neueste zuerst) nach der letzten Rücknahme: Davor ist keine Ursache mehr zu suchen, die Rücknahme ging nur mit grünem Bau hinaus. */
const seitRuecknahme = (commits) => {
  const grenze = commits.findIndex(istRuecknahme)
  return grenze < 0 ? commits : commits.slice(0, grenze)
}

/**
 * Was sich je Sammler-Lauf für sich zurücknehmen lässt: der Lauf und jeder spätere, der auf einer seiner Dateien aufbaut. Ein Lauf geht als Ganzes zurück,
 * sonst stünde etwa der Lesestand der Sammelartikel weiter vorn als ihre Funde. Kleinste Menge zuerst, unter gleichen der älteste: Auf rotem `main` reichen spätere Läufe ihren Fund als
 * „geerbt“ ein (`tools/quellen-bauprobe.sh`), die Ursache liegt also eher vorn.
 *
 * Anlass 17.12.2026 (Lauf 49976074928): Der aniSearch-Fund 420c9936 machte den Bau rot, der Tagesfund 9dd4dcb5 kam als „geerbt“ dazu und ging samt Lesestand mit zurück.
 * @returns {{shas: string[], ziele: [string, string][]}[]} `ziele`: Datei und der Commit, auf dessen Stand sie zurückgeht
 */
export function einzelneLaeufe(commits, dateien) {
  const neu = seitRuecknahme(commits)
  // Fremde Commits fallen von selbst weg: Eine Datei, die einer von ihnen anfasst, steht nie in `dateien` (`sammlerAuswahl`).
  const laeufe = neu
    .map((c) => ({ sha: c.sha, dateien: c.dateien.filter((d) => dateien.includes(d) && d !== STEMPEL) }))
    .filter((c) => c.dateien.length)
    .reverse()
  const mengen = laeufe.map((erster) => {
    const shas = []
    const ziele = new Map()
    for (const l of laeufe) {
      if (l !== erster && !l.dateien.some((d) => ziele.has(d))) continue
      shas.push(l.sha)
      for (const d of l.dateien) if (!ziele.has(d)) ziele.set(d, `${l.sha}^`)
    }
    return { shas, ziele: [...ziele] }
  })
  // Eine Menge aus allen Läufen der Spanne ist schon der letzte Schritt.
  return mengen.filter((m) => neu.length < commits.length || m.shas.length < laeufe.length).sort((a, b) => a.shas.length - b.shas.length)
}

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'] })

export function commitsSeit(cwd, basis) {
  const kopf = git(cwd, ['log', '--format=%H%x09%an%x09%s', `${basis}..HEAD`]).split('\n').filter(Boolean)
  return kopf.map((zeile) => {
    const [sha, autor, betreff] = zeile.split('\t')
    const dateien = git(cwd, ['show', '--name-only', '--format=', '--no-renames', sha]).split('\n').filter(Boolean)
    return { sha, autor, betreff, dateien }
  })
}

const gibtEs = (cwd, ref, datei) => {
  try { git(cwd, ['cat-file', '-e', `${ref}:${datei}`]); return true } catch { return false }
}

/** Datei auf den Stand von `ref` bringen; fehlt sie dort, wird sie entfernt. */
function stelleHer(cwd, ref, datei) {
  if (gibtEs(cwd, ref, datei)) git(cwd, ['checkout', ref, '--', datei])
  else git(cwd, ['rm', '-f', '-q', '--ignore-unmatch', '--', datei])
}

export function nachricht(commits, dateien) {
  const shas = commits.filter((c) => istSammler(c) && c.dateien.some((d) => dateien.includes(d))).map((c) => c.sha.slice(0, 8))
  return `${RUECKNAHME_BETREFF} (${shas.join(', ')})`
}

/** Reste früherer Schritte des roten Laufs oder eines gescheiterten Versuchs (Meldungen, Rohfolgen, halbe Erzeugnisse) kämen sonst mit in den Commit. */
function saeubere(cwd) {
  git(cwd, ['reset', '-q', '--hard', 'HEAD'])
  git(cwd, ['clean', '-fdq'])
}

const GRUEN = 'grün'

/**
 * Nimmt die Mengen nacheinander zurück, bis eine als Ursache belegt ist: mit ihr bricht der Bau ab, ohne sie ist er grün und ausgeliefert (`gefunden`).
 * Ohne Beleg nennt `grund`, warum; `versuche` hält jeden Versuch mit Ergebnis fest.
 */
function sucheEinzeln(mengen, { bautMitAllen, nimmZurueck, zeitReicht }) {
  const versuche = []
  if (mengen.length === 0) return { grund: 'kein Lauf lässt sich für sich zurücknehmen', versuche }
  if (!zeitReicht()) return { grund: 'die Restzeit des Jobs reicht nicht', versuche }
  if (bautMitAllen()) return { grund: 'der Datensatz baut auch mit allen Läufen, rot ist erst eine Prüfung danach', versuche }
  for (const menge of mengen) {
    if (!zeitReicht()) return { grund: `die Restzeit des Jobs reicht nicht für ${mengen.length - versuche.length} weitere Versuche`, versuche }
    const ergebnis = nimmZurueck(menge)
    versuche.push({ shas: menge.shas, ergebnis })
    if (ergebnis === GRUEN) return { gefunden: menge, versuche }
  }
  return { grund: 'ohne keinen einzelnen Lauf wird main grün', versuche }
}

/**
 * Mit der Schuldigenliste des Baus (`schuldige`, Titelkennungen) zuerst nur die Dateien, in denen sich der Eintrag eines schuldigen Titels
 * geändert hat (`tools/sammler-herkunft.mjs`); ohne enge Auswahl zuerst jeder Sammler-Lauf für sich (`einzelneLaeufe`). Wird `main` damit nicht grün,
 * danach alle Sammler-Dateien der Spanne wie bisher.
 * @param {{cwd: string, basis: string, bauen: () => boolean, committen: (nachricht: string, einzeln: boolean) => boolean, zeitReicht?: () => boolean, schuldige?: number[] | null, lies?: (datei: string) => {alt: unknown, neu: unknown}}} o
 * @returns {{art: 'nichts' | 'zurueckgenommen' | 'bleibt-rot', dateien: string[], wahl: object | null, laeufe?: string[], einzeln?: object | null}} `laeufe`: die Sammler-Läufe, um die es ging
 */
export function zuruecknehmen({ cwd, basis, bauen, committen, zeitReicht = () => true, schuldige = null, lies = paarAusGit(cwd, basis) }) {
  const commits = commitsSeit(cwd, basis)
  const { dateien: alle, ...ausgelassen } = sammlerAuswahl(commits)
  const laeufeIn = (liste) => liste.filter((c) => istSammler(c) && c.dateien.some((d) => alle.includes(d))).map((c) => c.sha)
  const laeufe = laeufeIn(commits)
  if (alle.length === 0) return { art: 'nichts', dateien: alle, ausgelassen, wahl: null }
  const wahl = { ...waehle({ schuldige, dateien: alle, lies }), zahlAlle: alle.length, engRot: false }
  const stand = { ausgelassen, wahl, laeufe, einzeln: null }
  const probiere = (ziele, betroffen, einzeln) => {
    saeubere(cwd)
    for (const [d, ref] of ziele) stelleHer(cwd, ref, d)
    const ergebnis = !bauen() ? 'Bau rot' : committen(nachricht(betroffen, ziele.map(([d]) => d)), einzeln) ? GRUEN : 'Bau grün, Prüfung oder Commit gescheitert'
    // Die Ursache liegt woanders (oder der Bestand blieb rot): Sammler-Stand wieder herstellen, nichts verloren.
    if (ergebnis !== GRUEN) saeubere(cwd)
    return ergebnis
  }
  const aufBasis = (dateien) => probiere(dateien.map((d) => [d, basis]), commits, false) === GRUEN
  if (wahl.art === 'eng' && wahl.zuordnung.eng.length < alle.length) {
    if (aufBasis(wahl.zuordnung.eng)) return { art: 'zurueckgenommen', dateien: wahl.zuordnung.eng, ...stand }
    wahl.engRot = true
  } else {
    const mengen = einzelneLaeufe(commits, alle)
    const nimmZurueck = ({ shas, ziele }) => probiere(ziele, commits.filter((c) => shas.includes(c.sha)), true)
    stand.einzeln = sucheEinzeln(mengen, { bautMitAllen: () => { saeubere(cwd); return bauen() }, nimmZurueck, zeitReicht })
    if (stand.einzeln.gefunden) return { art: 'zurueckgenommen', dateien: stand.einzeln.gefunden.ziele.map(([d]) => d).sort(), ...stand, laeufe: laeufeIn(seitRuecknahme(commits)) }
  }
  return { art: aufBasis(alle) ? 'zurueckgenommen' : 'bleibt-rot', dateien: alle, ...stand }
}

// Ein Einzelversuch beginnt nur, wenn danach noch Zeit für „alle“ bleibt: sonst risse er die Jobfrist, `main` bliebe rot, und der nächste Lauf versuchte dasselbe.
// Gemessen an 60 roten Läufen (12.–22.12.2026): „alle“ samt Commit und Prüfketten höchstens 19:16 min, im Median 11:42; ein Bau rund 1 min. Der Datensatzbau
// bricht rund 3 min nach Jobbeginn ab (40 min Rest), eine Prüfung danach erst nach 10 bis 31 min.
const ALLE_MINUTEN = 20
const EINZELN_MINUTEN = 12

/** Restminuten bis zur Jobfrist (`BAU_FRIST_EPOCH`, Schritt „Jobfrist merken“ in bestand-bauen.yml); ohne sie (Handlauf) unbegrenzt. */
export const restMinuten = (env, jetzt) => (env.BAU_FRIST_EPOCH ? Number(env.BAU_FRIST_EPOCH) / 60 - jetzt / 60000 : Infinity)
export const zeitFuerEinzelversuch = (rest) => rest >= ALLE_MINUTEN + EINZELN_MINUTEN
/** Minuten für Commit und Prüfketten eines Einzelversuchs; der Rest bleibt „alle“ vorbehalten. */
export const commitMinuten = (rest) => Math.min(20, Math.max(1, rest - ALLE_MINUTEN))

/** Exit 0 des Befehls; `timeout` beendet bei der Frist die ganze Prozessgruppe, sonst liefe ein abgebrochener Commit neben dem nächsten Versuch weiter. */
export function lauf(befehl, env, minuten) {
  console.log(`Sammler-Zurücknahme: höchstens ${Math.round(minuten)} min für ${befehl}`)
  try {
    execFileSync('bash', ['-c', `timeout -k 10 ${Math.round(minuten * 60)} bash -c "$SZN_BEFEHL"`], { stdio: 'inherit', windowsHide: true, timeout: (minuten + 1) * 60 * 1000, env: { ...env, SZN_BEFEHL: befehl } })
    return true
  } catch (fehler) {
    if (fehler.status === 124) console.log(`Sammler-Zurücknahme: nach ${Math.round(minuten)} min abgebrochen: ${befehl}`)
    return false
  }
}

const kurz = (shas) => shas.map((s) => s.slice(0, 8)).join(', ')

/** Jeder Einzelversuch mit Ergebnis; ohne Treffer der Grund. */
export function einzelnZeile({ versuche, grund }) {
  const je = versuche.map((v) => `ohne ${kurz(v.shas)}: ${v.ergebnis}`)
  return `Sammler-Zurücknahme einzeln: ${[...je, ...(grund ? [grund] : [])].join('; ')}`
}

/** Was zurückgehalten ist und warum, eine Zeile für die Warnung des Laufs. */
export function meldung({ art, dateien, laeufe, einzeln, wahl }) {
  if (art === 'bleibt-rot') return `nichts zurückgenommen, auch ohne die ${laeufe.length} Sammler-Läufe wird main nicht grün`
  if (einzeln?.gefunden) {
    const { shas } = einzeln.gefunden
    const bleiben = laeufe.filter((s) => !shas.includes(s))
    return `${shas.length} von ${laeufe.length} Sammler-Läufen zurückgenommen (${kurz(shas)}; ${dateien.length} Dateien), Grund: mit ihnen bricht der Bau ab, ohne sie ist er grün. Erhalten bleiben ${bleiben.length}${bleiben.length ? `: ${kurz(bleiben)}` : ''}`
  }
  if (einzeln) return `alle ${laeufe.length} Sammler-Läufe zurückgenommen (${kurz(laeufe)}; ${dateien.length} Dateien), kein einzelner ist als Ursache belegt: ${einzeln.grund}`
  return `${dateien.length} von ${wahl.zahlAlle} Dateien aus ${laeufe.length} Sammler-Läufen zurückgenommen: ${wahl.grund}${wahl.engRot ? ', enge Auswahl blieb rot' : ''}`
}

/** Jeder Verwerfungspfad mit Zahl und Namen: fremd geänderte Dateien bleiben stehen, `ruecknahmen` zählen nicht als fremd. */
export function ausgelassenZeile({ fremd, keinDatenpfad, ruecknahmen }) {
  const namen = (l) => (l.length ? `: ${l.join(', ')}` : '')
  return `Sammler-Zurücknahme ausgelassen: ${fremd.length} Dateien mit fremder Änderung${namen(fremd)}; ${keinDatenpfad.length} außerhalb von data/ oder in data/cache${namen(keinDatenpfad)}; ${ruecknahmen} frühere Rücknahme-Commits nicht als fremd gezählt`
}

function main(argv, env) {
  const i = argv.indexOf('--basis')
  const basis = i >= 0 ? argv[i + 1] : ''
  if (!basis) {
    console.error('Aufruf: node tools/sammler-zuruecknehmen.mjs --basis <sha>')
    return 2
  }
  const bauBefehl = env.SZN_BAU || 'npm run data:build'
  const commitBefehl = env.SZN_COMMIT || 'bash tools/commit-data.sh "$SZN_NACHRICHT"'
  const rest = () => restMinuten(env, Date.now())
  const { ids, grund } = liesSchuldige(env)
  if (!ids?.length) console.log(`Sammler-Zurücknahme: ${grund}, es gelten alle Sammler-Dateien`)
  const erg = zuruecknehmen({
    cwd: process.cwd(),
    basis,
    schuldige: ids,
    zeitReicht: () => zeitFuerEinzelversuch(rest()),
    bauen: () => lauf(bauBefehl, env, 10),
    committen: (text, einzeln) => lauf(commitBefehl, { ...env, BAU_LAUF: '1', SZN_NACHRICHT: text }, einzeln ? commitMinuten(rest()) : 20),
  })
  if (erg.wahl) console.log(auswahlZeile(erg.wahl))
  if (erg.einzeln) console.log(einzelnZeile(erg.einzeln))
  if (erg.wahl) console.log(`::warning title=Sammler-Zurücknahme::${meldung(erg)}`)
  console.log(`Sammler-Zurücknahme: ${erg.art} (${erg.dateien.length} Dateien: ${erg.dateien.join(', ') || '-'})`)
  console.log(ausgelassenZeile(erg.ausgelassen))
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2), process.env))
