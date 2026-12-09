/**
 * Schreiblast des GitHub-Kontos: Läufe, PRs, Kommentare, Commits auf main und Dispatches je Tag und Identität, dazu die Wache gegen das Tagesbudget.
 * Anlass: Das Personenkonto war am 28.11.2026 als „spammy“ markiert (Actions/Pages gesperrt, seit 29.11. frei); Wachstum soll früh auffallen.
 * Kein gh-Aufruf hier außer über die übergebene Funktion (Test mit Attrappen). Wachzeilen: `laeufe-aufraeumen.mjs`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tagBerlin, tagesBeginnMs, tagPlus } from './tageskennzahlen-rechnen.mjs'

/** Tagesbudget (Daniel, Auftrag tagesbudget-3011, 30.11.2026; PRs seit 09.12.2026 80 = ~20 Daten-Bot + 60 Orchester-Nachtgrenze, Daniel „e156 ja 60“ + „und permanent lösen“); Schlüssel = Feldnamen in `zaehleJeIdentitaet`. */
export const BUDGET = { commits: 30, prs: 80, kommentare: 80, laeufe: 500 }
export const NAMEN = { commits: 'Commits', prs: 'PRs', kommentare: 'Kommentare', laeufe: 'Läufe' }
export const IDENTITAETEN = ['person', 'app-bot', 'github-actions[bot]', 'claude[bot]']
/** Konten, nach denen Läufe gefragt werden (`actor`); das Personenkonto ist der Eigner des Repos. */
const APP_BOT = 'anime-kalender-daten[bot]'
export const CACHE_MIN = 30

/** Identität eines Logins: Bot-Namen bleiben, die Daten-App heißt `app-bot`, alles ohne `[bot]` ist das Personenkonto. */
export function identitaet(login) {
  if (login === 'github-actions[bot]' || login === 'claude[bot]') return login
  return String(login ?? '').endsWith('[bot]') ? 'app-bot' : 'person'
}

const leer = () => ({ laeufe: 0, prs: 0, kommentare: 0, commits: 0, dispatches: 0 })

/** UTC-Grenzen des Berlin-Tages als ISO-Zeitpunkte [von, bis). */
export function tagesFenster(tag) {
  const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z') // die Lauf-API nimmt Zeitpunkte ohne Millisekunden
  return [iso(tagesBeginnMs(tag)), iso(tagesBeginnMs(tagPlus(tag, 1)))]
}

/** Zählt die Einträge `[{ login, zeit }]` des Tages je Identität in das Feld `feld` von `summe` (Zeit im Berlin-Tag, sonst übersprungen). */
function zaehleEintraege(summe, eintraege, feld, tag) {
  for (const e of eintraege) if (tagBerlin(e.zeit) === tag) summe[identitaet(e.login)][feld]++
}

/**
 * Je Identität die fünf Zähler eines Tages. `quelle`: `prs` (alle PRs mit `author`, `createdAt`), `kommentare(tag)` und `commits(tag)` als
 * `[{ login, zeit }]`, `laeufe(konto, tag, event?)` als Gesamtzahl. Läufe/Dispatches fragt die API je Konto (`actor`), nicht je Eintrag.
 */
export function zaehleJeIdentitaet(tag, quelle, eigner) {
  const summe = Object.fromEntries(IDENTITAETEN.map((i) => [i, leer()]))
  zaehleEintraege(summe, quelle.prs.map((p) => ({ login: p.author, zeit: p.createdAt })), 'prs', tag)
  zaehleEintraege(summe, quelle.kommentare(tag), 'kommentare', tag)
  zaehleEintraege(summe, quelle.commits(tag), 'commits', tag)
  const konten = { person: eigner, 'app-bot': APP_BOT, 'github-actions[bot]': 'github-actions[bot]', 'claude[bot]': 'claude[bot]' }
  for (const [ident, konto] of Object.entries(konten)) {
    summe[ident].laeufe = quelle.laeufe(konto, tag)
    summe[ident].dispatches = quelle.laeufe(konto, tag, 'workflow_dispatch')
  }
  return summe
}

/** Summe über alle Identitäten, nur die vier budgetierten Größen (Läufe: je Konto gefragt, ein Lauf kann bei zwei Konten zählen, daher dort besser die Gesamtzahl nehmen). */
export function gesamt(jeIdentitaet) {
  return Object.fromEntries(Object.keys(BUDGET).map((g) => [g, Object.values(jeIdentitaet).reduce((s, w) => s + w[g], 0)]))
}

/** Wachzeilen: `ALARM` ab dem Doppelten des Budgets, `WARNUNG` ab dem Budget; nichts darunter. Format fest: „<Größe> <ist>/<budget>“. */
export function urteilZeilen(werte, budget = BUDGET) {
  const zeilen = []
  for (const [g, grenze] of Object.entries(budget)) {
    const ist = werte[g]
    if (ist > 2 * grenze) zeilen.push(`ALARM Schreiblast: ${NAMEN[g]} ${ist}/${grenze}`)
    else if (ist >= grenze) zeilen.push(`WARNUNG Schreiblast: ${NAMEN[g]} ${ist}/${grenze}`)
  }
  return zeilen
}

/** Anzahl aus einer `gh api -i`-Antwort mit `per_page=1`: Seitenzahl der `rel="last"`-Adresse, sonst Länge der Liste (0 oder 1). */
export function anzahlAusAntwort(text) {
  const [kopf, ...rest] = text.split(/\r?\n\r?\n/)
  const letzte = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(kopf)
  if (letzte) return Number(letzte[1])
  const koerper = JSON.parse(rest.join('\n\n') || '[]')
  return Array.isArray(koerper) ? koerper.length : koerper.total_count
}

/**
 * Heutige Gesamtwerte mit vier Abfragen: Commits auf main, PRs (Search), Kommentare (`since` = zuletzt geändert, zählt also leicht zu viel), Läufe.
 * `gh` bekommt die Argumentliste und gibt den Text zurück.
 */
export function messeHeute(gh, repo, jetzt) {
  const [von] = tagesFenster(tagBerlin(jetzt))
  const zahl = (pfad) => anzahlAusAntwort(gh(['api', '-i', pfad]))
  return {
    commits: zahl(`repos/${repo}/commits?sha=main&since=${von}&per_page=1`),
    prs: zahl(`search/issues?q=${encodeURIComponent(`repo:${repo} is:pr created:>=${von}`)}&per_page=1`),
    kommentare: zahl(`repos/${repo}/issues/comments?since=${von}&per_page=1`),
    laeufe: zahl(`repos/${repo}/actions/runs?created=${encodeURIComponent(`>=${von}`)}&per_page=1`),
  }
}

/** Zwischenspeicher: nur gültig, wenn jünger als `CACHE_MIN` und vom selben Berlin-Tag. */
function ausCache(speicher, jetzt) {
  if (!existsSync(speicher)) return null
  try {
    const c = JSON.parse(readFileSync(speicher, 'utf8'))
    const frisch = jetzt - c.zeit < CACHE_MIN * 60_000 && jetzt >= c.zeit && tagBerlin(c.zeit) === tagBerlin(jetzt)
    return frisch ? c.werte : null
  } catch (fehler) {
    console.error(`Schreiblast-Zwischenspeicher unlesbar (${fehler.message}), wird neu gemessen`)
    return null
  }
}

/** Wachzeilen der Schreiblast (höchstens 4 Abfragen, Ergebnis 30 min im Zwischenspeicher); Abruffehler wird eine Zeile, kein Abbruch. */
export function schreiblastZeilen(gh, repo, jetzt, speicher) {
  try {
    let werte = ausCache(speicher, jetzt)
    if (!werte) {
      werte = messeHeute(gh, repo, jetzt)
      writeFileSync(speicher, JSON.stringify({ zeit: jetzt, werte }))
    }
    return urteilZeilen(werte)
  } catch (fehler) {
    return [`SCHREIBLAST? Messung nicht lesbar: ${String(fehler.message).split('\n')[0]}`]
  }
}
