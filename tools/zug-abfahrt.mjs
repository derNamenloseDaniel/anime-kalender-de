/**
 * Abfahrt des Sammelzugs (Daniel, 01.12.2026): Tagesgrenze, Bot-Stand nach grüner Kette nachholen, Nachzug. Aufgerufen aus tools/zug-fahrt.mjs.
 *  - Jede Fahrt endet in einem Merge-Commit `Merge branch 'main' into zug` der Kennung anime-kalender-zug (zug-fahrt.yml setzt sie); gezählt wird dieser
 *    Commit auf origin/main seit Berliner Mitternacht, höchstens TAGES_GRENZE je Tag. Die Grenze gilt der Webseite (28.12.2026): eine Fahrt, deren Fracht nur
 *    aus Erweiterungs-Dateien bestand (tools/pr-nur-erweiterung.mjs), zählt nicht, ebenso wenig ein Erweiterungs-PR, der direkt nach main ging.
 *  - Ein Start von Hand darf keiner geplanten Fahrt des Tages den Platz nehmen (handstartSperre).
 *  - Ist main während der Kette weitergelaufen und stammt alles Neue von Daten-Bots auf Bot-Pfaden, wird „geprüfter Kopf plus neues main“ gemergt und ohne
 *    --force geschoben (keine neue Kette: die Bots schreiben nur erzeugte Daten). Fremde Commits oder ein Konflikt außerhalb der erzeugten Dateien: keine
 *    Fahrt, Grund ins Log. Konflikte nur in erzeugten Dateien löst der Stand von main (tools/zug-bau-dateien.mjs), auch beim Nachzug; die News-Historie
 *    wird zusammengeführt (tools/zug-zusammenfuehren.mjs), das Log nennt es mit „ACHTUNG“. Senkt der Bestandsbau dabei eine Grenzdatei unter tools/, fährt der
 *    Zug nur, wenn der zusammengeführte Stand sie einhält (tools/zug-ratschen.mjs).
 *  - Nach dem Schieben holt der Nachzug main in den Zug, damit die nächste Fahrt nichts doppelt trägt.
 */
import { berlinTagesanfang } from './berlin-tagesanfang.mjs'
import { nurErweiterungGit } from './pr-nur-erweiterung.mjs'
import { loeseMergeKonflikt, nenne } from './zug-bau-dateien.mjs'
import { RATSCHEN, formFehler, hebtAn, istGrenzdatei, rechneNach } from './zug-ratschen.mjs'
import { zusammenText } from './zug-zusammenfuehren.mjs'

export const TAGES_GRENZE = 12
/** Geplante Starte (UTC-Stunden) des Weckers, gleich `stunden` von zug-fahrt.yml in shared/weckplan.ts (Test: tools/worker-wecker.test.ts); hier noch einmal, weil der Lauf ohne tsx startet. */
export const TAKT_STUNDEN_UTC = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]
/** So lange nach ihrer Uhrzeit gilt eine geplante Fahrt noch als ausstehend: Ihr Lauf kann in der Warteschlange hinter dem Handstart stehen (Frist des Jobs: 10 min). */
export const TAKT_NACHLAUF_MS = 10 * 60_000
export const FAHRT_MERGE = "Merge branch 'main' into zug"
export const ZUG_KENNUNG = 'anime-kalender-zug'
export const BOT_MERGE = 'Merge: geprüfter Zug-Kopf plus Bot-Stand von main'
export const NACHZUG = 'Nachzug: main in den Zug'

// Autoren der Bot-Commits auf main, gemessen 24.11.–01.12.2026 (git log origin/main, %an; 662 von 1115 Commits).
export const BOT_AUTOREN = ['anime-kalender-daten[bot]', 'github-actions[bot]', 'anime-kalender-bot']
const BOT_PRAEFIXE = ['public/data/', 'public/og/', 'daniel-zum-abarbeiten/', 'extension/offene-']

/** Erzeugte Daten, die Bots ohne Kette schreiben dürfen; data/curated/ ist Handpflege und zählt nicht dazu. */
export function istBotPfad(datei) {
  if (datei === 'extension/manifest.json') return true
  if (datei.startsWith('data/')) return !datei.startsWith('data/curated/')
  return BOT_PRAEFIXE.some((p) => datei.startsWith(p))
}

/** Format für `git log --name-only`, das leseCommits liest. */
const LOG_FORMAT = '--format=%x01%H%x09%an%x09%an <%ae>%x09%cn <%ce>%x09%P%x09%s'

/** Commits aus einem Log mit LOG_FORMAT: { sha, autor, verfasser, einreicher, eltern, betreff, dateien }. */
export function leseCommits(log) {
  return log.split('\x01').slice(1).map((block) => {
    const [kopf, ...rest] = block.split('\n')
    const [sha, autor, verfasser, einreicher, eltern, ...betreff] = kopf.split('\t')
    return { sha, autor, verfasser, einreicher, eltern: eltern.split(' ').filter(Boolean), betreff: betreff.join('\t'), dateien: rest.map((z) => z.trim()).filter(Boolean) }
  })
}

/** Commits (leseCommits), die kein Bot-Commit auf Bot-Pfaden sind, je { sha, grund }. Grenzdateien (tools/zug-ratschen.mjs) darf nur der Bestandsbau. */
export function fremdeCommits(commits) {
  const fremd = []
  for (const c of commits) {
    const form = c.dateien.some(istGrenzdatei) ? formFehler(c) : ''
    const ausserhalb = c.dateien.find((d) => !istBotPfad(d) && (form !== '' || !istGrenzdatei(d)))
    if (!BOT_AUTOREN.includes(c.autor)) fremd.push({ sha: c.sha, grund: `Autor ${c.autor}` })
    else if (ausserhalb) fremd.push({ sha: c.sha, grund: `Pfad ${ausserhalb}${istGrenzdatei(ausserhalb) ? `, ${form}` : ''}` })
  }
  return fremd
}

/**
 * Fahrten, die heute (Berliner Tag) auf main angekommen sind: { gezaehlt, nurErweiterung }. Fracht einer Fahrt = ihr Commit gegen den Stand von main, den sie
 * hereinholte (zweiter Elternteil). Ist die Fracht unlesbar oder leer, zählt die Fahrt.
 */
export function fahrtenHeute(git, jetzt) {
  const log = git(['log', 'origin/main', `--since=${berlinTagesanfang(jetzt)}`, `--committer=${ZUG_KENNUNG}`, '--format=%H%x09%s'])
  const fahrten = log.split('\n').map((z) => z.split('\t')).filter(([, betreff]) => betreff === FAHRT_MERGE)
  const nurErweiterung = fahrten.filter(([sha]) => nurErweiterungGit(git, `${sha}^2`, sha).ja).length
  return { gezaehlt: fahrten.length - nurErweiterung, nurErweiterung }
}

/** Beginn des nächsten Berliner Tages: 36 h nach Mitternacht liegt auch am 23- und am 25-Stunden-Tag im nächsten Tag. */
const naechsteMitternacht = (jetzt) => new Date(berlinTagesanfang(new Date(Date.parse(berlinTagesanfang(jetzt)) + 36 * 3600_000)))

/** Geplante Fahrten des Berliner Tages, die noch ausstehen (Startzeiten): spätestens vor TAKT_NACHLAUF_MS fällig und vor Mitternacht. */
export function ausstehendeFahrten(jetzt) {
  const ende = naechsteMitternacht(jetzt).getTime()
  const stunde = 3600_000
  const starte = []
  for (let t = Math.floor(jetzt.getTime() / stunde) * stunde; t < ende; t += stunde) {
    if (TAKT_STUNDEN_UTC.includes(new Date(t).getUTCHours()) && t > jetzt.getTime() - TAKT_NACHLAUF_MS) starte.push(new Date(t))
  }
  return starte
}

const berlinUhr = (zeit) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(zeit)

/**
 * Start von Hand (28.12.2026: 7 Fahrten nach Takt, 5 von Hand, danach fiel jede geplante bis Mitternacht aus): null = erlaubt, sonst die Meldung. Abgewiesen,
 * wenn nach dieser Fahrt nicht mehr jede ausstehende geplante unter die Tagesgrenze passt. Solange das gilt, erreicht keine geplante Fahrt die Grenze.
 */
export function handstartSperre(heute, jetzt) {
  const offen = ausstehendeFahrten(jetzt)
  if (heute + 1 + offen.length <= TAGES_GRENZE) return null
  const naechste = offen.find((t) => t > jetzt)
  const wann = naechste ? `nächste geplante Fahrt ${berlinUhr(naechste)} Uhr (Berlin)` : 'die letzte geplante Fahrt des Tages startet gerade'
  return `Von Hand gestartete Fahrt abgewiesen: ${heute} von ${TAGES_GRENZE} Fahrten heute, ${offen.length} geplante stehen noch aus, diese nähme einer den Platz; ${wann}`
}

const fehlerText = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]

/**
 * Was heute nicht in die Tagesgrenze zählt, als Logzeile: Fahrten nur mit Erweiterungs-Dateien und Erweiterungs-PRs, die direkt nach main gingen (nach
 * Dateien geprüft; ohne Daten-Bot, Fahrt und Label `ausnahme`). Nur Auskunft: ein Lesefehler hält die Fahrt nicht auf.
 */
export function erweiterungsZeile({ gh, git }, jetzt, label, fahrten) {
  let merges
  try {
    const suche = `merged:>=${berlinTagesanfang(jetzt)} -author:app/anime-kalender-daten -head:zug-fahrt -label:${label}`
    const liste = JSON.parse(gh(['pr', 'list', '--base', 'main', '--state', 'merged', '--search', suche, '--limit', '100', '--json', 'number,mergeCommit']))
    const nummern = liste.filter((p) => p.mergeCommit?.oid && nurErweiterungGit(git, `${p.mergeCommit.oid}^`, p.mergeCommit.oid).ja).map((p) => `#${p.number}`)
    merges = `${nummern.length}${nummern.length > 0 ? ` (${nummern.join(', ')})` : ''}`
  } catch (e) {
    merges = `nicht lesbar: ${fehlerText(e)}`
  }
  return `Nicht gezählt heute: Fahrten nur mit Erweiterung: ${fahrten}; Erweiterungs-PRs direkt auf main: ${merges}`
}

/**
 * Ausnahmen am Zug vorbei (Basis main, Label `ausnahme`), heute (Berliner Tag) gemergt, als Logzeile. Nur Auskunft: ein Lesefehler hält die Fahrt nicht auf,
 * die Zeile nennt dann die Ursache.
 */
export function ausnahmenZeile(gh, jetzt, label) {
  const titel = 'Ausnahmen heute (Berliner Tag)'
  let liste
  try {
    liste = JSON.parse(gh(['pr', 'list', '--base', 'main', '--state', 'merged', '--label', label, '--search', `merged:>=${berlinTagesanfang(jetzt)}`, '--limit', '100', '--json', 'number']))
  } catch (e) {
    return `${titel}: nicht lesbar: ${fehlerText(e)}`
  }
  return `${titel}: ${liste.length}${liste.length > 0 ? ` (${liste.map((p) => `#${p.number}`).join(', ')})` : ''}`
}

/** Merge im losgelösten Kopf; Konflikt außerhalb der erzeugten Dateien: abgebrochen, { dateien }, sonst { kopf, botDateien, zusammen } (was von main kam, was zusammengeführt wurde). */
function mergeAuf(git, basis, text) {
  git(['checkout', '-q', '--detach', basis])
  let geloest = { botDateien: [], zusammen: [] }
  try {
    git(['merge', '--no-edit', '-m', text, 'origin/main'])
  } catch (e) {
    const r = loeseMergeKonflikt(git)
    if (r.dateien) return { dateien: r.dateien.length > 0 ? r.dateien : [fehlerText(e)] }
    geloest = r
  }
  return { kopf: git(['rev-parse', 'HEAD']).trim(), ...geloest }
}

/**
 * main ist seit dem geprüften Kopf weitergelaufen: nur Bot-Commits auf Bot-Pfaden → Merge `BOT_MERGE` und Push ohne --force (abgelehnt: einmal neu lesen).
 * Hat der Bestandsbau dabei Grenzen gesenkt, muss der gemergte Stand sie einhalten (tools/zug-ratschen.mjs).
 * Rückgabe { art: 'geholt', kopf, grenzen } oder { art: 'nein', grund }.
 */
export function holeBotStand(git, zugKopf) {
  let grund = ''
  for (let versuch = 1; versuch <= 2; versuch++) {
    git(['fetch', '--quiet', 'origin', 'main'])
    const commits = leseCommits(git(['log', LOG_FORMAT, '--name-only', '--diff-merges=first-parent', `${zugKopf}..origin/main`]))
    const fremd = fremdeCommits(commits)
    if (fremd.length > 0) return { art: 'nein', grund: `fremde Commits auf main: ${fremd.map((f) => `${f.sha.slice(0, 9)} (${f.grund})`).join(', ')}` }
    const angehoben = hebtAn(git, commits)
    if (angehoben) return { art: 'nein', grund: angehoben }
    const merge = mergeAuf(git, zugKopf, BOT_MERGE)
    if (merge.dateien) return { art: 'nein', grund: `Konflikt mit dem Bot-Stand in: ${merge.dateien.join(', ')}` }
    const grenzen = git(['diff', '--no-renames', '--name-only', zugKopf, merge.kopf, '--', ...Object.keys(RATSCHEN)]).split('\n').filter(Boolean)
    const gerissen = grenzen.length > 0 ? rechneNach(git, merge.kopf, grenzen) : ''
    if (gerissen) return { art: 'nein', grund: gerissen }
    try {
      git(['push', 'origin', `${merge.kopf}:refs/heads/main`])
      return { art: 'geholt', kopf: merge.kopf, botDateien: merge.botDateien, zusammen: merge.zusammen, grenzen }
    } catch (e) {
      grund = `Push abgelehnt (${fehlerText(e)})`
    }
  }
  return { art: 'nein', grund: `${grund}, zweimal: main läuft weiter` }
}

/** Nach dem Schieben: main in den Zug (Fast-Forward, sonst Merge `NACHZUG`), ohne --force; abgelehnt einmal neu. Rückgabe { zeile, alarm }. */
export function nachzug(git) {
  let grund = ''
  for (let versuch = 1; versuch <= 2; versuch++) {
    git(['fetch', '--quiet', 'origin', 'main', 'zug'])
    const mainKopf = git(['rev-parse', 'origin/main']).trim()
    let ziel = mainKopf
    let geloest = ''
    try {
      git(['merge-base', '--is-ancestor', 'origin/zug', mainKopf])
    } catch {
      const merge = mergeAuf(git, 'origin/zug', NACHZUG)
      if (merge.dateien) return { zeile: `ALARM Nachzug: Konflikt beim Holen von main in den Zug (${merge.dateien.join(', ')}), der Zug hält an`, alarm: true }
      ziel = merge.kopf
      if (merge.botDateien.length > 0) geloest = `; Konflikt gelöst, vom Stand main übernommen: ${nenne(merge.botDateien)}`
      if (merge.zusammen.length > 0) geloest += `; ${zusammenText(merge.zusammen)}`
    }
    try {
      git(['push', 'origin', `${ziel}:refs/heads/zug`])
      return { zeile: `Nachzug: zug steht auf ${ziel.slice(0, 9)} (${ziel === mainKopf ? 'gleich main' : 'main hineingemergt'})${geloest}`, alarm: false }
    } catch (e) {
      grund = fehlerText(e)
    }
  }
  return { zeile: `ALARM Nachzug: Push auf zug zweimal abgelehnt (${grund}), der Zug hält an`, alarm: true }
}
