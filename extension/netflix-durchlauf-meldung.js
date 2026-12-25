/*
  **Durchlauf: die Meldung einer Folge bauen** (aus `durchlaufMelden` in `melder.js` gezogen, Umbau ohne Verhaltensänderung)

  Zustand und Nachbarfunktionen aus `melder.js` kommen als `welt` herein (`melder.js` hat ~5800 Zeilen, hier
  darf nichts dazukommen). Lädt laut Manifest vor `melder.js`.
*/
/* Die Rohfolge zur Meldung (ein Eintrag je Folge, unverändert wie der Leser sie sah). */
const akNetflixRohfolge = (folge, echte, deutsch, ziel, standGilt, welt) => {
  const { reihe, stand, letztesMenue, durchlauf } = welt
  return {
    gti: folge.videoId != null ? String(folge.videoId) : null,
    nummer: folge.nummer ?? null,
    titel: folge.titel ?? null,
    sprachen: echte.map((x) => `${x.code}|${x.name}`),
    ...akNetflixRohStaffel(ziel, akNetflixMenue(letztesMenue, reihe), durchlauf.staffelLabel, folge.seasonId),
    /* Stufe 1 je Folge (Migration 035) — dieselbe Beobachtung wie die Meldung. */
    ...welt.beobachtung(true, deutsch),
    /*
      **Alles, was die Folge über sich sagt**. Aus der Folgenliste und —
      wenn der Player gerade diese Folge zeigt — aus dem Player.
    */
    roh: {
      liste: folge.felder ?? null,
      player: standGilt && String(stand.folge ?? '') === String(folge.videoId) ? stand.folgeRoh : null,
      reihe: standGilt ? (stand.reiheRoh ?? null) : null,
    },
  }
}
/* Der Rumpf der Meldung zu `folge`; `reihe` ist die schon bestimmte Netflix-Adresse. */
globalThis.akNetflixDurchlaufDaten = (folge, echte, deutsch, welt) => {
  const { reihe, stand, durchlauf } = welt
  const standGilt = stand.reihe && String(stand.reihe) === String(reihe)
  const ziel = welt.meldeZiel(reihe, folge)
  return {
    plattform: 'netflix',
    url: `https://www.netflix.com/title/${reihe}`,
    sprachen: echte.map((s) => `${s.code}|${s.name}`),
    ...welt.beobachtung(true, deutsch),
    /*
      **Der Player kennt bei einem Film keinen Serientitel.**

      Die erste Film-Meldung kam mit `titel: null` an (Gintama, 30.08.2026).
      Zugeordnet wird zwar über die Adresse, aber ein Eintrag ohne Namen ist
      im Briefkasten nicht nachzusehen — und genau das war am 26.08. schon
      einmal der Grund, warum eine Meldung als verloren galt.

      Der Name steht im Auftrag, den die Prüfliste mitbringt.
    */
    titel: (standGilt ? stand.serientitel : null) ?? folge.titel ?? null,
    folge: folge.videoId,
    /*
      **Ein Film hat keine Folge 1** — dieselbe Regel wie bei Amazon
      (22.08.2026: „filme in der liste werden als 1e01 gemeldet, obwohl es
      filme und keine serien sind"). Die Nummer entstünde hier nur, weil der
      Durchlauf intern bei eins zählt.
    */
    folge_nr: folge.film ? null : folge.nummer,
    /*
      Der Player nennt die Staffel manchmal erst nach der ersten Folge —
      dann gilt, was die Liste vorher schon gezeigt hat. Ohne das trug die
      Meldung zu Folge 1 kein Feld, und die Pipeline schlug sie der
      falschen Staffel zu.
    */
    staffel: ziel.staffel,
    titelId: ziel.titelId,
    staffeln: welt.ohneKennungen((standGilt ? stand.staffeln : null) ?? ziel.staffeln),
    serientitel: standGilt ? (stand.serientitel ?? null) : null,
    notiz:
      `Durchlauf: Folge ${folge.nummer}${folge.titel ? `: ${folge.titel}` : ''}` +
      (durchlauf.staffelLabel ? ` — Netflix: ${durchlauf.staffelLabel}` : ''),
    /*
      **Die Rohfolge — sammeln und zuordnen sind getrennt.**

      Daniel am 01.09.2026: „einfach alles melden was da ist … anbieter
      zuordnung nicht vertrauen, sondern einzeln episoden korrekt aus
      gesammeltem zustand rauspicken und korrekt zuordnen, auch wenn
      anbieter zB folge 13 als staffel 2000 bezeichnet."

      Prime geht diesen Weg seit dem 28.08.2026: Die Meldung trägt neben
      dem Urteil die **rohen** Angaben der Seite, und `fetch-rohfolgen.ts`
      legt sie über TMDBs Folgentitel und Erstausstrahlungsdaten auf unsere
      Zählung. Netflix ging ihn nicht — und genau daran hingen am 01.09.2026
      drei Fälle an einem Tag (Kakegurui, Dorohedoro, Loser Ranger).

      Was hier mitgeht, ist alles, was der Leser gesehen hat, **unverändert**:
      Nummer und Staffel so, wie Netflix sie nennt, dazu Titel und Kennung.
      Ob die Staffelnummer stimmt, entscheidet nicht der Sammler.
    */
    rohfolgen: [akNetflixRohfolge(folge, echte, deutsch, ziel, standGilt, welt)],
  }
}
