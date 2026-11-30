/*
  Teilschritte des selbsttätigen Netflix-Durchgangs aus `selbstStartenSchritt()` — eigene Datei, weil
  `melder.js` über der Zeilengrenze liegt (check:umfang). Lädt laut Manifest vor `melder.js`.
  Der Zustand bleibt in `melder.js`; `w` reicht ihn und seine Helfer herein.
*/

/**
 * Ein Durchlauf über eine offene Staffel. `true`, wenn er nichts zu tun fand und der Durchgang selbst
 * weiter muss (nur dann kam er nie bis zum Weitergehen).
 */
globalThis.akNetflixStaffelLauf = async (staffel, w) => {
  const { reihe, seasonId, gruppe, filmHier, zaehler, schluessel } = staffel
  const { DURCHLAUF } = w
  w.spur('Durchlauf startet', {
    reihe: String(reihe),
    seasonId,
    folgen: gruppe.length,
    von: gruppe[0]?.nummer ?? null,
    bis: gruppe[gruppe.length - 1]?.nummer ?? null,
    kandidaten: w.staffelnDerGruppe(reihe, gruppe),
  })
  console.log('[Anime-Kalender] Selbsttätiger Durchgang startet …')
  DURCHLAUF.selbst = true
  DURCHLAUF.gesamt = 0
  DURCHLAUF.erzwungen = true
  if (filmHier) akNetflixFilmVersuchMerken(reihe)
  await w.durchlaufStarten()
  DURCHLAUF.selbst = false
  zaehler.fertig += DURCHLAUF.fertig ?? 0
  zaehler.gesamt += Math.max(0, (DURCHLAUF.gesamt ?? 0) - w.randPruefungen(gruppe)) + (DURCHLAUF.vollLauf ? w.randPruefungen(gruppe) : 0)
  /* **Nach einem Lauf ist die Staffel durch** (30.09.2026). Sie galt nur als geprüft, wenn der Lauf NICHTS gemeldet hatte — eine meldende Staffel lief deshalb ein zweites Mal (doppelte Wiedergabe, Zähler „18/14"). Bleibt der Titel offen, greift der zweite Anlauf über `selbstVersuche`. */
  if (!DURCHLAUF.vollLauf) w.selbstStaffelnGeprueft.add(schluessel)
  if (DURCHLAUF.gesamt || !w.selbstAn()) return false
  w.selbstStaffelnGeprueft.add(schluessel)
  return true
}

/** Bilanz nach der letzten Staffel: Stand holen, Versuch zählen, Spur schreiben. */
globalThis.akNetflixTitelBilanz = async (reihe, w) => {
  const { DURCHLAUF } = w
  /* Fertig ist, was die Prüfliste nicht mehr führt — nicht der lokale Abhakstand (29.09.2026). */
  await w.standHolen()
  const nochOffen = !w.fertig(reihe, w.offeneTitel[String(reihe)])
  const versuche = (w.selbstVersuche.get(String(reihe)) ?? 0) + 1
  w.selbstVersuche.set(String(reihe), versuche)
  w.spur('Titel fertig', {
    reihe: String(reihe),
    staffeln: [...w.folgenJeStaffel(DURCHLAUF.alleFolgen ?? []).values()].map((g) => g.length),
    gemeldet: DURCHLAUF.gemeldet?.size ?? null,
    nochOffen,
    versuche,
  })
  return { nochOffen, versuche }
}
