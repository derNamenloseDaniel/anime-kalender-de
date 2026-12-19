/**
 * Katalog-Titel für `bau-vergleich.mjs`: Der Ersatz-Cache entsteht aus `public/data/titles.json` der Basis. Ein Titel, der
 * nur im AniList-Katalog steht (z. B. in `ohne-synchro.json`, nicht in `titles.json`), fehlt ihm; der echte Bau
 * übernimmt ihn trotzdem (`mitAnkuendigung`, `pipeline/bau/grundlagen.ts`). Eine Datenänderung an ihm zeigte im Vergleich
 * „keine Wirkung“ und würde als „wirkungslos“ gelesen. Hier stehen die Kennungen der geänderten Handdateien, die der Ersatz
 * nicht kennt, als Zeile „nicht mitgemessen (nur Katalog)“; ein Hinweis, kein Fehler (Exit-Code bleibt).
 */

const MAX_ZEILEN = 20
// `anilistId: 1`, `"anilistId": 1`, `"titleId": 1` (Handdateien in YAML und JSON).
const KENNUNG = /\b(?:anilistId|titleId)"?\s*:\s*(\d+)\b/g

/** Kennungen aus den hinzugefügten Zeilen eines `git diff -U0` (aufsteigend, ohne Doppelte). */
export function kennungenAusDiff(diff) {
  const ids = new Set()
  for (const zeile of String(diff).split('\n')) {
    if (!zeile.startsWith('+') || zeile.startsWith('+++')) continue
    for (const m of zeile.matchAll(KENNUNG)) ids.add(Number(m[1]))
  }
  return [...ids].sort((a, b) => a - b)
}

/** Kennungen, die der Kandidat seit der Merge-Basis in Dateien unter `data/` (ohne `data/cache/`) hinzufügt oder ändert. */
export function geaenderteKennungen(git, basis, kandidat) {
  const diff = git('-c', 'core.quotepath=off', 'diff', '-U0', '--no-renames', `${basis}...${kandidat}`, '--', 'data', ':(exclude)data/cache')
  return kennungenAusDiff(diff)
}

/** Kennungen, die der Bestand der Basis (`titles.json`) nicht führt: im Ersatz-Cache nur über den Katalog erreichbar. */
export function nurKatalog(kennungen, titelIds) {
  const da = new Set(titelIds)
  return kennungen.filter((id) => !da.has(id))
}

/** Ausgabezeilen; leer, wenn alle Kennungen im Bestand stehen. `mitKatalog`: der Bau läuft mit --katalog. */
export function katalogZeilen(fehlende, mitKatalog) {
  const grund = mitKatalog
    ? 'nur Katalog, gemessen nur wenn anilist-katalog.json sie enthält'
    : 'nur Katalog, ohne --katalog nicht im Ersatz-Cache'
  const zeilen = fehlende.slice(0, MAX_ZEILEN).map((id) => `nicht mitgemessen (nur Katalog): ${id} — ${grund}`)
  if (fehlende.length > MAX_ZEILEN) zeilen.push(`nicht mitgemessen (nur Katalog): … und ${fehlende.length - MAX_ZEILEN} weitere`)
  return zeilen
}

/** Alles zusammen: Zeilen für die Ausgabe des Vergleichs. `git` ist die Git-Funktion des Aufrufers. */
export function katalogHinweise(git, basis, kandidat, mitKatalog) {
  try {
    const kennungen = geaenderteKennungen(git, basis, kandidat)
    if (!kennungen.length) return []
    const titel = JSON.parse(git('show', `${basis}:public/data/titles.json`))
    return katalogZeilen(nurKatalog(kennungen, titel.map((t) => t.id)), mitKatalog)
  } catch (fehler) {
    // Nur Hinweis: ein Fehler hier bricht den Vergleich nicht ab (Exit-Codes unverändert).
    const grund = String(fehler?.message ?? fehler).split('\n')[0].slice(0, 200)
    return [`Katalog-Hinweis nicht prüfbar: ${grund}`]
  }
}

/** Gibt die Hinweise zeilenweise über `ausgabe` aus; so ruft `bau-vergleich.mjs` sie auf. */
export function katalogHinweiseAusgeben(git, basis, kandidat, mitKatalog, ausgabe) {
  for (const zeile of katalogHinweise(git, basis, kandidat, mitKatalog)) ausgabe(zeile)
}
