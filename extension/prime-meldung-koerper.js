/**
 * Der Körper einer Prime-Meldung an den Worker, aus dem Klick-Handler in `amazon.js` herausgelöst (reiner Umbau).
 *
 * Der Handler reicht, was er zum Zeitpunkt des Sendens gelesen hat, als `welt` herein: Werte und die
 * Lesefunktionen der Seite. Feldnamen, Reihenfolge und Werte bleiben wie vorher. Lädt im Manifest vor `amazon.js`;
 * Aufruf: `globalThis.akPrimeMeldungKoerper(teil, welt)`.
 */
{
  function anfangFelder({ eintrag, meldungKopf }) {
    return {
      plattform: 'primevideo',
      url: eintrag.url,
      ...meldungKopf(),
    }
  }

  /**
   * **Die Suchadresse, unter der dieser Auftrag stand.**
   *
   * Ein Suchauftrag wird auf der **Titelseite** gemeldet, nicht auf der
   * Suchseite — der Worker erfuhr deshalb nie, dass die Suche erledigt
   * ist. Für „schon gemeldet?" blieb bei Suchadressen nur der lokale
   * Vermerk, und der ist nicht abgeglichen: Wird eine Meldung im
   * Briefkasten verworfen, bleibt er stehen und sperrt den Auftrag.
   *
   * Real am 02.09.2026 bei „Is This a Zombie?": Briefkasten leer, Knopf
   * „gemeldet ✓", und Daniel kam nicht weiter — „ich hab ihn nicht
   * melden können". Zu beheben war es nur mit einem Konsolenbefehl,
   * und das ist genau, was seine Regel vom 28.08.2026 ausschließt:
   * „single source of truth … kein lokales zurücksetzen only".
   *
   * Mit diesem Feld weiß der Briefkasten es, und `?zaehlen=1` gibt die
   * erledigten Suchadressen zurück. Der lokale Vermerk überbrückt dann
   * nur noch die Sekunden bis zur nächsten Antwort — seine eigentliche
   * Aufgabe.
   */
  function suchUrl({ eintrag, suchauftrag }) {
    try {
      return eintrag.ausSuche ? (eintrag.url ?? suchauftrag()?.suchUrl ?? null) : (suchauftrag()?.suchUrl ?? null)
    } catch {
      return null
    }
  }

  /**
   * **Die Kennung der Seite, auf der wirklich gelesen wurde.**
   *
   * `url` ist die Adresse aus unserer Prüfliste — dieselbe für beide
   * Ausgaben eines Titels. Prime führt aber regelmäßig zwei: „My First
   * Girlfriend is a Gal" liegt als Kauftitel mit **11 Folgen und FSK 16**
   * (die KAZÉ-Fassung samt OVA) und über den Crunchyroll-Kanal mit
   * **10 Folgen und FSK 18**, mit völlig anderen Folgentiteln — zwei
   * Lokalisierungen, zwei Angebote (Daniel, 30.08.2026, mit Bildern).
   *
   * Ohne dieses Feld tragen beide Meldungen dieselbe Adresse, und die
   * zweite überschreibt die erste schon im Briefkasten. Die Kennung
   * stand bisher nur im Fließtext der Notiz.
   */
  function seitenKennung({ asin }) {
    try {
      return asin() ?? null
    } catch {
      return null
    }
  }

  function folgenFelder(teil, { sprachen, nichtAbrufbar, deutsch }) {
    return {
      sprachen: teil ? teil.sprachen : sprachen,
      /* Ohne Mischung bleibt das Feld leer — dann gilt der Befund der Staffel. */
      folge_nr: teil ? teil.folgeNr : undefined,
      /*
        Die gültigen Werte stehen in `worker/src/pruefung-speichern.ts` — nachlesen, nicht
        erraten: Die erste Fassung schickte `befund: 'ja'` und bekam HTTP 400
        (Digimon Tamers, 23.08.2026).
      */
      /*
        **Stufe 1 des Meldemodells: Verfügbarkeit und Sprache getrennt** (22.09.2026,
        docs/konzept-meldungen-architektur.md). Der Worker leitet daraus das alte
        `befund` (`weg` / `dub` / `kein_dub`) für den heutigen Einleser ab. Prime
        liest jede Folge einzeln aus der Seite — gemessen, nie angenommen.
      */
      ...(nichtAbrufbar
        ? { vorhanden: 'nein', art: 'gemessen' }
        : { vorhanden: 'ja', ton_de: (teil ? teil.deutsch : deutsch) ? 'ja' : 'nein', art: 'gemessen' }),
    }
  }

  function staffelFelder(teil, { eintrag, seitenTitel, staffelNummer, gemeldeterBand, zugangsart, ueberKanal, geladen }) {
    return {
      /**
       * Kennen wir den Titel nicht, wird er von der Seite gelesen.
       *
       * Ohne ihn wäre die Meldung nicht zuzuordnen — und eine Meldung, die
       * niemand zuordnen kann, ist keine. Amazon setzt den Serientitel in
       * `<title>`, mit angehängtem „ansehen | Prime Video" o. Ä.; der Teil
       * hinter dem senkrechten Strich fällt weg.
       */
      titel: eintrag.titel ?? seitenTitel(),
      /**
       * Die Staffelnummer aus dem Verweis-Parameter, als Zahl.
       *
       * Alle Staffeln einer Serie können sich eine ASIN teilen — bei „Oshi
       * no Ko" ist `B0GFPBT6FG` die Sammelseite für alle drei. Dann ist die
       * Nummer das Einzige, was die Staffeln auseinanderhält, und sie
       * gehört in ihr Feld statt in einen Satz.
       *
       * **Und der Quelltext ist die zweite Quelle, nicht keine.** Bis zum
       * 25.08.2026 stand hier allein `staffelAusAdresse()`. Wer eine Seite
       * öffnet, ohne im Auswahlfeld zu wechseln, hat kein `_sN` in der
       * Adresse — die Meldung ging dann ohne Nummer raus. Gemessen im
       * Briefkasten: **203 von 297** Prime-Meldungen tragen `staffel: null`,
       * und in der Übersicht liest sich das als „S ohne Nummer" neben den
       * nummerierten (Daniel, 25.08.2026, mit Bild).
       *
       * `staffelAusSeite()` liest `seasonNumber` aus dem Quelltext und
       * schließt die Lücke — aber nur, solange der Quelltext zu dieser
       * Staffel gehört. Nach einem Wechsel gehört er zur vorigen.
       *
       * Ein Film bekommt weiterhin `null`, und das ist richtig: Er hat
       * keine Staffel, und eine erfundene 1 wäre schlimmer als keine Angabe.
       */
      staffel: staffelNummer(),
      /* Nur gesetzt, wenn Prime die Staffel in Bände geteilt hat. */
      band: gemeldeterBand,
      /**
       * Wie man an den Titel kommt — im Abo, gegen Geld, oder beides.
       *
       * Der Datensatz führt 202 Amazon-Verweise mit behaupteter
       * Zugangsart „Mit Abo", die niemand geprüft hat. Diese Angabe ist
       * die einzige, die sie berichtigen kann.
       */
      zugang: zugangsart(),
      /**
       * Laeuft der Titel ueber einen fremden Kanal, ist die
       * Sprachangabe ein Hinweis und kein Beleg — siehe `ueberKanal()`.
       * Die Pipeline muss das wissen, sonst wird aus einer Vermutung
       * eine Handpruefung.
       */
      ueberKanal: ueberKanal(),
      /**
       * Die geprüfte Folgenzahl, als Zahl.
       *
       * Sie stand bisher nur in der Notiz („alle 11 Folgen geprüft") und
       * musste dort beim Auswerten wieder herausgeklaubt werden. Geschickt
       * wird die **geladene** Zahl, nicht die behauptete Gesamtzahl: Nur
       * über die reicht der Befund.
       */
      folgen: teil ? 1 : geladen,
    }
  }

  function zugangFelder({ zugangsart, abos }) {
    return {
      /**
       * Zugangsart und Abos als eigene Felder, nicht nur als Fließtext.
       *
       * Beides steht seit jeher auf dem Melde-Knopf („🇩🇪 Deutsch · 12 Folgen
       * · Kaufen oder leihen"), landete aber nur in der Notiz und musste
       * dort beim Auswerten wieder herausgeklaubt werden — derselbe Umweg,
       * den die Folgenzahl schon hinter sich hat.
       *
       * Bei Prime ist das die einzige Quelle: Kein öffentlicher Dienst nennt
       * die Zugangsart, weshalb am 24.08.2026 alle 203 Amazon-Suchadressen
       * ungeprüft „Mit Abo" trugen.
       *
       * `abos` trägt die `benefitId`-Liste. Sie unterscheidet, was von außen
       * nicht zu sehen ist: ob ein Titel Prime-eigen läuft oder über einen
       * Kanal. Bei „Kill Blue" meldete Amazon zwölf deutsche Folgen — die
       * aber nur sieht, wer das ADN-Kanal-Abo hat; ohne es sind es vier.
       */
      zugang: zugangsart(),
      abos: abos(),
    }
  }

  /**
   * **Die Folgen selbst — roh, ohne Deutung.**
   *
   * Bis 3.76 schickte die Meldung ein Urteil: `dub`, eine Folgenzahl, ein
   * Sprachbündel. Die Grundlage dafür — Titel, Erstausstrahlung, Laufzeit
   * je Folge — las der Leser längst aus, und die Meldung warf sie weg.
   *
   * Damit war jede spätere Frage unbeantwortbar („ist das dieselbe
   * Folge?", „gehört diese Staffel zu unserem Eintrag?"), und genau
   * deshalb musste die Erweiterung sie im Browser beantworten. Am
   * 27.08.2026 hat das neununddreißig Fassungen an einem Abend gekostet.
   *
   * Jetzt geht die Liste mit. Die Zuordnung passiert im Bau gegen TMDB —
   * dort liegen Folgentitel und Erstausstrahlungsdaten, gegen die sich
   * das abgleichen lässt.
   */
  /*
    **Ein gti-Auftrag nennt keine Seite** (24.12.2026, The Detective Is Already Dead): `kennungAus` ist dort leer,
    und jede Staffel, die der Durchgang besuchte, trug die Kennung des Auftrags. Verglichen wird die Staffelnummer
    aus dem Auftragsnamen mit der der Seite; nennt Seite oder Name keine, gilt nur die Seite, auf der die
    Weiterleitung ankam. Die gti der Seite taugt nicht: Sie ist eine andere als die des Auftrags.
  */
  const GTI_AUFTRAG = /[?&]gti=(amzn1\.dv\.gti\.[a-z0-9-]+)/
  const GTI_LANDUNG = 'ak-prime-gti-landung:'

  function auftragsStaffel(eintrag) {
    const namen = [eintrag?.titel, ...(eintrag?.eintraege ?? []).map((e) => e?.name)]
    for (const name of namen) {
      const n = /(?:Staffel|Season)\s*(\d+)|\b(\d{1,2})(?:st|nd|rd|th) Season/i.exec(name ?? '')
      if (n) return Number(n[1] ?? n[2])
    }
    return null
  }

  function fremdeStaffelBeiGti(eintrag, hierKennung, staffelNummer) {
    const gti = GTI_AUFTRAG.exec(eintrag?.url ?? '')?.[1]
    if (!gti) return false
    const soll = auftragsStaffel(eintrag)
    const ist = staffelNummer()
    if (soll !== null && Number.isFinite(ist)) return soll !== ist
    return !hierKennung || sessionStorage.getItem(GTI_LANDUNG + gti) !== hierKennung
  }

  /* Läuft beim Laden: `amazon.js` hat vor dem Sprung die gti gemerkt, hier steht, wo er ankam. */
  function gtiLandungMerken() {
    try {
      if (!/[?&]ref_=atv_dl_rdr\b/.test(location.search)) return
      const sprung = JSON.parse(sessionStorage.getItem('ak-prime-gti-sprung') ?? 'null')
      const seite = /\/(?:dp|detail)\/([A-Z0-9]{10,32})/.exec(location.pathname)?.[1]
      if (seite && sprung && Date.now() - sprung.zeit < 120000) sessionStorage.setItem(GTI_LANDUNG + sprung.kennung, seite)
    } catch {
      /* Ohne Speicher bleibt nur die Staffelnummer. */
    }
  }
  gtiLandungMerken()

  /*
    **Unsere Titel-Kennung geht mit — sie loest die Zuordnung.**

    Gemessen am 28.08.2026: Von 67 gemeldeten Adressen liess sich
    genau eine einem Titel zuordnen. Der Bau suchte ueber die Adresse
    in `titles.streams.url`; ein Titel ohne Verweis steht dort nicht.
    Die Kennung liegt hier im Auftrag bereit und beendet das Raten.
  */
  /*
    **Die Kennung steht eine Ebene tiefer — deshalb kam nie eine an.**

    Das Feld wurde am 28.08.2026 eingebaut, damit die Zuordnung nicht
    mehr über die Adresse raten muss. Es blieb trotzdem leer: In
    `AK_OFFENE_AMAZON` trägt der äußere Eintrag Titel und Adresse, die
    AniList-Kennung steht je Werk in `eintraege[]`. Gemessen am
    31.08.2026: **0 von 21 Adressen** haben ein äußeres `id`, 19 haben
    eines in `eintraege`. Alle 795 gemeldeten Rohfolgen kamen deshalb
    mit `titel_id: null` an, und der Bau ordnete **null** davon zu.

    Genommen wird sie nur, wenn sie **eindeutig** ist: Hängen zwei
    Werke an derselben Adresse, entscheidet nicht der erste Treffer,
    sondern der Bau über die Folgentitel.
  */
  function titelId({ eintrag, asin, kennungAus, suchauftrag, staffelNummer }) {
    try {
      /*
        **Nach einem Staffelwechsel gilt die Kennung des Auftrags nicht mehr**
        (17.09.2026, Golden Kamuy): Der Auftrag meint die Seite, von der er
        kam. Steht jetzt eine andere Kennung in der Adresse, entscheidet der
        Import über die Staffelnummer.
      */
      const hierKennung = String(asin() ?? '')
      const auftragsSeite = kennungAus(eintrag?.url ?? '') ?? suchauftrag()?.zielAsin ?? null
      if (hierKennung && auftragsSeite && auftragsSeite !== hierKennung) return null
      if (fremdeStaffelBeiGti(eintrag, hierKennung, staffelNummer)) return null
      if (eintrag?.id != null) return eintrag.id
      const ids = [...new Set((eintrag?.eintraege ?? []).map((e) => e?.id).filter((x) => x != null))]
      if (ids.length === 1) return ids[0]
      return suchauftrag()?.id ?? null
    } catch {
      return null
    }
  }

  /*
    **Gesperrte Folgen gehen mit — als `vorhanden: 'nein'`.**

    Bis 4.20 fielen sie hier ganz heraus (`gesehen.gesperrt`), und mit ihnen die
    Beobachtung „diese Folge gibt es bei Prime nicht". Das neue Urteil je Folge
    braucht sie. Der heutige Zuordner sieht sie nicht: `?rohfolgen=1` lässt sie
    aus, bis Stufe 2 ihn ersetzt (Migration 035).

    `ton_de` ist `unbekannt`, wenn die Folge keine Tonspuren nennt — leer heißt
    „nicht gezeigt", nicht „kein Deutsch" (Captain Tsubasa, 15.09.2026).
  */
  function rohfolgen({ gesehen, gemeldeterBand, staffelNummer }) {
    const staffelNr = (() => {
      try {
        return staffelNummer()
      } catch {
        return null
      }
    })()
    const baue = (f, vorhanden) => {
      const sprachen = f.sprachen ?? []
      return globalThis.AK_ROH_FOLGE.rohFolge({
        vorhanden,
        ton_de:
          vorhanden === 'nein' || !sprachen.length
            ? 'unbekannt'
            : sprachen.some((x) => /deutsch|german/i.test(x))
              ? 'ja'
              : 'nein',
        asin: f.kennung ?? null,
        gti: f.gti ?? null,
        nummer: f.nummer ?? null,
        titel: f.titel ?? null,
        erschienen: f.erschienen ?? null,
        dauerSek: f.dauerSek ?? null,
        sprachen,
        /* `null` = Amazon nannte kein Untertitelfeld; `[]` = gelesen, keine. */
        untertitel: f.untertitel ?? null,
        staffelText: gemeldeterBand ?? null,
        staffelNr,
        /* Gelesen aus Amazons Antwort je Folge; leere Tonspuren heißen „nichts gesagt", nicht „gemessen: keine". */
        gemessen: {
          staffel: gemeldeterBand != null || staffelNr != null,
          nummer: f.nummer != null,
          titel: f.titel != null,
          ton: sprachen.length > 0,
          untertitel: Array.isArray(f.untertitel),
        },
      })
    }
    const aufgenommen = [
      ...[...(gesehen.metaJeFolge ?? new Map()).values()].map((f) => ({ f, vorhanden: 'ja' })),
      ...[...(gesehen.gesperrt ?? new Map()).values()].map((f) => ({ f, vorhanden: 'nein' })),
    ]
    /*
      **Keine Folge fällt heraus, weil ihre Nummer fehlt oder doppelt ist** (20.12.2026). `metaJeFolge` führt je Nummer
      eine Folge; Folgen ohne Nummer (Specials) und Nummernkollisionen blieben bis hier draußen. Der Leser schickt
      deshalb zusätzlich die Rohliste (`gesehen.rohFolgen`), und was darin noch nicht aufgenommen ist, geht mit.
    */
    const bekannt = new Set(aufgenommen.map(({ f }) => f.kennung).filter(Boolean))
    const zusaetzlich = (gesehen.rohFolgen ?? [])
      .filter((f) => !(f.kennung && bekannt.has(f.kennung)))
      .map((f) => ({ f, vorhanden: f.verfuegbar === false ? 'nein' : 'ja' }))
    return [...aufgenommen, ...zusaetzlich].map(({ f, vorhanden }) => baue(f, vorhanden))
  }

  /**
   * Die Notiz sagt, worüber der Befund reicht.
   *
   * Ein Befund über 24 von 51 Folgen ist kein Befund über die Staffel.
   * Wer das später liest, muss es sehen können, ohne die Seite noch
   * einmal zu öffnen.
   */
  function notiz({ asin, vollstaendig, geladen, gesehen, gesperrtN, abos, eintrag, asinAusAdresse, id, staffelAusAdresse, zugangsart, seitenLage, ausgabenDieserStaffel, ueberKanal, nichtAbrufbar, kennungAus }) {
    return (
      `Amazon-Seite ${asin()}: ` +
      (vollstaendig
        ? geladen === 1 && !gesehen.gesamt
          ? 'Film geprüft'
          : `alle ${geladen} ${geladen === 1 ? 'Folge' : 'Folgen'} geprüft` +
            (gesperrtN ? `, ${gesperrtN} in der Region gesperrt` : '')
        : `nur ${geladen} von ${gesehen.gesamt} Folgen geladen — Rest ungeprüft`) +
      `, Abos: ${abos().join(', ') || 'keine Angabe'}` +
      (eintrag.unbekannt ? ' — Staffel nicht im Bestand, Titel von der Seite gelesen, unbekannt=1' : '') +
      /* Der Einleser (`pipeline/lib/pruefungen-staffelseite.ts`) wertet eine Meldung mit diesem Zeichen nur für die Seite aus, auf der sie entstand. */
      (globalThis.akPrimeNurStaffelseite({ nichtAbrufbar, geladen, eintrag, gesehen, seitenLage, asin, kennungAus }) ? ', nur-staffelseite=1' : '') +
      /* Damit sucht der Bau nach einer anderen Seite, statt den Titel aufzugeben. */
      (nichtAbrufbar && globalThis.akPrimeLeerBelegt({ gesehen, seitenLage, asin, eintrag }) ? ', ohne-folgen=1' : '') +
      // Beide Kennungen, solange sie auseinandergehen können: Die eine
      // steht in der Adresse, die andere im Quelltext, und nur die
      // zweite meint die gezeigte Staffel.
      (asinAusAdresse() && asinAusAdresse() !== id ? `, Seitenadresse: ${asinAusAdresse()}` : '') +
      (staffelAusAdresse() ? `, laut Adresse Staffel ${staffelAusAdresse()}` : '') +
      /**
       * Die Zugangsart auch in die Notiz, nicht nur ins Feld.
       *
       * Die Tabelle im Worker hat keine Spalte dafür, und anlegen lässt
       * sie sich mit den vorhandenen Berechtigungen nicht (D1-API
       * antwortet 7403). Das Feld bleibt trotzdem im Meldekörper — es
       * schadet nicht und trägt, sobald die Spalte da ist. Bis dahin ist
       * die Notiz der Träger: `zugang=kauf` steht maschinenlesbar drin.
       */
      (zugangsart() ? `, zugang=${zugangsart()}` : '') +
      /* Maschinenlesbar wie `zugang=`: Der Import baut daraus ASIN → gti (gti-Brücke, 17.09.2026). */
      (gesehen.seite?.gti ? `, gti=${gesehen.seite.gti}` : '') +
      /*
        **Die Regionssperre gehört in die Meldung, auch wenn Folgen übrig sind.**
    
        Daniel am 31.08.2026 an „Shakugan no Shana": Die Seite trägt oben
        und unter Folge 1 „In deiner Region nicht mehr auf Prime Video
        verfügbar", die Meldung ging trotzdem als `dub` mit
        `zugang=abo_und_kauf` heraus — ohne jeden Hinweis darauf.
    
        Der Knopf urteilt zu Recht so: `regionWeg` gilt erst, wenn **keine**
        Folge mehr abrufbar ist (bei „Chaika" waren es 12 von 24, und die
        übrigen 12 laufen). Hier sind alle 24 lesbar, weil der Titel
        **kaufbar** bleibt — weg ist nur das Abo.
    
        Für die Sprachfrage ändert das nichts, für die Zugangsart schon.
        Der Vermerk steht deshalb in der Notiz, statt den Befund zu kippen:
        „deutsch" bleibt wahr, „im Abo" womöglich nicht.
      */
      (() => {
        try {
          return seitenLage().regionWeg ? ', regionsperre=laut Seite nicht mehr im Abo' : ''
        } catch {
          return ''
        }
      })() +
      /*
        Die Notiz trägt es maschinenlesbar mit, aus demselben Grund wie
        `zugang=`: Ohne den Vermerk sähe „kauf" im Datensatz aus wie eine
        Aussage über den Titel, und sie gilt nur für diese Ausgabe.
      */
      ((() => {
        const gleiche = ausgabenDieserStaffel()
        return gleiche > 1 ? `, ausgaben=${gleiche} (Zugangsart gilt nur für diese)` : ''
      })()) +
      (ueberKanal()
        ? ' — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'
        : '')
    )
  }

  /** Nur die Rohfolgen — für die Zusicherungen (`prime-roh-folgen.test.cjs`). */
  globalThis.akPrimeRohfolgen = rohfolgen

  globalThis.akPrimeMeldungKoerper = function akPrimeMeldungKoerper(teil, welt) {
    return {
      ...anfangFelder(welt),
      suchUrl: suchUrl(welt),
      seiten_kennung: seitenKennung(welt),
      ...folgenFelder(teil, welt),
      ...staffelFelder(teil, welt),
      ...zugangFelder(welt),
      titelId: titelId(welt),
      rohfolgen: rohfolgen(welt),
      notiz: notiz(welt),
    }
  }
}
