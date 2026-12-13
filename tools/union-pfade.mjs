/**
 * Union-Pfade aus `.gitattributes` (ausgelagert aus `nacht-merger-anker.mjs`, N-309, damit `pr-nachrechnen-zug.mjs` sie ohne die Mutationsanker-Kette
 * importiert; `nacht-merger-anker.mjs` führt den Namen weiter aus).
 */

/**
 * Pfade aus `pfade`, für die `.gitattributes` (Text) genau `merge=union` setzt. Nur ganze Pfade zählen (Muster mit Platzhaltern bleiben unbeachtet,
 * also „nicht union“); die letzte Zeile zu einem Pfad gewinnt (`-merge`, `merge` und `merge=<anderes>` heben `union` auf).
 */
export function unionPfade(attribute, pfade) {
  const union = new Map()
  for (const zeile of attribute.split(/\r?\n/)) {
    const [muster, ...felder] = zeile.trim().split(/\s+/)
    if (!pfade.includes(muster)) continue
    for (const f of felder) if (f === 'merge' || f === '-merge' || f === '!merge' || f.startsWith('merge=')) union.set(muster, f === 'merge=union')
  }
  return pfade.filter((p) => union.get(p) === true)
}
