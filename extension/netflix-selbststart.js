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
  const vorher = { ohneTon: DURCHLAUF.ohneSpur ?? 0, fremd: DURCHLAUF.fremde ?? 0, abgelehnt: DURCHLAUF.fehler ?? 0 }
  if (filmHier) akNetflixFilmVersuchMerken(reihe)
  await w.durchlaufStarten()
  DURCHLAUF.selbst = false
  akNetflixAusgangMerken(reihe, {
    laeufe: 1,
    nichtGestartet: DURCHLAUF.gesamt ? 0 : 1,
    gelesen: DURCHLAUF.fertig ?? 0,
    ohneTon: (DURCHLAUF.ohneSpur ?? 0) - vorher.ohneTon,
    fremd: (DURCHLAUF.fremde ?? 0) - vorher.fremd,
    abgelehnt: (DURCHLAUF.fehler ?? 0) - vorher.abgelehnt,
    ...(DURCHLAUF.vollLauf ? { uneinheitlich: true } : {}),
    ...(DURCHLAUF.abbruchGrund ? { abbruch: DURCHLAUF.abbruchGrund } : {}),
  })
  zaehler.fertig += DURCHLAUF.fertig ?? 0
  zaehler.gesamt += Math.max(0, (DURCHLAUF.gesamt ?? 0) - w.randPruefungen(gruppe)) + (DURCHLAUF.vollLauf ? w.randPruefungen(gruppe) : 0)
  /* **Nach einem Lauf ist die Staffel durch** (30.09.2026). Sie galt nur als geprüft, wenn der Lauf NICHTS gemeldet hatte — eine meldende Staffel lief deshalb ein zweites Mal (doppelte Wiedergabe, Zähler „18/14"). Bleibt der Titel offen, greift der zweite Anlauf über `selbstVersuche`. */
  if (!DURCHLAUF.vollLauf) w.selbstStaffelnGeprueft.add(schluessel)
  if (DURCHLAUF.gesamt || !w.selbstAn()) return false
  w.selbstStaffelnGeprueft.add(schluessel)
  return true
}

/** Die Staffelnummern, die Netflix' Seite führt: aus dem Menü (`null` = Eintrag ohne Nummer), ohne Menü die eine geladene Staffel; sonst `null` (nicht gelesen). */
globalThis.akNetflixGeleseneStaffeln = (menue, gruppen) => {
  if (menue.length > 1) return menue.map((e) => e.nr)
  return gruppen.size === 1 ? [menue[0]?.nr ?? 1] : null
}

/** Offene Staffeln des Titels, wenn alle hinter Netflix' eigener Zählung angehängt sind (`ausserhalb`: zweiter Titel auf derselben Adresse), sonst leer. */
const nurAusserhalb = (eintrag) => {
  const offen = (eintrag?.staffeln ?? []).filter((st) => st.offen)
  return offen.every((st) => st.ausserhalb) ? offen : []
}

/**
 * Führt die Seite keine der noch offenen Staffeln? Dann kann der Durchgang sie nie messen (27.12.2026: „Lukas, die Spinne“ Staffel 2). `gelesen` aus
 * `akNetflixGeleseneStaffeln`; zeigt die Seite weniger Staffeln, als die Prüfliste von Netflix kennt, war sie nicht fertig geladen: kein Urteil.
 */
globalThis.akNetflixStaffelFehlt = (eintrag, gelesen) => {
  const offen = nurAusserhalb(eintrag)
  if (!offen.length || !gelesen || gelesen.length < eintrag.staffeln.filter((st) => !st.ausserhalb).length) return false
  /* Ein Menüeintrag ohne Nummer („Golden Wind“) kann jede Nummer bis zur Länge des Menüs sein. */
  return offen.every((st) => !gelesen.includes(Number(st.nr)) && !(gelesen.includes(null) && Number(st.nr) <= gelesen.length))
}

/** Warum ein offener Titel nach seinen Läufen ohne Meldung blieb, in Worten für den Endkasten; `null`: kein genauerer Grund als „noch offen“. */
function grundOhneMeldung(reihe, ausgang, w) {
  const folgen = w.DURCHLAUF.alleFolgen ?? []
  if (!ausgang.laeufe) return folgen.length && folgen.every((f) => w.DURCHLAUF.gemeldet?.has(f.videoId)) ? 'schon gemessen, steht noch auf der Prüfliste' : null
  if (w.gesendet.has(String(reihe))) return null
  if (ausgang.ohneTon) return 'Ton nicht lesbar'
  return ausgang.abgelehnt ? 'Meldung nicht angenommen' : null
}

/**
 * Offen geblieben ohne einen einzigen Lauf (Sword Art Online, 28.12.2026: „nach 2 Versuchen noch offen“ ohne Zähler, Ursache aus dem Bericht
 * nicht lesbar): Er hält je Titel fest, was die Seite zeigte. Menü-Nummern, offene Staffeln der Liste, je geladener Staffel das Urteil.
 */
function lageOhneLauf(reihe, w) {
  try {
    /* Das gemerkte Menü: Ein Öffnen nur für den Bericht wäre ein Klick auf der Seite. */
    const menue = w.gemerktesMenue(reihe)
    const gruppen = [...w.folgenJeStaffel(w.DURCHLAUF.alleFolgen ?? []).values()]
    return {
      menue: menue.map((e) => e.nr),
      offen: (w.offeneTitel[String(reihe)]?.staffeln ?? []).filter((st) => st.offen).map((st) => `${st.nr}${st.ausserhalb ? ' ausserhalb' : ''}`),
      gruppen: gruppen.map((g) => ({
        folgen: g.length,
        offen: w.gruppeOffen(reihe, g),
        gemeldet: g.filter((f) => w.DURCHLAUF.gemeldet?.has(f.videoId)).length,
      })),
    }
  } catch (e) {
    return { fehler: String(e?.message ?? e) }
  }
}

/**
 * Bilanz nach der letzten Staffel: Stand holen, Versuch zählen, Spur schreiben. `endgueltig`: ein zweiter Anlauf fände nichts anderes
 * (Staffel nicht erkannt, nur als Abzug gemeldet oder von Netflix nicht geführt); `grund`: warum der Titel offen bleibt, soweit bekannt.
 */
globalThis.akNetflixTitelBilanz = async (reihe, w) => {
  const { DURCHLAUF } = w
  /* Fertig ist, was die Prüfliste nicht mehr führt — nicht der lokale Abhakstand (29.09.2026). */
  await w.standHolen()
  const nochOffen = !w.fertig(reihe, w.offeneTitel[String(reihe)])
  const versuche = (w.selbstVersuche.get(String(reihe)) ?? 0) + 1
  w.selbstVersuche.set(String(reihe), versuche)
  const eintrag = w.offeneTitel[String(reihe)]
  const fehlt = nochOffen && nurAusserhalb(eintrag).length > 0 && akNetflixStaffelFehlt(eintrag, akNetflixGeleseneStaffeln(await w.netflixStaffelnImMenue(), w.folgenJeStaffel(DURCHLAUF.alleFolgen ?? [])))
  const endgueltig = fehlt ? AK_NETFLIX_STAFFEL_FEHLT : nochOffen ? (akNetflixStaffelUnklar(DURCHLAUF, reihe) ?? akNetflixNurGesammelt(DURCHLAUF, reihe)) : null
  const grund = nochOffen ? (endgueltig ?? grundOhneMeldung(reihe, akNetflixAusgangMerken(reihe, {}), w)) : null
  const ausgang = akNetflixAusgangMerken(reihe, { gesendet: w.gesendet.has(String(reihe)), grund: grund ?? (nochOffen ? 'noch offen' : 'laut Worker erledigt') })
  if (nochOffen && !ausgang.laeufe) akNetflixAusgangMerken(reihe, { ohneLauf: lageOhneLauf(reihe, w) })
  w.spur('Titel fertig', {
    reihe: String(reihe),
    staffeln: [...w.folgenJeStaffel(DURCHLAUF.alleFolgen ?? []).values()].map((g) => g.length),
    gemeldet: DURCHLAUF.gemeldet?.size ?? null,
    nochOffen,
    versuche,
    ausgang,
  })
  return { nochOffen, versuche, endgueltig: Boolean(endgueltig), grund }
}
