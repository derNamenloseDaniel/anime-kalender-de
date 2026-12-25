/*
  **Was eine Nachricht des Lesers an der Seite ändert** (aus `nachrichtEmpfangen` in `melder.js` gezogen, Umbau
  ohne Verhaltensänderung). `melder.js` hat ~5800 Zeilen, hier darf nichts dazukommen. Lädt laut Manifest vor
  `melder.js`; der Zustand bleibt dort, hier stehen nur die Rechenschritte.

  **Während eines Durchlaufs wird die Liste nicht ausgetauscht** (Entscheidung in `nachrichtEmpfangen`).

  Ein Durchlauf springt für jede Folge in den Player und zurück. Netflix wählt auf der Übersicht danach **selbst**
  eine Staffel aus — die zuletzt gesehene, nicht die, aus der der Auftrag stammt. Der Leser schickt dann eine neue
  Folgenliste, und ab da tragen die Folgen die Nummern und Staffeln einer anderen Staffel.

  Daniel hat es am 06.09.2026 gesehen und benannt: „bei meldung von s1 e1-25 ist beim sprung zwischen player und
  overview von netflix automatisch s2 ausgewählt worden … darauf darf man sich nicht verlassen." Im Briefkasten
  standen danach 48 Meldungen zu „Sword Art Online", darunter eine **S2 E25** — Staffel 2 hat 24 Folgen, die
  Kombination kann es nicht geben — während S1 E25 fehlte. Die Liste, mit der ein Durchlauf begonnen hat, gilt
  deshalb bis zu seinem Ende. Was Netflix zwischendurch anzeigt, ändert den Auftrag nicht.

  **Aber sie geht nicht verloren** (22.09.2026). Netflix lud bei Dr. STONE während des Laufs über Staffel 1 schon
  Staffel 2 (nach der Rückkehr aus dem Player wählt es selbst eine), die Liste wurde verworfen — und als die
  Automatik danach selbst auf Staffel 2 wechselte, kam sie aus Netflix' Zwischenspeicher ohne neue Nachricht. Die
  Erweiterung blieb auf Staffel 1. Die letzte Liste wird deshalb aufgehoben und nach dem Lauf übernommen.
*/

/**
 * `ak-leserverlauf`: der Abrufverlauf des Lesers in Kurzform (seit 24.09.2026) und wie viele Staffeln er gerade
 * nachlädt. Ohne Liste in der Nachricht bleibt der bisherige Verlauf stehen.
 */
globalThis.akNetflixVerlaufLesen = (daten, vorher) => ({
  verlauf: Array.isArray(daten.verlauf) ? daten.verlauf : vorher,
  nachladen: Number(daten.nachladen) || 0,
})

/**
 * `ak-folgenliste`: die Folgen, die für die Seite `hier` gelten.
 *
 * Die Liste gilt für eine Reihe. Passt sie nicht zur Seite, gehört sie nicht hierher — beim Wechsel von One
 * Piece zu Kakegurui stand sonst „61 Folgen prüfen" auf einer Seite mit zwölf.
 *
 * **Verglichen wird mit der Adresse, nicht mit `gemeinteReihe()`** (21.09.2026). Der Leser schickt `fuerReihe` =
 * Kennung aus der Adresse. `gemeinteReihe()` fällt auf `stand.reihe` zurück, und das setzt nur der Player: Nach
 * dem selbsttätigen Sprung von Beastars zu Haikyu!! stand dort noch Beastars, die Haikyu!!-Liste wurde als fremd
 * verworfen, der Knopf blieb aus und die Automatik hing (Daniel mit Bericht).
 */
globalThis.akNetflixListeFuerSeite = (daten, hier, bereinigen) =>
  daten.fuerReihe && hier && String(daten.fuerReihe) !== hier ? [] : Array.isArray(daten.folgen) ? bereinigen(daten.folgen) : []

/**
 * Die neue Liste in den Durchlauf legen. `zuletztGeladen`: welche Staffel eben dazukam — sie ist die angeklickte,
 * solange die Seite nichts anderes zeigt. `listeFuer`: für welche Seite die Liste gilt, der Titelwechsel in
 * `pfadPruefen` löscht nur eine fremde.
 */
globalThis.akNetflixListeAblegen = (durchlauf, neu, hier, jetzt) => {
  const bekannt = new Set((durchlauf.alleFolgen ?? []).map((f) => f.videoId))
  const dazu = neu.find((f) => !bekannt.has(f.videoId))
  if (dazu) durchlauf.zuletztGeladen = dazu.seasonId ?? null
  if (neu.length !== (durchlauf.alleFolgen ?? []).length) durchlauf.listeGeaendertAm = jetzt
  durchlauf.alleFolgen = neu
  durchlauf.listeFuer = hier
}

/** `ak-spuren`: was der Player über die laufende Folge meldet, als `stand` der Seite. */
globalThis.akNetflixStandAusSpuren = (daten) => ({
  spuren: daten.spuren,
  spurenFuer: daten.spurenFuer,
  reihe: daten.reihe,
  folge: daten.folge,
  folgeNr: daten.folge_nr ?? daten.folgeNr ?? null,
  staffel: daten.staffel ?? null,
  staffeln: daten.staffeln ?? null,
  serientitel: daten.serientitel ?? null,
  titel: daten.titel,
  folgeRoh: daten.folgeRoh ?? null,
  reiheRoh: daten.reiheRoh ?? null,
})

/**
 * Die Tonspuren zu genau dieser Folge, sonst `null` („ohne Tonspur"). Der Stand kann von der vorigen Folge sein: Schweigt der
 * Leser (verdeckter Tab, hängender Player), galt ihr „Deutsch" sonst für alle folgenden (25.12.2026).
 * Ein Film trägt die Kennung der Titelseite, Netflix darf sie umleiten; er ist die einzige Folge seines Laufs, und
 * `akNetflixSpurenLeeren` hat den Stand von vorher schon verworfen.
 */
globalThis.akNetflixSpurenZu = (stand, folge) => {
  if (!stand.spuren?.length) return null
  return folge.film || String(stand.spurenFuer) === String(folge.videoId) ? stand.spuren : null
}

/** Der Stand vor dem Öffnen einer Folge: ohne Tonspuren, der Rest (Reihe, Staffeln) bleibt. */
globalThis.akNetflixSpurenLeeren = (stand) => ({ ...stand, spuren: null })
