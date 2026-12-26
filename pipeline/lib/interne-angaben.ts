/**
 * **Keine Angabe aus der Pflege in veröffentlichten Daten** (26.10.2026): „laut Daniels Sichtung“ stand in einer Notiz und im Panel.
 * Geprüft wird nach Feldern, nicht nach Wörtern: In den Feldern der Liste stehen echte Namen (Sprecher, Figur, Titel, Synopse,
 * Folgentitel) und sind ausgenommen; jedes andere Textfeld darf keine Person der Pflege nennen.
 */
export const PFLEGE = /daniel|zaiser/i

/** Interne Kennungen und Pfade, die in einem Besuchertext (`hinweis`) nie stehen: Repo-Datei, Titel-Kennung, Seitennummer, Arbeitsumgebung (25.12.2026, JoJo-Panel). */
export const INTERN = /\b(?:data|pipeline|shared|web|tools)\/[\w./-]+\.(?:json|ya?ml|tsx?|mjs|md)\b|\bTitel \d{4,}|\(\d{5,}(?:, ?\d{5,})*\)|\baniSearch-Seiten? \d+|\baus der Cloud\b/

/** Dateien, in denen das Feld `note` (interne Notiz) nie vorkommen darf, auch ohne Namen im Text. */
const NOTIZ_DATEIEN = /^(releases|woche|woche-kacheln|saison-kopf)\.json$/

interface Ausnahme {
  /** Dateipfad unter `public/data`, mit `/`. */
  datei: RegExp
  /** Feldnamen; `*` nimmt die ganze Datei aus. Zahlen als Schlüssel zählen nicht als Feld, sie erben das Elternfeld. */
  felder: readonly string[]
}

export const NAMEN_AUSNAHMEN: readonly Ausnahme[] = [
  { datei: /^voices\/[^/]+\.json$/, felder: ['actor', 'character'] },
  { datei: /^sprecher\.json$/, felder: ['sprecher'] },
  { datei: /^sprecher\/[^/]+\.json$/, felder: ['rollen'] },
  { datei: /^synonyme\.json$/, felder: ['*'] },
  { datei: /^synopses\/[^/]+\.json$/, felder: ['de', 'en', 'satz'] },
  { datei: /^folgen\/[^/]+\.json$/, felder: ['f'] },
  { datei: /^(cartoons|ohne-synchro|ohne-synchro-namen|titles|titles-core|saison-kopf)\.json$/, felder: ['slug', 'url', 'titleDe', 'titleEn', 'titleRomaji'] },
  /* Der Satz Handlung eines Cartoons steht am Titel und nennt Figuren; mit dem Titel wandert er in Kern, Woche und Kopfdatei. */
  { datei: /^(cartoons|titles-core|woche|datenbank-kopf)\.json$/, felder: ['satz'] },
]

function erlaubt(datei: string, feld: string): boolean {
  return NAMEN_AUSNAHMEN.some((a) => a.datei.test(datei) && (a.felder.includes('*') || a.felder.includes(feld)))
}

/** Zeilen „datei :: feld :: Ausschnitt“ für jeden Treffer außerhalb der Namensfelder; `datei` relativ zu `public/data`. */
export function interneAngaben(datei: string, wert: unknown, feld = '(wurzel)'): string[] {
  if (typeof wert === 'string') {
    const m = PFLEGE.exec(wert) ?? (feld === 'hinweis' ? INTERN.exec(wert) : null)
    if (!m || erlaubt(datei, feld)) return []
    if (feld === 'sources' && wert.startsWith(REPO_ADRESSE)) return interneAngaben(datei, wert.slice(REPO_ADRESSE.length), feld)
    const von = Math.max(0, m.index - 30)
    return [`${datei} :: ${feld} :: …${wert.slice(von, m.index + 40)}…`]
  }
  if (Array.isArray(wert)) return wert.flatMap((v) => interneAngaben(datei, v, feld))
  if (wert && typeof wert === 'object') {
    return Object.entries(wert).flatMap(([k, v]) => {
      if (k === 'note' && NOTIZ_DATEIEN.test(datei)) return [`${datei} :: note :: Feld der internen Notiz`]
      return interneAngaben(datei, v, /^\d+$/.test(k) ? feld : k)
    })
  }
  return []
}

/** Das eigene Repo als Fundstelle in `sources` (öffentlich, steht auch im Seitenfuß): Der Kontoname in der Adresse ist keine Angabe aus der Pflege. */
const REPO_ADRESSE = 'https://github.com/derNamenloseDaniel/anime-kalender-de/'
