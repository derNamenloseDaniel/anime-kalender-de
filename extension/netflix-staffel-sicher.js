/*
  **Welche Staffel und welchen Titel eine Netflix-Meldung nennen darf** (aus `melder.js` gezogen, Umbau ohne
  Verhaltensänderung; `melder.js` liegt über der Zeilengrenze). Lädt laut Manifest vor `melder.js`; der Zustand bleibt dort
  und kommt als `w` herein.
*/

/**
 * **Netflix' Staffelnummer einer Gruppe — über die Folgenkennungen, nicht über die Folgenzahl**
 * (24.09.2026). Die Staffelliste des Players trägt je Staffel die Kennungen ihrer Folgen. Liegt eine Folge
 * der Gruppe darin, ist die Nummer sicher. Die Folgenzahl ist es nicht: Meine ganz besondere Hochzeit hat zwei
 * Netflix-Staffeln zu je 13 Folgen.
 */
function akNetflixSeqAusListen(listen, gruppe) {
  for (const liste of listen) {
    for (const st of Array.isArray(liste) ? liste : []) {
      if (!Array.isArray(st?.ids) || !st.ids.length) continue
      const ids = new Set(st.ids.map(Number))
      if (gruppe.some((f) => ids.has(Number(f.videoId)))) return Number(st.seq)
    }
  }
  return null
}

/**
 * **Was eine Netflix-Meldung als Staffel und Titel mitgibt — nur, was sicher ist** (24.09.2026).
 *
 * - `staffel`: Trägt die Meldung Netflix' Staffelliste, liest der Zuordner die Zahl in Netflix'
 *   Zählung (`ordneMeldungZu`). Dann gilt nur Netflix' Nummer aus den Folgenkennungen. Ohne Liste
 *   geht unsere Nummer nur mit, wenn wir an der Adresse genau eine Staffel führen.
 * - `titelId`: Eine Kennung legt fest, unter welchen Titeln der Zuordner sucht. Sicher ist sie nur
 *   bei genau einem Titel an der Adresse — alles andere entscheidet er über den Folgentitel. Die
 *   Zuordnung über die Folgenzahl gab bei Meine ganz besondere Hochzeit Netflix-Staffel 1 (13
 *   Folgen) die Kennung unserer Staffel 2 (13 Folgen).
 */
globalThis.akNetflixMeldeZiel = (folge, w) => {
  /* Filme nur, wo der Titel nichts anderes hat — wie in gruppeOffen() (Steel Ball Run). */
  const alle = w.eintrag?.staffeln ?? []
  const serien = alle.filter((st) => !st.film)
  const eigene = serien.length ? serien : alle
  const ids = [...new Set(eigene.map((st) => st.id).filter((x) => x != null))]
  const titelId = ids.length === 1 ? ids[0] : null
  const gruppe = (w.durchlauf.alleFolgen ?? w.durchlauf.folgen).filter(
    (f) => String(f.seasonId ?? '') === String(folge?.seasonId ?? ''),
  )
  const mitListe = Array.isArray(w.vomPlayer) && w.vomPlayer.length > 0
  const staffel = mitListe
    ? akNetflixSeqAusListen([w.gespeichert, w.vomPlayer], gruppe.length ? gruppe : [folge])
    : eigene.length === 1
      ? Number(eigene[0].nr)
      : null
  return { staffel, titelId, folgen: gruppe.length, ausKennung: mitListe }
}
