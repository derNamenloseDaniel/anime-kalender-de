/*
  Teilschritte von `durchlaufStandLaden()` — eigene Datei, weil `melder.js` über der Zeilengrenze liegt
  (check:umfang). Lädt laut Manifest vor `melder.js`. Der Zustand bleibt in `melder.js`; `w` reicht ihn
  und seine Helfer herein.
*/

/**
 * Übernimmt die Antwort des Workers in den Durchlauf: gemeldete Nummern und Folgen.
 * Liefert, was der Abgleich der Abhakliste danach braucht.
 */
globalThis.akNetflixStandAusWorker = (reihe, daten, w) => {
  const { DURCHLAUF } = w
  /* Der Worker führt die Folgennummern; die Kennung steht hier daneben. */
  const nummern = new Set((daten.nummern ?? []).map(Number))
  DURCHLAUF.gemeldeteNummern = nummern
  /*
    **Wo jede Staffel bei 1 anfängt, trifft eine Nummer zweimal.**

    Bei Kakegurui führt Netflix zwei Staffeln zu je zwölf Folgen, beide von 1
    bis 12. Gemeldet waren die zwölf der zweiten — über `nummern` gefiltert
    galten damit **alle vierundzwanzig** als erledigt, und der Knopf sagte
    „✓ 24 Folgen geprüft" für eine Staffel, von der nichts im Briefkasten lag
    (Daniel, 01.09.2026, mit Bildschirmaufnahme).

    Der Worker liefert für genau diesen Fall `paare` mit Staffelnummer — der
    Kommentar dort nennt den Anlass bei Disney+ am 26.08.2026 („2e16? wo sind
    die ersten 15 von s2?"). `disney.js` nutzt sie seitdem, `melder.js` nie.

    Gebraucht werden sie nur, wo die Nummern sich wiederholen. Läuft die
    Zählung durch (One Piece: 1 bis 1174), ist die Nummer eindeutig, und die
    Staffelangabe der Meldung wäre dort die schlechtere Auskunft — sie steht
    bei durchlaufender Zählung bewusst auf `null` (siehe `staffelnBereinigen`).
  */
  const alleNummern = DURCHLAUF.folgen.map((f) => f.nummer)
  const jeStaffelNeu = alleNummern.length !== new Set(alleNummern).size
  const paare = Array.isArray(daten.paare) ? daten.paare : []
  w.meldungenMerken(reihe, paare)
  /*
    **„Gemeldet" kommt aus `folgeZustand()` — derselben Stelle wie im Dialog.**
    Vorher entschied hier die Nummer allein, sobald die geladene Liste keine
    doppelten Nummern hatte. Auf der Titelseite ist nur eine Staffel geladen,
    und eine Meldung von S2 E5 machte damit S1 E5 zu „gemeldet".
  */
  const geladen = w.geladeneZustaende()
  DURCHLAUF.gemeldet = new Set(
    geladen
      ? geladen.filter((z) => z.zustand === 'gemeldet' && !z.ausBestand).map((z) => z.f.videoId)
      : DURCHLAUF.folgen.filter((f) => nummern.has(f.nummer)).map((f) => f.videoId),
  )
  return { nummern, paare, jeStaffelNeu }
}

/**
 * **Die Abhakliste kommt aus derselben Quelle — und über alle Staffeln.**
 *
 * Sie speist die Bereiche im Dialog. Ohne diesen Abgleich stand dort nach einer
 * Randprobe über 61 Folgen weiter „gemeldet: E1-2, E61 | offen: E3-60", während
 * der Knopf daneben „61 Folgen geprüft" sagte.
 *
 * Der erste Anlauf ging über `DURCHLAUF.folgen` und hat den Widerspruch nur
 * verschoben: Das sind die Folgen der Staffel, deren Liste Netflix gerade zeigt.
 * Bei One Piece Staffel 38 waren das 34 von 216 gemeldeten; die übrigen 182
 * blieben grau, obwohl der Worker sie führte („e1124-1154 sagt offen, button
 * sagt alles geprüft").
 *
 * Die Staffelgrenzen stehen in der Prüfliste und gelten unabhängig davon, was
 * gerade geladen ist. Die Ferne ist die Quelle; die lokale Liste folgt ihr.
 */
globalThis.akNetflixAbhakenAbgleichen = async (reihe, stand, w) => {
  const { nummern, paare, jeStaffelNeu } = stand
  const { erledigt } = w
  const bekannt = new Set(erledigt[String(reihe)] ?? [])
  const vorher = bekannt.size
  const staffeln = w.staffelnVon(reihe, w.offeneTitel[String(reihe)] ?? {})
  /*
    Dieselbe Unterscheidung wie oben: Wiederholen sich die Nummern, sagt erst
    das Paar, welche Staffel gemeint ist. `kuerzelFuerNummern` nimmt sonst die
    erste passende — und die ist dann immer Staffel 1.
  */
  const kuerzel =
    jeStaffelNeu && paare.length
      ? paare.map((x) => `${Number(x.staffel ?? 1)}e${String(x.nummer).padStart(2, '0')}`)
      : w.kuerzelFuerNummern(staffeln, nummern)
  for (const k of kuerzel) bekannt.add(k)
  if (bekannt.size === vorher) return
  erledigt[String(reihe)] = [...bekannt]
  try {
    await w.speicherSchreiben({ erledigt })
  } catch {
    /* Ohne Speicher gilt es nur für diese Sitzung. */
  }
}
