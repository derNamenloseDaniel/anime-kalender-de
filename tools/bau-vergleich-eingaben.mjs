/**
 * Eingaben, die `tools/bau-vergleich.mjs` nicht mitmisst, und die TV-Zuordnung, die es mitmisst (N-701, 19.12.2026).
 *
 * Der Ersatz-Cache hat nur die AniList-Dateien (`anilist-by-id`, `anilist-media`, `dub-confidence`, bei `--katalog` den Katalog). Alles andere,
 * was der Bau braucht, liegt im Repo (`data/`, auch `data/tv-programm.json`) und ist in beiden Bauten gleich da. Eine Cache-Datei, die der
 * Bau braucht (`data/cache-register.json`, `bauBraucht`) und die der Ersatz nicht schreibt, lief bisher still leer: ein „gleich“ sagte dazu nichts.
 * Jetzt steht dafür eine Zeile „nicht mitgemessen: …“ im Ergebnis. Die TV-Zeile zählt aus beiden Bauten, damit ein „gleich“ an TV-Terminen
 * sichtbar bleibt (Termine, Folgennummern aus der Liste statt aus dem Zählen: Releases mit `folgenBelegt`).
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Bauschritte, die ohne die Cache-Datei leer laufen, in Worten (Quelle: `fehlt` im Register und die Lesestellen unter `pipeline/bau/`). */
const SCHRITT = {
  'anilist-katalog.json': 'Katalogpfad (ohne-synchro.json, Sendeplatz-Suche, Umzugs-Riegel, Eltern-Kanten)',
}

/** Zeilen „nicht mitgemessen: …“ für jede vom Bau gebrauchte Cache-Datei, die der Ersatz-Cache nicht geschrieben hat. */
export function nichtMitgemessen(register, geschrieben) {
  const da = new Set(geschrieben)
  return Object.entries(register?.dateien ?? {})
    .filter(([name, e]) => e.bauBraucht === true && !da.has(name))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, e]) => {
      const schritt = SCHRITT[name] ?? name
      const folge = (e.fehlt ?? '').split(';')[0]
      const wie = name === 'anilist-katalog.json' ? ' Mit --katalog bauen.' : ''
      return `nicht mitgemessen: ${schritt} — ${name} fehlt im Ersatz-Cache (${folge}); ein „gleich“ sagt dazu nichts.${wie}`
    })
}

/**
 * Zählt die Fernsehtermine einer Ausgabe: alle, und die mit Folgennummer aus einer Liste. „Aus einer Liste“ sagt das Release (`folgenBelegt`, `tvReleaseAusGruppe`).
 * Am Termin steht dazu nichts: `episodeCountAssumed` setzt `sichtungsZahl` bei jedem TV-Release, auch bei Listennummern (es meint den Nenner, nicht die Nummer).
 */
export function tvStand(events, releases) {
  const belegt = new Set((releases ?? []).filter((r) => r.platform === 'tv' && r.folgenBelegt === true).map((r) => r.slug))
  const tv = (events ?? []).filter((e) => e.platform === 'tv')
  return { termine: tv.length, mitNummer: tv.filter((e) => e.episode !== undefined && belegt.has(e.releaseSlug)).length }
}

/** Die Zeile zur TV-Zuordnung: immer da, auch bei „gleich“; ändert sich etwas, steht es mit Pfeil. */
export function tvZeile(basis, kandidat) {
  const teil = (a, b, was) => (a === b ? `${a} ${was}` : `${a} → ${b} ${was}`)
  const gleich = basis.termine === kandidat.termine && basis.mitNummer === kandidat.mitNummer
  return `TV-Zuordnung (data/tv-programm.json, in beiden Bauten): ${teil(basis.termine, kandidat.termine, 'Termine')}, ${teil(basis.mitNummer, kandidat.mitNummer, 'mit Folgennummer aus der Liste')}${gleich ? ' (unverändert)' : ''}`
}

/** `data/cache-register.json` der Basis; fehlt es dort (ältere Basis), gilt „nichts gebraucht“, jeder andere Fehler wird geworfen. */
export function liesRegister(git, sha) {
  try {
    return JSON.parse(git('show', `${sha}:data/cache-register.json`))
  } catch (fehler) {
    if (/does not exist in|exists on disk, but not in/.test(`${fehler.stderr ?? ''}${fehler.message ?? ''}`)) return {}
    throw fehler
  }
}

/** Liest `public/data/events.json` und `releases.json` einer Ablage; fehlt eine (der Bau hat sie nicht geändert), ist die Zählung nicht möglich (`undefined`). */
export function liesTvStand(ablage) {
  const datei = (name) => join(ablage, 'public/data', name)
  if (!existsSync(datei('events.json')) || !existsSync(datei('releases.json'))) return undefined
  const liste = (name, feld) => {
    const roh = JSON.parse(readFileSync(datei(name), 'utf8'))
    return Array.isArray(roh) ? roh : roh[feld]
  }
  return tvStand(liste('events.json', 'events'), liste('releases.json', 'releases'))
}

/** `tvZeile` für zwei Ablagen oder der Hinweis, dass eine Seite die Datei nicht geschrieben hat. */
export function tvZeileFuerAblagen(a, b) {
  const [x, y] = [liesTvStand(a), liesTvStand(b)]
  if (!x || !y) return 'TV-Zuordnung: nicht gezählt — eine Seite hat public/data/events.json oder releases.json nicht geschrieben.'
  return tvZeile(x, y)
}
