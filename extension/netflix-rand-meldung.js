/*
  **Randprobe: eine Meldung je Folge bauen und verbuchen** (aus `randMelden` in `melder.js` gezogen, Umbau ohne Verhaltensänderung)

  Zustand und Nachbarfunktionen aus `melder.js` kommen als `welt` herein (`melder.js` hat ~5800 Zeilen, hier
  darf nichts dazukommen). Lädt laut Manifest vor `melder.js`.
*/
/* Die Meldung einer Folge samt der Staffel, unter der sie lokal abgehakt wird. */
globalThis.akNetflixRandMeldung = (f, { folgen, befund, bisNummer, gemessen, grenze = null, welt }) => {
  const { reihe, stand, letztesMenue, durchlauf } = welt
  /*
    **Eine Randprobe kann ueber Staffelgrenzen laufen — die Folge weiss, wohin.**

    `befund` ist die Messung *einer* Folge; ihre Staffel gilt nicht fuer alle
    uebrigen. Bei Dorohedoro (24 Folgen, zwei Staffeln) landeten so 1, 12 und
    13 in Staffel 1 und der Rest in Staffel 2 — die Reihenfolge, in der der
    Player sie gemeldet hat, nicht die des Anbieters (31.08.2026). Seit 4.9.0
    traegt jede Folge ihre eigene Staffel; die schlaegt beide Rueckfaelle.
  */
  const ziel = welt.meldeZiel(reihe, f)
  /* Aus der Zuordnung der Folge, nicht aus der Ladereihenfolge; eine Nummer, die in diese Staffel nicht passt, zählt nicht. */
  const staffelDerFolge = ziel.ausKennung ? ziel.staffel : welt.staffelGeprueft(reihe, f.nummer, welt.staffelFuerFolge(reihe, f))
  return {
    f,
    staffelDerFolge,
    gemeldeteStaffel: ziel.staffel,
    daten: {
      plattform: 'netflix',
      url: `https://www.netflix.com/title/${reihe}`,
      sprachen: befund.echte.map((x) => `${x.code}|${x.name}`),
      ...welt.beobachtung(true, befund.deutsch, !gemessen.has(Number(f.nummer))),
      titel: stand.reihe && String(stand.reihe) === String(reihe) ? (stand.serientitel ?? null) : null,
      folge: f.videoId,
      folge_nr: f.nummer,
      staffel: ziel.staffel,
      titelId: ziel.titelId,
      staffeln: welt.ohneKennungen((stand.reihe && String(stand.reihe) === String(reihe) ? stand.staffeln : null) ?? ziel.staffeln),
      serientitel: stand.reihe && String(stand.reihe) === String(reihe) ? (stand.serientitel ?? null) : null,
      notiz:
        /*
          **Die Notiz nennt die Annahme im Klartext; maschinenlesbar ist `art`.**

          Die Notiz reicht der Worker unverändert bis in
          `dub-confirmed.yaml` durch, und dort muss stehen, dass hier
          zwei Folgen gemessen und der Rest angenommen wurde. Sonst sieht
          eine Annahme später aus wie eine Messung.
        */
        globalThis.akNetflixRandNotiz(folgen, bisNummer, f, durchlauf.staffelLabel, gemessen.has(Number(f.nummer)), grenze),
      /* Auch eine abgeleitete Folge bringt ihren Titel und ihre Felder mit — für die Zuordnung. */
      rohfolgen: [
        {
          gti: f.videoId != null ? String(f.videoId) : null,
          nummer: f.nummer ?? null,
          titel: f.titel ?? null,
          ...akNetflixRohStaffel(ziel, akNetflixMenue(letztesMenue, reihe), durchlauf.staffelLabel, f.seasonId),
          /* Stufe 1 je Folge (Migration 035) — dieselbe Beobachtung wie die Meldung. */
          ...welt.beobachtung(true, befund.deutsch, !gemessen.has(Number(f.nummer))),
          roh: {
            liste: f.felder ?? null,
            angenommen: !gemessen.has(Number(f.nummer)),
          },
        },
      ],
    },
  }
}

/* Eine bestätigte Folge: im Durchlauf zählen, vormerken und für die Abhakliste sammeln. */
globalThis.akNetflixRandVerbuchen = ({ f, staffelDerFolge, gemeldeteStaffel }, abhaken, welt) => {
  const { reihe, durchlauf } = welt
  durchlauf.gemeldet.add(f.videoId)
  welt.frischGemeldet.add(String(reihe))
  welt.gesendet.add(String(reihe))
  /* Abgeleitet zählt wie gemessen — mit demselben Datum. Gemerkt wird die gemeldete Staffel: eine geschätzte gälte sonst als Beleg. */
  welt.meldungenMerken(reihe, [
    {
      nummer: f.nummer,
      staffel: gemeldeteStaffel,
      staffelBekannt: gemeldeteStaffel != null,
      folge: f.videoId,
      am: new Date().toISOString(),
    },
  ])
  /*
    **Auch die Abhakliste bekommt es mit.**

    Sie speist die Bereiche im Dialog. Ohne diesen Eintrag stand dort
    nach einer Randprobe über 61 Folgen weiter „gemeldet: E1-2, E61 |
    offen: E3-60" — die Meldungen waren raus, nur wusste die Anzeige
    nichts davon.
  */
  abhaken.push([staffelDerFolge, f.nummer])
}
