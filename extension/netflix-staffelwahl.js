/*
  Regeln, mit denen `staffelnDerGruppe()` (`melder.js`) eine geladene Netflix-Gruppe unseren Staffeln
  zuordnet — eigene Datei, weil `melder.js` über der Zeilengrenze liegt (check:umfang). Lädt laut
  Manifest vor `melder.js`; alle Eingaben kommen als Parameter.
*/

globalThis.akStaffelWahl = {
  /**
   * **Eine Meldung verrät die Staffel — wenn ihre Folgenzahl passt.** Am 11.09.2026 lag „S2 E11" für
   * Netflix' Staffel 3 im Briefkasten, aus der Ladereihenfolge; ohne diesen Riegel hätte sie die Gruppe
   * dauerhaft zu Staffel 2 gemacht. `null`, wenn keine Meldung entscheidet.
   */
  ausMeldung(jeFolge, aufteilung, gruppe) {
    for (const f of gruppe) {
      const bekannt = jeFolge?.get(String(f.videoId))?.staffel
      if (!Number.isFinite(bekannt)) continue
      const st = aufteilung.find((x) => x.nr === bekannt)
      if (!st || st.folgen === gruppe.length) return [bekannt]
    }
    return null
  },

  /** Staffeln, die schon eine andere Gruppe oder eine Meldung belegt — für diese Gruppe keine Wahl mehr. */
  belegte(gruppe, gruppenJeKennung, staffelPerKennung, jeFolge) {
    const eigen = String(gruppe[0]?.seasonId ?? '')
    const belegt = new Set()
    for (const [k, g] of gruppenJeKennung) {
      if (k === eigen || !k) continue
      const s = staffelPerKennung(g)
      if (s != null) belegt.add(s)
    }
    /*
      Auch ohne geladene zweite Gruppe: Kennt der Briefkasten Folgen einer Staffel, die **nicht** in
      dieser Gruppe stehen, ist diese Gruppe nicht jene Staffel (Quintuplets, 18.09.2026).
    */
    const hier = new Set(gruppe.map((f) => String(f.videoId)))
    for (const [id, info] of jeFolge ?? []) {
      if (!hier.has(id) && Number.isFinite(info?.staffel)) belegt.add(info.staffel)
    }
    return belegt
  },

  /**
   * Staffeln, deren Folgenzahl und Nummernbereich genau zur Gruppe passen. Was eine andere Gruppe schon
   * belegt (`belegtFn`), ist keine Wahl mehr (18.09.2026): zwei Staffeln mit je 12 Folgen ab 1 sind über
   * die Zahl nicht zu trennen.
   */
  nachFolgenzahl(aufteilung, gruppe, nummern, belegtFn) {
    const kleinste = Math.min(...nummern)
    const groesste = Math.max(...nummern)
    let passend = aufteilung
      .filter(
        (st) =>
          !st.film && st.folgen === gruppe.length && st.erste === kleinste && st.erste + st.folgen - 1 === groesste,
      )
      .map((st) => st.nr)
    if (passend.length > 1) {
      const belegt = belegtFn()
      const rest = passend.filter((n) => !belegt.has(n))
      if (rest.length) passend = rest
    }
    return passend
  },

  /**
   * **Führen wir nur eine Staffel, gehört jede passende Netflix-Gruppe zu ihr** (23.09.2026: Naruto,
   * Shippuden, Boruto, Beelzebub). Sicher, solange die Nummern der Gruppe in unsere Staffel passen;
   * Ausnahme: eine spätere Netflix-Staffel, die wieder bei der ersten Nummer anfängt.
   */
  beiEinzigerStaffel(aufteilung, nummern, angezeigtFn) {
    const eigene = aufteilung.filter((st) => !st.film && st.folgen > 0)
    if (eigene.length !== 1 || !nummern.length) return null
    const st = eigene[0]
    const kleinste = Math.min(...nummern)
    const groesste = Math.max(...nummern)
    const angezeigt = angezeigtFn()
    const faengtNeuAn = kleinste === st.erste && angezeigt != null && angezeigt > 1
    if (kleinste >= st.erste && groesste <= st.erste + st.folgen - 1 && !faengtNeuAn) return [st.nr]
    return null
  },
}
