/**
 * Das Zeichnen des Meldeknopfs auf Amazon (`zeichnenRoh`), aus `amazon.js` herausgelöst (reiner Umbau).
 *
 * Die Funktion liest und ändert Zustand von `amazon.js` (Knopf, Liste, Zähler …). Statt ihn zu kopieren,
 * liegt er als `AK_ZEICHNEN_WELT` bereit: Eigenschaften mit Getter/Setter, die `amazon.js` beim Start
 * füllt. `with` löst jeden bloßen Namen im Rumpf dort auf — der Rumpf blieb dadurch Zeile für Zeile
 * unverändert. Lädt im Manifest vor `amazon.js`; Aufruf: `globalThis.AK_KNOPF_ZEICHNEN()`.
 */
/* Adressschlüssel ohne `autoplay`: Amazon räumt `?autoplay=0` nach dem Laden weg, Antworten blieben sonst „überholt“ (docs/wissen/erweiterung.md, 16.12.2026). */
globalThis.akPrimeAdressSchluessel = (adresse) =>
  typeof adresse === 'string' ? adresse.replace(/([?&])autoplay(=[^&]*)?(&|$)/g, (_, vor, _wert, nach) => (nach ? vor : '')) : adresse
globalThis.AK_ZEICHNEN_WELT = { __proto__: null }
with (globalThis.AK_ZEICHNEN_WELT) {
  globalThis.AK_KNOPF_ZEICHNEN = function zeichnenRoh() {
    if (taktVorspann()) return
    /* Einmal berechnen, mehrfach lesen: `quelltextPasst()` zieht `spuren()` mit (25.08.2026). */
    const { deutsch, geladen, fehlerseite, stoerung, nichtAbrufbar, gesperrteFolgen, regionWeg, wartet, zahlenStehen, freigabeReif, ladeFristReif } = lesestandBilden()
    if (knopfGrundzustand({ deutsch, geladen, wartet, zahlenStehen, freigabeReif, ladeFristReif })) return

    if (!geladen) return zeichnenUngeladen({ stoerung, fehlerseite, regionWeg, nichtAbrufbar, wartet, ladeFristReif })
    knopf.dataset.tot = 'false'
    const { wegInRegion, vollstaendig, istFilm, umfang, kanalHinweis, zugang } = umfangBilden({ geladen, regionWeg, wartet })

    if (gemeldetAnzeigen({ deutsch })) return

    /*
      Die Sperre steht auch beim Zeichnen, nicht nur im Melde-Pfad (Domestic Girlfriend, 28.08.2026): Ein Knopf, der etwas anbietet
      und es beim Klick abweist, ist eine Falle. Sie wartet aufs Sammeln (`vollstaendig`, seit 30.08.2026), nicht auf eine Zahl.
    */
    /* Eine Seite ohne Folgen bleibt eine Seite ohne Folgen, auch mit Zählstand (Tokyo Ghoul S4, 31.08.2026): Das beantwortet die **Seite**, nicht der Zählstand; die Acht-Sekunden-Frist bleibt, weil Amazon den Reiter spät baut. */
    /* Einmal fragen, zweimal verwenden — `seitenLage()` liest `body.innerText`. */
    const lageJetzt = seitenLage()
    if (sperrenVorMelden({ deutsch, istFilm, fehlerseite, regionWeg, nichtAbrufbar, vollstaendig, geladen, wegInRegion, freigabeReif, zahlenStehen, lageJetzt })) return
    meldbarBeschriften({ regionWeg, deutsch, vollstaendig, gesperrteFolgen, lageJetzt, geladen, wegInRegion, wartet, istFilm, umfang, zugang, kanalHinweis })
  }
  /**
   * **Was gemischt ist, wird als Bereich benannt — nicht als „Deutsch".**
   *
   * „Kill Blue" trägt Deutsch in Folge 1 bis 4 und Japanisch in 5 bis 12.
   * „🇩🇪 Deutsch · 12 Folgen" behauptet dort dreimal so viel, wie da ist
   * (Daniel, 25.08.2026, an drei Quellen nachgemessen). Der Knopf schreibt
   * deshalb, welche Folgen es wirklich sind.
   */
  const deutschBereiche = () => {
    const karte = gesehen.jeFolge
    if (!karte || !karte.size) return null
    const hat = (n) => (n ?? []).some((s) => /deutsch|german/i.test(s))
    const nummern = [...karte.entries()].filter(([, n]) => hat(n)).map(([nr]) => nr).sort((a, b) => a - b)
    if (!nummern.length || nummern.length === karte.size) return null
    const spannen = []
    let von = nummern[0]
    let bis = nummern[0]
    for (const nr of nummern.slice(1)) {
      if (nr === bis + 1) bis = nr
      else {
        spannen.push([von, bis])
        von = bis = nr
      }
    }
    spannen.push([von, bis])
    return spannen.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ')
  }
  /**
   * **Was nicht gelesen wurde, ist nicht „kein Deutsch".**
   *
   * Die Bereiche entstehen aus `gesehen.jeFolge` — den Folgen, zu denen eine
   * Antwort vorliegt. Fehlt eine Folge darin, klaffte im Text dieselbe Lücke
   * wie bei einer Folge ohne deutschen Ton: „Folge 1–4, 6–12" sagte beides.
   *
   * Bei „Hensuki" stand Folge 5 so als undeutsch da, obwohl Crunchyroll alle
   * zwölf synchronisiert führt — sie war auf der Prime-Seite gerade
   * aufgeklappt (Daniel, 27.08.2026, mit Gegenprobe: „auf echtem crunchyroll
   * webseite sind alle synchronisiert").
   *
   * Eine Lücke im Wissen als Befund auszugeben ist der teuerste Fehler, den
   * dieses Projekt machen kann: Sie wandert als `dub: false` in den Bestand
   * und sieht dort aus wie eine Messung.
   */
  /**
   * **Amazon mischt staffelinterne und durchlaufende Nummern.**
   *
   * InuYasha Staffel 4 zeigt „28 Folgen" und darin die Nummern 26, 27, 28 —
   * und dann 105 („Die Rache der legendären Krieger", 17. März 2003). Beides
   * ist richtig: Die Folge ist die 105. der Reihe und zugleich die 23. dieser
   * Staffel (TV Wunschliste führt sie als 04x23). Amazons Abschnittswähler
   * schreibt entsprechend „Folgen 26–105".
   *
   * Für die Lückenrechnung heißt das: Eine Nummer über der Staffelgröße ist
   * keine fehlende Folge, sondern eine anders gezählte. Sie wird mitgezählt,
   * aber nicht als Position gesucht — sonst meldet der Knopf Lücken, die es
   * nicht gibt, und die Meldung trüge sie als ungeprüft weiter.
   */
  const ungelesen = () => {
    const karte = gesehen.jeFolge
    const gesamt = gesehen.gesamtLautSeite ?? gesehen.gesamt
    if (!karte?.size || !Number.isFinite(gesamt)) return []
    const ausreisser = [...karte.keys()].filter((n) => n > gesamt).length
    const fehlt = []
    for (let n = 1; n <= gesamt; n++) if (!karte.has(n)) fehlt.push(n)
    /* Je Ausreißer eine Position weniger, die wirklich fehlt. */
    return fehlt.slice(0, Math.max(0, fehlt.length - ausreisser))
  }
  /** Schreibt den Text des Knopfes: Sprachstand, Umfang, Staffel, Zugang und Ziel; hält jeden Wechsel in der Spur fest. */
  const knopfBeschriften = ({ sprachStand, bereiche, gelesenText, istFilm, umfang, zugang, kanalHinweis, vollstaendig }) => {
    /*
      **Der Knopf nennt die Staffel, die er melden würde.**

      Er zeigte Sprache, Folgenzahl und Zugangsart — aber nicht, worauf sich
      das bezieht. Bei einer Serie mit mehreren Staffeln ist genau das die
      Frage.

      Bei einer Seite ohne Staffelwahl bleibt es weg — dort gibt es nichts zu
      verwechseln.
    */
    let staffelText2 = null
    try {
      const n = staffelNummer()
      staffelText2 = Number.isFinite(n) ? ` · ${globalThis.akPrimeStaffelBezeichnung(n, gesehen?.seite?.staffeln, quelltextVonFruehererSeite())}` : null
    } catch {
      staffelText2 = null
    }
    /*
      **Zweimal dieselbe Zahl ist eine Zahl zu viel.**

      Am 30.08.2026 stand über JoJo Staffel 5: „✕ kein Deutsch · 38 von 39
      gelesen · 37 Folgen" — drei Zahlen für zwei Sachverhalte, und die letzten
      beiden meinten dasselbe. Nennt der Sprachstand schon, wie viel gelesen
      wurde, ist der Umfang daneben Wiederholung.

      Ein Film behält seinen Zusatz: „Film" ist keine Zahl.
    */
    const umfangTeil = (bereiche || gelesenText) && !istFilm ? '' : ' · ' + umfang
    /*
      **Wohin die Meldung geht, steht auf dem Knopf.**

      Nur bei einem Auftrag aus der Suche: Auf einer Seite, die selbst in der
      Prüfliste steht, gibt es nichts zu verwechseln. Der Titel wird gekürzt —
      der Knopf soll nicht die halbe Seite einnehmen.
    */
    const zielTitel = eintrag?.ausSuche ? (eintrag.titel ?? '') : ''
    const kurz = zielTitel.length > 38 ? zielTitel.slice(0, 36) + '…' : zielTitel
    // Eine Seite außerhalb der Prüfliste sagt es in der Kopfzeile des Kastens; am Knopf steht, was er tut.
    const zielTeil = kurz ? ` · melden als „${kurz}"` : eintrag.unbekannt ? ' · Sprache melden' : wiedervorlage(listenId) ? ' · erneut melden' : ' · melden'
    const neuerText = `${sprachStand}${umfangTeil}${staffelText2 ?? ''}${zugang}${kanalHinweis}${zielTeil}`
    /*
      **Jeder Wechsel der Beschriftung wird mitgeschrieben.**

      Der Knopf sprang am 27.08.2026 von „✕ in dieser Region nicht mehr
      verfügbar" auf „🇩🇪 Deutsch · 12 Folgen" (Daniel, mit Bild). Beides kann
      stimmen — im Abo weg, als Kauf da —, aber welcher Stand am Ende gilt und
      woher der Umschwung kam, ist im Nachhinein nur mit dieser Spur zu klären.
    */
    if (neuerText !== knopf.textContent) {
      notiere('knopftext', { von: knopf.textContent, nach: neuerText, gelesen: gesehen?.jeFolge?.size ?? 0 })
    }
    knopf.textContent = neuerText
    knopf.dataset.teilweise = String(!vollstaendig)
  }
  /** Der Sprachstand des Knopfes (Bereiche, gelesen, ungelesen) aus dem, was die Seite hergab. */
  const sprachStandBilden = ({ deutsch, geladen, vollstaendig, bereiche, lueckenText }) => {
    /*
      **Zwei Angaben, ein Bezug — und kein Urteil ohne Grundlage.** „Folge 1–25 · 26 Folgen" las sich wie ein
      Widerspruch (Daniel, 27.08.2026); „von" stellt den Bezug her. Ein Urteil „kein Deutsch" über eine Staffel,
      von der zwei Drittel fehlen, ist keins (JoJo S5); ein **positiver** Befund gilt dagegen schon mit einer Folge.
    */
    const gesamtFolgen = gesehen.gesamtLautSeite ?? gesehen.gesamt
    const anteilGelesen = gesamtFolgen && gesehen?.jeFolge?.size ? gesehen.jeFolge.size / gesamtFolgen : 1
    /* „Zu wenig gelesen" gilt nur, solange noch etwas nachkommt: ist alles gesammelt, ist der Befund fertig. */
    const zuWenigGelesen = !deutsch && !bereiche && !vollstaendig && anteilGelesen < 0.34
    /*
      **Drei Zahlen, drei Bedeutungen** (Infinite Dendrogram, 30.08.2026): Folgen mit deutschem Ton, Amazons Zahl
      für die Staffel, tatsächlich gelesene Folgen. Jede Zahl trägt ihr Wort.
    */
    /* Zwei Zahlen nur, wenn etwas fehlt; gezählt wird mit `geladen`, nicht mit der rohen Kartengröße (siehe `geladeneFolgen()`). */
    /* Eine gesperrte Folge ist gelesen, nur nicht abrufbar (Captain Tsubasa 2018, 15.09.2026): eigene Zahl daneben. */
    const gesperrtZahl = gesehen.gesperrt?.size ?? 0
    const gelesenText =
      gesamtFolgen && geladen && geladen + gesperrtZahl < gesamtFolgen
        ? ` · ${geladen} von ${gesamtFolgen} gelesen${gesperrtZahl ? `, ${gesperrtZahl} gesperrt` : ''}`
        : gesperrtZahl && geladen
          ? ` · ${gesperrtZahl} gesperrt`
          : ''
    const sprachStand = bereiche
      ? `🇩🇪 Folge ${bereiche} deutsch${gelesenText}`
      : deutsch
        ? `🇩🇪 Deutsch${gelesenText || lueckenText}`
        : zuWenigGelesen
          ? `? unklar — erst ${gesehen.jeFolge.size} von ${gesamtFolgen} gelesen`
          : `✕ kein Deutsch${gelesenText || lueckenText}`
    return { sprachStand, gelesenText }
  }
  /** Die Zahlen der Staffel stehen noch nicht: Knopf gesperrt, nach 12 s ohne Fortschritt wird freigegeben, was gelesen ist. */
  const wartetAufZahlen = ({ deutsch, freigabeReif }) => {
    knopf.disabled = true
    /* Mehr gelesene Folgen als die Staffel hat, ist vermischt (Dragon Ball Super S2, 27.08.2026): der Stand geht weg, der nächste Takt liest neu. */
    /* Warten ist irgendwann keine Auskunft mehr (InuYasha S3, 27.08.2026): nach 12 s ohne Fortschritt wird freigegeben, was da ist; „(n ungelesen)" nennt die Lücke. */
    const langeStill = freigabeReif
    const etwasGelesen = (gesehen?.jeFolge?.size ?? 0) > 0
    if (langeStill && etwasGelesen) {
      notiere('warten-aufgegeben', {
        gesamt: gesehen?.gesamt ?? null,
        gelesen: gesehen?.jeFolge?.size ?? 0,
        stillMs: Date.now() - letzterFortschritt,
      })
      /* Die Zahl der Seite bleibt Grundlage für „(n ungelesen)"; sie auf die gelesene Zahl zu setzen verschwiege die Lücke. */
      gesehen.gesamtLautSeite = gesehen.gesamt
      gesehen.gesamt = gesehen.jeFolge.size
      letzterFortschritt = Date.now()
    }
    /*
      Zu viele Folgen werden weder gekappt noch geleert: seit 25.08.2026 trennt `fuerAdresse` die Folgen einer
      fremden Staffel ab, und Sprünge in der Nummerierung (Folge 25 neben 1025) sind echte Folgen (Daniel, 30.08.2026).
    */
    knopf.textContent = 'Staffel wechselt — einen Moment'
    /* Jede Sekunde dieses Zustands ist eine Sekunde Warten für Daniel. */
    notiere('wartet-auf-staffel', {
      wartetSeitMs: Date.now() - letzterFortschritt,
      gesamt: gesehen?.gesamt ?? null,
      gelesen: gesehen?.jeFolge?.size ?? 0,
      staffel: (() => {
        try {
          return staffelNummer()
        } catch {
          return null
        }
      })(),
    })
    knopf.dataset.deutsch = String(deutsch)
  }
  /** Wahr, wenn der Knopf wegen eines Staffelwechsels gesperrt ist (Staffel wird geladen, Wechsel wird übernommen). */
  const staffelWechselSperrt = () => {
    const staffelLautAdresse = staffelAusAdresse()
    const staffelLautSeite = staffelAusSeite()
    /* Der Titelwechsel innerhalb der Anwendung zählt mit: gerenderte Seite über dem Quelltext des vorigen Titels (25.08.2026). */
    const veraltet = Boolean(
      staffelLautAdresse && staffelLautSeite && staffelLautAdresse !== staffelLautSeite,
    )
    /* Ohne den Zeitpunkt ist die Frist sofort um und der Knopf verlangte gleich ein Neuladen. */
    if (!veraltet) widerspruchSeit = 0
    else if (!widerspruchSeit) widerspruchSeit = Date.now()
    /* Gewartet wird auf die Antwort zur jetzigen Adresse, nicht auf einen frischen Quelltext (Golden Kamuy S3); kommt keine, bleibt das Neuladen. */
    const nochKeineAntwort = gesehen.fuerAdresse !== globalThis.akPrimeAdressSchluessel(location.pathname + location.search)
    if (nochKeineAntwort && veraltet) {
      const wartetAufStaffel = Date.now() - widerspruchSeit < WIDERSPRUCH_MS
      knopf.disabled = wartetAufStaffel
      knopf.dataset.neuLaden = String(!wartetAufStaffel)
      // Solange geladen wird, gehoert der Zaehlstand noch zur alten Staffel --
      // ein Klick wuerde sie unter der neuen Nummer melden.
      knopf.dataset.wechselt = 'true'
      knopf.textContent = wartetAufStaffel
        ? 'Staffel wird geladen …'
        : '↻ hier klicken zum Neuladen'
      knopf.dataset.deutsch = 'false'
      return true
    }
    knopf.dataset.neuLaden = 'false'
    knopf.dataset.wechselt = 'false'

    /* Der Knopf wartet, bis `beiStaffelwechsel()` `id`, `listenId` und `eintrag` nachgezogen hat (Daniel, 09.09.2026) — höchstens einen Takt. */
    const kennungDerSeite = (() => {
      try {
        return asin()
      } catch {
        return null
      }
    })()
    if (kennungDerSeite && id && kennungDerSeite !== id) {
      knopf.disabled = true
      knopf.dataset.wechselt = 'true'
      knopf.textContent = 'Staffelwechsel wird übernommen …'
      knopf.title = `Die Seite steht auf ${kennungDerSeite}, der Auftrag noch auf ${id}. Eine Meldung von hier trüge die falsche Adresse.`
      knopf.dataset.deutsch = 'false'
      return true
    }

    return false
  }
  /** Wahr, wenn Adresse und Quelltext verschiedene Staffeln nennen und noch keine frische Antwort da ist: Knopf zeigt „Neuladen“. */
  const staffelUneins = () => {
    try {
      const adrStaffel = staffelAusAdresse()
      const qtStaffel = quelltextPasst() ? staffelAusSeite() : null
      /* Nur solange noch keine Antwort für diese Adresse da ist: bei einem Kanal-Titel bliebe der Quelltext dauerhaft alt und der Riegel zu (Kill Blue). */
      const frischeAntwort = gesehen?.fuerAdresse === globalThis.akPrimeAdressSchluessel(location.pathname + location.search)
      if (!frischeAntwort && Number.isFinite(adrStaffel) && Number.isFinite(qtStaffel) && adrStaffel !== qtStaffel) {
        notiere('staffel-uneins', { adresse: adrStaffel, quelltext: qtStaffel })
        knopf.style.display = ''
        /* Derselbe Zustand wie beim Wächter weiter unten: `wechselt` sperrt den Klick, `neuLaden` macht daraus die Handlung. */
        knopf.dataset.wechselt = 'true'
        knopf.dataset.neuLaden = 'true'
        knopf.dataset.deutsch = 'false'
        knopf.disabled = false
        knopf.textContent = `↻ Staffel ${adrStaffel} gewählt, Seite zeigt ${qtStaffel} — Neuladen`
        return true
      }
    } catch {
      /* Fehlt eine der beiden Angaben, greift der Riegel nicht — Zusatzsicherung, kein Ersatz für die Wächter darunter. */
    }
    return false
  }
  /** Schreibt den inneren Zustand des Knopfes als Datenfeld „diag“ (auslesbar ohne Skript). */
  const diagnoseSetzen = ({ lautSeite, passt, istVeraltet }) => {
    setzData(knopf, 'diag', JSON.stringify({
      folgen: gesehen.nummern.size,
      gesamt: gesehen.gesamt,
      sprachen: sprachenAusFolgen(),
      lautSeite,
      // Gelesen, nicht gerechnet — beide stehen oben schon fest. Ein erneuter
      // Aufruf zoege spuren() und seitenTitel() ein weiteres Mal mit.
      quelltextPasst: passt,
      quelltextVeraltet: istVeraltet,
      // Steht hier false, gehoert der Quelltext zu einem anderen Titel.
      kennungBekannt: kennungImQuelltextBekannt(),
      // Welche Folge welche Tonspuren traegt — daraus entstehen die Bereiche.
      jeFolge: Object.fromEntries(gesehen.jeFolge),
      frischeStaffel,
      ausSeite: asinAusSeite(),
      ausAdresse: asinAusAdresse(),
      // asin() faellt auf den Quelltext zurueck — hier steht es getrennt daneben,
      // damit die Diagnose nicht zweimal dieselbe Quelle zeigt.
      asinGemischt: asin(),
      quelltextZeichen: seitenHtml().length,
      /* Die Taktmesswerte stehen hier nicht: sie änderten sich je Takt und flackerten im DOM (Daniel, 30.08.2026); sie stehen im Diagnosebericht. */
    }))
  }
  /** Gleicht die Gesamtzahl der Staffel mit Quelltext und Seite ab; liefert die Zahl, die die Seite nennt. */
  const gesamtzahlAbgleichen = () => {
    const jetzt = { sprachen: new Set(), nummern: new Set(), gesamt: gesehen.seite?.folgenGesamt ?? null, jeFolge: new Map() }
    /*
      Der Quelltext füttert den Zählstand nicht mehr (Daniel, 25.08.2026, Kill Blue): bei einem Kanal-Titel führt er für jede
      Folge dieselben Sprachen und machte die Aufteilung der Widget-Antwort wieder platt. Der Zählstand kommt nur aus den
      Widget-Antworten, je Folge mit ihrer Adresse.
    */

    /* Die Gesamtzahl bleibt: Sie sagt, worüber ein Befund reicht, und steht im Seitengerüst vor der ersten Antwort. */
    if (!gesehen.gesamt && Number.isFinite(jetzt.gesamt)) gesehen.gesamt = jetzt.gesamt
    /* Was die Seite anzeigt, schlägt jede geerbte Zahl: sonst blieb die der vorigen Staffel stehen („3 von 26" für eine Staffel mit einer Folge). */
    const lautSeite = seitenLage().folgenLautSeite
    /* Ohne Gesamtzahl ist jede Teilmenge „vollständig" (JoJo S3: „3 Folgen" bei 48): die Zahl der Seite füllt die Lücke. */
    if (lautSeite && (!gesehen.gesamt || (lautSeite !== gesehen.gesamt && !quelltextPasst()))) {
      gesehen.gesamt = lautSeite
    }
    /* Der Quelltext fasst den Zählstand nicht mehr an: Er ist nach einem Staffelwechsel die veraltete Quelle (25.08.2026); ein Wechsel wird an der Adresse erkannt. */
    /*
      Eine Abweichung ist kein Ereignis, eine Änderung ist eins (Digimon Adventure S2, 28.08.2026): Sonst stieß jeder Takt die
      Ruhefrist neu an, `zahlenStehen` wurde nie wahr und die Freigabe nach zwölf Sekunden nie erreicht.
    */
    if (jetzt.gesamt && jetzt.gesamt !== gesehen.gesamt) {
      if (gesehen.gesamt && jetzt.gesamt !== letzteQuelltextGesamt) {
        gesamtGeaendertAm = Date.now()
        gemeldeteStaffel = null
      }
      letzteQuelltextGesamt = jetzt.gesamt
      /*
        Die Gesamtzahl aus dem Quelltext gilt nur, solange keine Antwort da ist.
        Sonst gewinnt die Antwort — sie meint die Folgenliste, um die es geht.
      */
      if (!gesehen.fuerAdresse) gesehen.gesamt = jetzt.gesamt
    }
    return { lautSeite }
  }
  /** Diese Staffel ist gemeldet, andere nicht: Knopf weg, die Marke nennt die nächste offene Staffel. */
  const staffelGemeldetZeigen = ({ deutsch, jetzigeStaffel }) => {
    const offen = gesamtDerSerie(listenId) - Object.keys(staffelnDerSerie(listenId)).length
    /* Kein „gemeldet“ mehr, und die Zahl nennt nur, wer sie kennt: `gesamt` meint die ganze Serie, mehrere Listeneinträge teilen sie (Jujutsu Kaisen, 25.08.2026). */
    /* Was als Nächstes dran ist, steht am Knopf: die kleinste Staffel ohne Meldung; eine erfundene Nummer wäre schlimmer als keine. */
    const naechsteOffene = () => {
      try {
        const zahl = staffelZahl()
        if (!Number.isFinite(zahl) || zahl < 2) return null
        /* Über die Serie hinweg, nicht über die Kennung dieser Staffel: Prime gibt jeder Staffel eine eigene ASIN (Daniel, 27.08.2026). */
        const serie = titelKern(seitenTitel())
        const fertige = {}
        for (const k of Object.keys(erledigt)) {
          const e = erledigt[k]
          if (!e?.staffeln) continue
          if (serie && titelKern(e.serie ?? e.titel ?? '') !== serie && k !== listenId) continue
          for (const n of Object.keys(e.staffeln)) fertige[n] = true
        }
        return globalThis.akPrimeNaechsteStaffel(gesehen?.seite?.staffeln, zahl, fertige, jetzigeStaffel)
      } catch {
        return null
      }
    }
    const weiterMit = offen > 0 ? naechsteOffene() : null
    /* Bleibt eine Staffel offen, sagt die Marke, welche als Nächstes dran ist; sonst verschwindet der Knopf, die Haken bleiben. */
    if (offen > 0) {
      /* Eine Zeile statt zwei (Daniel, 17.09.2026): Die Wegweisung wandert in die Marke, der Knopf geht. */
      knopf.style.display = 'none'
      weiterText =
        `✓ Staffel ${staffelText(jetzigeStaffel)} gemeldet` +
        (weiterMit ? ` · weiter mit Staffel ${weiterMit}` : '')
      weiterTextPfad = location.pathname
      durchFuerPfad = location.pathname
      gemeldetMarke(true, weiterText)
    } else {
      knopf.style.display = 'none'
    }
    knopf.disabled = true
    knopf.dataset.deutsch = String(deutsch)
  }
  /** Alles durch: Knopf weg, die Marke „gemeldet ✓“ bleibt (über den Pfad-Merker). */
  const alleDurchZeigen = ({ deutsch }) => {
    /* Rot heißt „hier ist nichts mehr“: `dataset.tot` blieb sonst stehen (02.09.2026). Der Knopf geht, die Checkliste sagt es schon (Daniel, 02.09.2026). */
    knopf.style.display = 'none'
    knopf.disabled = true
    knopf.dataset.deutsch = String(deutsch)
    /*
      Der Knopf geht, die Auskunft bleibt (Film ohne Checkliste, Daniel 06.09.2026): Die Marke steht links in der Fußzeile. Der
      Zweig merkt sich den Pfad (`durchFuerPfad`), statt sie nur zu setzen — sonst nähme der Takt sie wieder weg (4.13.6).
    */
    durchFuerPfad = location.pathname
    weiterText = null
    gemeldetMarke(true, 'gemeldet ✓')
  }
  /** Wahr, wenn für diese Seite alles gemeldet ist; sonst fällt der Pfad-Merker der Marke weg. */
  const alleDurchBerechnen = ({ abgehakt, schonGemeldet }) => {
    const auftragOffen = (() => {
      try {
        const a = suchauftrag()
        return Boolean(a?.suchUrl && !istGemeldet(a.suchUrl))
      } catch {
        return false
      }
    })()
    /* Auch eine Seite, die der Briefkasten nicht führt, ist offen (aniverse, 02.09.2026): ein Riegel an zwei von drei Stellen ist keiner. Ohne Antwort von Stand und Briefkasten gilt nichts als erledigt. */
    const datenDa = standZiele !== null && briefkastenSeiten !== null
    /* Das Auswahlfeld zählt mit (Daniel, 17.09.2026, Kuroko): Es kann eine zweite, ungemeldete Staffel anbieten. */
    const auswahlOffen = (() => {
      try {
        const zahl = staffelZahl()
        return Number.isFinite(zahl) && zahl > Object.keys(staffelnDerSerie(listenId)).length
      } catch {
        return false
      }
    })()
    const alleDurch =
      datenDa && Boolean(abgehakt) && schonGemeldet && fertig(listenId) && !auftragOffen && !seiteOffen() && !auswahlOffen
    if (!alleDurch && durchFuerPfad === location.pathname) {
      durchFuerPfad = null
      weiterText = null
    }
    return { alleDurch }
  }
  /** Letzte Stufe des Zeichnens: Region-, Sperr- und Wartezweige, sonst Beschriftung des meldbaren Knopfes. */
  const meldbarBeschriften = ({ regionWeg, deutsch, vollstaendig, gesperrteFolgen, lageJetzt, geladen, wegInRegion, wartet, istFilm, umfang, zugang, kanalHinweis }) => {
    /*
      Der Regionshinweis ist eine Aussage über das Angebot und gehört **vor** jede Zählung (Chaika S1, 24.08.2026) — aber nur, wo
      kein deutscher Ton gefunden wurde: Amazon setzt denselben Satz auch an einzelne Folgen (Mahouka S2, 25.08.2026), und aus
      einem Ausschnitt entsteht nie ein Nein, ein Ja sehr wohl.
    */
    if (regionWeg && !deutsch && (!vollstaendig || gesperrteFolgen > 0)) {
      knopf.disabled = false
      knopf.dataset.tot = 'true'
      knopf.dataset.deutsch = 'false'
      knopf.textContent = '✕ in dieser Region nicht mehr verfügbar — melden'
      return
    }

    /**
     * Fehlende Folgen auf einer Seite mit Regionshinweis fehlen nicht — sie
     * sind gesperrt. Dann gibt es nichts nachzuladen, und die Meldung geht mit
     * dem, was belegt ist.
     */
    const keinDeutschDaten = {
      sollFolgen: globalThis.akPrimeSollFolgen(gesehen, lageJetzt.folgenLautSeite, geladen + wegInRegion),
      geladen,
      gesperrt: wegInRegion,
    }
    /* Dieselbe Regel und Quelle für „nicht abrufbar“ (`dataset.tot`) wie im Klick: was er abweist, bietet der Knopf nicht an. */
    if (vollstaendig && !globalThis.akPrimeMeldungErlaubt({ nichtAbrufbar: knopf.dataset.tot === 'true', deutsch, ...keinDeutschDaten })) {
      const sperre = globalThis.akPrimeKeinDeutschSperre({ ...keinDeutschDaten, kanal: ueberKanal() })
      knopf.disabled = true
      knopf.dataset.deutsch = 'false'
      knopf.textContent = sperre.text
      knopf.title = sperre.title
      return
    }
    if (!vollstaendig && !(regionWeg && deutsch)) {
      knopf.disabled = true
      knopf.textContent = wartet
        ? `${deutsch ? '🇩🇪' : '·'} ${geladen} von ${gesehen.gesamt} — lädt nach`
        : `${geladen} von ${gesehen.gesamt} — Abschnitte selbst öffnen`
      knopf.dataset.deutsch = String(deutsch)
      return
    }
    knopf.disabled = false
    const bereiche = deutschBereiche()
    const luecken = ungelesen()
    const lueckenText = luecken.length ? ` (${luecken.length} ungelesen)` : ''
    const { sprachStand, gelesenText } = sprachStandBilden({ deutsch, geladen, vollstaendig, bereiche, lueckenText })
    knopfBeschriften({ sprachStand, bereiche, gelesenText, istFilm, umfang, zugang, kanalHinweis, vollstaendig })
  }
  /** Wahr, wenn ein Sperrzweig den Knopf schon gezeichnet hat (keine Folgenliste, Folgen fehlen, Staffelwechsel, Zahlen noch nicht stabil). */
  const sperrenVorMelden = ({ deutsch, istFilm, fehlerseite, regionWeg, nichtAbrufbar, vollstaendig, geladen, wegInRegion, freigabeReif, zahlenStehen, lageJetzt }) => {
    if (
      !lageJetzt.hatFolgenReiter &&
      !lageJetzt.folgenLautSeite &&
      !istFilm &&
      !fehlerseite &&
      !regionWeg &&
      Date.now() - letzterFortschritt > 8000
    ) {
      knopf.dataset.tot = 'true'
      knopf.disabled = false
      knopf.dataset.deutsch = String(deutsch)
      knopf.textContent = '✕ keine Folgen für diese Staffel — melden'
      knopf.title =
        'Diese Seite führt keine Folgenliste. Was hier an Zahlen steht, stammt aus einer anderen Staffel.'
      return true
    }
    if (!nichtAbrufbar && !istFilm && !vollstaendig && gesehen.gesamt) {
      const fehlend = Math.max(0, gesehen.gesamt - geladen - wegInRegion)
      knopf.disabled = true
      knopf.dataset.deutsch = String(deutsch)
      /* „0 fehlen noch“ trotz Sperre log über sich selbst (Daniel, 30.08.2026): Wo die Zahl nichts erklärt, muss der Text es tun. */
      knopf.textContent =
        fehlend === 0
          ? `${geladen} von ${gesehen.gesamt} gelesen — ein Abschnitt fehlt noch`
          : deutsch
            ? `${geladen} von ${gesehen.gesamt} Folgen gelesen — ${fehlend} fehlen noch` +
              (gesehen.abschnitte?.unlesbar ? ` (${gesehen.abschnitte.unlesbar} Reiter nicht lesbar)` : '')
            : globalThis.akPrimeLeseStand({ sollFolgen: gesehen.gesamt, geladen, gesperrt: wegInRegion, fertig: false })
      knopf.title =
        'Solange nicht jede Folge gelesen ist, sagt die Meldung mehr, als geprueft wurde. ' +
        '„Deutsch gefunden" gilt fuer die Sprache sofort — die Zahl der Folgen aber erst, wenn sie stimmt.'
      return true
    }

    /*
      Unvollständig geladen oder frisch gewechselt: dann wird nicht gemeldet. `vollstaendig` allein trägt nicht — bei 13 alten
      und 26 neuen Folgen ist `13 >= 13` erfüllt. Adresse und Quelltext müssen dieselbe Staffel meinen: Beim Dropdown-Wechsel
      tauscht Amazon die Adresse sofort, den Quelltext gar nicht (GOSICK, 24.08.2026). Verglichen wird deshalb die
      **Staffelnummer**, nicht die Kennung — verschiedene ASINs in Adresse und Quelltext sind der Normalfall.
    */
    if (staffelWechselSperrt()) return true
    if (!zahlenStehen) {
      wartetAufZahlen({ deutsch, freigabeReif })
      return true
    }
    return false
  }
  /** Wahr, wenn die Staffel schon gemeldet ist oder der gespeicherte Stand fehlt und der Knopf deshalb nur eine Auskunft zeigt. */
  const gemeldetAnzeigen = ({ deutsch }) => {
    /* Solange der gespeicherte Stand fehlt, wird nichts angeboten: `speicherLesen` ist asynchron, ein „melden“-Knopf, der seine Meinung ändert, ist falsch. */
    if (!standGeladen) {
      knopf.disabled = true
      knopf.textContent = 'prüfe Melde-Status …'
      knopf.dataset.deutsch = String(deutsch)
      return true
    }
    const jetzigeStaffel = staffelSchluessel()
    const abgehakt = erledigt[listenId]
    const schonGemeldet = Boolean(abgehakt?.staffeln?.[jetzigeStaffel])
    /* „Alles gemeldet“ verlangt zweierlei: Die Zahl allein trägt nicht (Barbapapa), zusätzlich zählt, ob **diese** Staffel dabei ist. */
    /* Ein offener Auftrag schlägt „alles gemeldet“ (Danganronpa 3, 30.08.2026): Der Abhak-Speicher kennt nur Adresse und Staffel, die Prüfliste weiß es besser. */
    const { alleDurch } = alleDurchBerechnen({ abgehakt, schonGemeldet })

    /* Alles durch — dann gibt es hier nichts mehr zu tun. */
    if (alleDurch) {
      alleDurchZeigen({ deutsch })
      return true
    }

    /* Diese Staffel steht schon im Bestand — kein zweites Mal: Eine zweite Meldung kann einen guten Befund durch einen schlechteren ersetzen. */
    /*
      Was nicht angekommen ist, gilt nicht als gemeldet, auch am Knopf (Daniel, 30.08.2026). Der vierte Sperrzweig griff wirklich:
      Der lokale Abhak-Speicher kennt keine zweite Ausgabe desselben Werks (Diagnosebericht, 02.09.2026).
    */
    if (
      (schonGemeldet || gemeldeteStaffel === jetzigeStaffel) &&
      !nichtAngekommen(listenId) &&
      !wiedervorlage(listenId) &&
      !seiteOffen()
    ) {
      staffelGemeldetZeigen({ deutsch, jetzigeStaffel })
      return true
    }
    return false
  }
  /** Vollständigkeit, Umfangstext, Kanalhinweis und Zugangsart des Knopfes aus dem, was gelesen wurde. */
  const umfangBilden = ({ geladen, regionWeg, wartet }) => {
    /* Folgen, die in dieser Region nicht mehr laufen, fehlen nicht, sie sind weg (Mahouka S2, 25.08.2026): Die Staffel gilt als vollständig gelesen. */
    const wegInRegion = globalThis.akPrimeGesperrteZahl(gesehen.gesperrt, seitenLage().regionFolgen)
    /* Prime teilt eine Staffel in Bände (Yu-Gi-Oh! ZEXAL S3, 25.08.2026): **Vollständig** ist, wenn kein Abschnitt mehr aussteht, nicht wenn eine Zahl erreicht ist. */
    const vollstaendig = istVollstaendig(
      gesehen.abschnitte,
      geladen + wegInRegion,
      gesehen.gesamt,
      Date.now() - letzterFortschritt,
    )
    /* Ein Film ist keine Folge (Sing a Bit of Harmony, 23.08.2026): erkannt an fehlender Folgenzahl und genau einer Einheit; die „1 Folge“ des Seitengerüsts (Blood-C) zählt nicht. */
    const istFilm = (istFilmSeite() || !gesehen.gesamt) && geladen === 1
    const umfang = istFilm
      ? 'Film'
      : vollstaendig
        ? `${geladen} ${geladen === 1 ? 'Folge' : 'Folgen'}`
        : regionWeg
          ? // Was fehlt, ist gesperrt — die Zahl sagt, worüber der Befund gilt.
            `${geladen} von ${gesehen.gesamt}, Rest nicht in Region`
          : `${geladen} von ${gesehen.gesamt}` +
            (wartet ? ' — lädt nach' : ' — Abschnitte selbst öffnen')
    // Bei einem Kanal-Titel ist die Angabe ein Hinweis, kein Beleg.
    const kanalHinweis = ueberKanal() ? ' · ⚠ Kanal' : ''
    // Die Zugangsart gehört an den Knopf — sonst meldet man sie blind mit.
    const art = zugangsart()
    /* Steht dieselbe Staffel zweimal im Angebot, gilt der Preis nur hier (Mob Psycho 100 II): Der Zusatz steht vor dem Klick am Knopf. */
    const mehrereAusgaben = ausgabenDieserStaffel() > 1
    const zugang =
      (art && art !== 'abo' ? ` · ${ZUGANG_TEXT[art]}` : '') + (mehrereAusgaben ? ' (diese Ausgabe)' : '')
    return { wegInRegion, vollstaendig, istFilm, umfang, kanalHinweis, zugang }
  }
  /** Setzt den Grundzustand des Knopfes; wahr, wenn nichts mehr zu zeichnen ist (Stand unverändert, Knopf versteckt, Seite wechselt). */
  const knopfGrundzustand = ({ deutsch, geladen, wartet, zahlenStehen, freigabeReif, ladeFristReif }) => {
    const stand = globalThis.akPrimeZeichenStand(deutsch, geladen, gesehen.gesamt, wartet, zahlenStehen, freigabeReif, ladeFristReif, standGeladen)
    if (stand === letzterStand) return true
    letzterStand = stand
    try {
      knopf.title = zustandAlsText()
    } catch {
      /* Die Diagnose darf den Knopf nie aufhalten. */
    }

    knopf.dataset.deutsch = String(deutsch)
    /* Kommt nichts, ist auch das eine Auskunft — erst nach der Geduldsfrist, dann als `nichtAbrufbar`, nicht als „kein Deutsch“ (seit 20.08.2026). */
    knopf.disabled = geladen ? false : wartet
    /* Der Prüflisten-Riegel steht ganz vorn (JoJo S2, 25.08.2026): Was nicht auf der Prüfliste steht, wird nicht geprüft — sie sagt bereits, was zu tun ist. */
    /*
      **Ein Suchauftrag zählt wie ein Listeneintrag; eine unbekannte Prime-Seite darf melden** (F109 = A, 07.11.2026,
      vorher „Weg statt grau"): Der Bau ordnet sie zu oder legt sie in die Liste ohne Zuordnung. Weg bleibt der Knopf nur
      auf Seiten ohne Prime-Video-Merkmal und ohne geladene Prüfliste (`akPrimeKnopfVersteckt`).
    */
    if (meldenVersteckt()) {
      knopf.style.display = 'none'
      return true
    }
    knopf.style.display = ''

    /** Ein Knopf, der zur alten Seite gehört, wird nicht angeboten: Jede Auskunft darunter stammt aus dem Quelltext; es löst sich von selbst, sobald Amazon nachgezogen hat. */
    if (quelltextVonFruehererSeite() || globalThis.akPrimeKennungAlt(document.querySelector('.ak-amazon-suchhinweis .ak-meldet')?.dataset?.kennung, asinAusAdresse())) {
      knopf.disabled = true
      knopf.textContent = 'Seite wechselt …'
      knopf.title = 'Die Angaben gehören noch zur vorigen Seite. Einen Augenblick.'
      return true
    }
    return false
  }
  /** Liest den Stand der Seite (Sprache, Folgen, Lage, Fristen) und schreibt die Diagnose; liefert die Werte, die der Takt weiterverwendet. */
  const lesestandBilden = () => {
    const passt = quelltextPasst()
    const istVeraltet = quelltextVeraltet()
    /* Der Quelltext wird nicht mehr gelesen, auch nicht für die Gesamtzahl: sie steht im Hydration-Block (Daniel, 25.08.2026). */
    const { lautSeite } = gesamtzahlAbgleichen()

    /* Der innere Zustand, auslesbar ohne Skript: `JSON.parse(document.querySelector('.ak-amazon-knopf').dataset.diag)`. */
    diagnoseSetzen({ lautSeite, passt, istVeraltet })
    /* Der Befund kommt aus den Folgen, nicht aus dem Sammel-Set (Hell Mode, 30.08.2026): Das Set sammelt über alles je Eingegangene, `jeFolge` nennt, was auf **dieser** Seite steht. */
    const deutsch = deutschInFolgen()
    const geladen = geladeneFolgen()
    if (geladen !== letzteZahl) {
      letzteZahl = geladen
      letzterFortschritt = Date.now()
    }
    /* Auf eine Fehlerseite wartet niemand acht Sekunden (Daniel, 24.08.2026); gelesen werden sichtbarer Text und Quelltext, weil der Hinweis in beiden stehen kann. */
    const lage = seitenLage()
    const { fehlerseite, stoerung, nichtAbrufbar } = lage

    /* Eine gesperrte Folge sperrt nicht die Staffel (Yu-Gi-Oh! ZEXAL S2, 25.08.2026): weg ist sie nur, wenn keine abrufbare Folge übrig bleibt. */
    const gesperrteFolgen = gesehen.gesperrt?.size ?? 0
    const offeneFolgen = gesehen.nummern.size
    const regionWeg = globalThis.akPrimeStaffelRegionWeg(gesperrteFolgen, offeneFolgen, lage.regionWeg)

    /* „Nicht mehr in deiner Region“ ist eine Auskunft, ein Fehler keine (Chaika, 24.08.2026): eine Störung wird nie zum Befund. */
    const wartet = !fehlerseite && Date.now() - letzterFortschritt < GEDULD_MS
    /* Die Beruhigungsfrist gehört in die Signatur: Eine Anzeige, die von der Zeit abhängt, braucht die Zeit darin (Daniel, 24.08.2026). */
    const zahlenStehen = Date.now() - gesamtGeaendertAm > RUHE_MS
    /* Auch die Freigabe nach zwölf Sekunden gehört in die Signatur: sonst löst ein Stillstand die Prüfung nicht auf, die ihn auflösen soll (Digimon Adventure, 28.08.2026). */
    const freigabeReif = Date.now() - letzterFortschritt > WARTE_FRIST_MS
    /* Und die dritte Schwelle (acht Sekunden bis „Tonspuren nicht gefunden“) genauso: **Jede Frist, die einen Text ändert, steht in der Signatur.** */
    const ladeFristReif = Date.now() - letzterFortschritt > 8000
    return { deutsch, geladen, fehlerseite, stoerung, nichtAbrufbar, gesperrteFolgen, regionWeg, wartet, zahlenStehen, freigabeReif, ladeFristReif }
  }
  /** Erste Stufe des Zeichnens: Sendezustand, Suchseite, Marke, Staffel-Uneinigkeit, Folgenzahl-Hinweis; wahr, wenn der Takt hier endet. */
  const taktVorspann = () => {
    /* Auf einer Suchseite gibt es nichts zu melden — in jedem Takt (Daniel, 27.08.2026): Eine Trefferliste hat keine Staffel, keine
       Folgen und keine Kennung, und der Takt zeichnete alle 500 ms neu. */
    /* Während des Sendens gehört der Knopf dem Klick, nicht dem Takt. */
    if (sendetGerade) return true

    if (jetztAufSuchseite()) {
      knopf.style.display = 'none'
      gemeldetMarke(false)
      return true
    }

    /*
      **Der Takt beginnt ohne Marke — außer dieser Befund ist gemeldet (Sperre) oder alles durch.**
      Ohne die Sperre hier blendeten Zweige den Knopf aus und der Kasten blieb leer (06.09. und 16.10.2026).
    */
    {
      const an = meldeSperre.gesperrt() || durchFuerPfad === location.pathname
      const wegweisung = weiterTextPfad === location.pathname ? weiterText : null
      gemeldetMarke(an, an ? (wegweisung ?? 'gemeldet ✓') : undefined)
    }

    /* Solange Adresse und Quelltext verschiedene Staffeln nennen, wird nicht gemeldet (Food Wars, 28.08.2026): zwei schon berechnete Zahlen, und wenn sie sich unterscheiden, ist eine falsch. */
    if (staffelUneins()) return true

    /* Eine Staffel ohne Folgenliste hat nichts zu melden (JoJo S2–4); die Prüfung hängt an `hatFolgenReiter` weiter unten, weil ein eigener `seitenLage()`-Aufruf je Takt den Quelltext lädt (Pokémon, 28.08.2026). */
    /* Die Folgenzahl der Seite ist kein Riegel: Prime bündelt oder teilt Reihen anders als AniList (Captain Tsubasa, Chibi Maruko-chan, 28.08.2026); der Bau ordnet zu, hier bleibt nur der Hinweis. */
    const auftragJetzt = eintrag?.ausSuche ? suchauftrag() : null
    if (auftragJetzt?.folgen && Number.isFinite(gesehen?.gesamt) && gesehen.gesamt > 0) {
      if (gesehen.gesamt !== auftragJetzt.folgen) {
        notiere('andere-folgenzahl', { erwartet: auftragJetzt.folgen, hier: gesehen.gesamt })
      }
    }
    return false
  }
  /** Der Knopf, solange noch keine Folge geladen ist (aus `zeichnenRoh` herausgelöst). */
  const zeichnenUngeladen = ({ stoerung, fehlerseite, regionWeg, nichtAbrufbar, wartet, ladeFristReif }) => {
    if (ungeladenGemeldet()) return
    if (stoerung) {
      // Eine Störung ist kein Befund — hier wird nicht gemeldet.
      knopf.dataset.tot = 'false'
      knopf.disabled = true
      knopf.textContent = 'Amazon meldet einen Fehler — Seite neu laden'
      return
    }
    /**
     * Eine Staffel ohne Folgenliste ist nicht „nicht abrufbar".
     *
     * Amazon führt dieselbe Staffel zweimal, wenn es sie im Abo **und** zum
     * Kauf gibt — und die Fassung, die im Abo fehlt, hat gar keine
     * Folgenliste: kein „Folgen"-Reiter, nur „Ähnliches" und „Details".
     * Belegt am 25.08.2026 an JoJo (B0CG7SS9KL): Das Auswahlfeld führt
     * „Staffel 3" und „Staffel 4" je zweimal, einmal mit Kaufsymbol. Die
     * Fassung mit Symbol trägt 48 deutsche Folgen, die andere nichts.
     *
     * Ein `weg` von hier würde den **ganzen Verweis** entfernen — für eine
     * Serie, die woanders vollständig dasteht. Der Knopf schickt Daniel
     * deshalb zur anderen Fassung, statt eine Meldung anzubieten.
     *
     * Erkannt wird es am fehlenden Reiter, nicht am Kaufsymbol: Der Reiter
     * ist die Aussage über die Folgenliste, das Symbol nur über den Preis.
     */
    const hatFolgenReiter = seitenLage().hatFolgenReiter
    if (ungeladenFilm()) return
    if (ungeladenOhneReiter({ hatFolgenReiter, fehlerseite, regionWeg, nichtAbrufbar, wartet })) return
    if (ungeladenLautSeite({ regionWeg, nichtAbrufbar, fehlerseite, wartet, ladeFristReif })) return
    knopf.dataset.tot = String(regionWeg || nichtAbrufbar || !wartet)
    knopf.disabled = false
    knopf.textContent = regionWeg
      ? '✕ in dieser Region nicht mehr verfügbar — melden'
      : nichtAbrufbar
        ? '✕ derzeit nicht verfügbar — melden'
        : wartet
          ? 'Tonspuren noch nicht geladen'
          : '✕ nicht abrufbar — melden'
    if (!regionWeg && !nichtAbrufbar && wartet) knopf.disabled = true
    return
  }
  /**
   * Auch eine tote Seite bleibt gemeldet: Eine Fehlerseite hat keine geladenen Folgen und erreicht
   * „✓ gemeldet" weiter unten nie — ohne diese Prüfung wäre der Knopf nach dem Melden gleich wieder offen.
   */
  const ungeladenGemeldet = () => {
    const totAbgehakt = erledigt[listenId]
    /*
      **Eine Seite, auf der noch niemand nachgesehen hat, ist nicht „gemeldet".**

      Der Auftrag läuft unter der Adresse aus dem Bestand — bei einem
      Suchauftrag also unter der Suchadresse. Wer den Kauftitel gemeldet hat,
      hat damit den Auftrag berührt, aber nicht die zweite Ausgabe: Prime führt
      denselben Anime über einen Kanal **und** als Kauftitel.

      Am 02.09.2026 sperrte genau das die zweite Meldung („kein melden möglich
      bei #3"), obwohl der Briefkasten die aniverse-Kennung gar nicht führte.
      `seiteOffen()` fragt ihn: Steht die Kennung dieser Seite nicht unter den
      gemeldeten, ist hier noch nichts passiert.
    */
    if ((gemeldeteStaffel !== null || Object.keys(totAbgehakt?.staffeln ?? {}).length) && !seiteOffen()) {
      /*
        **Gemeldet ist gemeldet — und das ist kein toter Verweis.**

        Die Farbe haengt an , und der Wert blieb hier stehen, wie
        ihn der Zustand davor hinterlassen hatte. Nach dem Melden eines Films
        mit Kauf- und Leihangebot stand deshalb ein rotes "alles gemeldet" da,
        obwohl die Meldung durchging (Daniel, 25.08.2026, Zaehler 77 auf 76).

        Rot heisst in dieser Oberflaeche "hier ist nichts mehr" — genau das
        Gegenteil dessen, was gerade passiert ist.
      */
      /*
        **„Alles gemeldet" braucht keinen Knopf — die Checkliste sagt es schon.**

        Daniel am 02.09.2026: „alles gemeldet kann komplett entfernt werden,
        weil es durch die checkbox box schon klar ist das alles gemeldet wurde."
        Ein Knopf, der nichts auslöst, ist Fläche ohne Handlung; die Haken in
        der Zeile darüber stehen ohnehin da und sagen dasselbe genauer.

        **Auf einer toten Seite gibt es diese Haken nicht** (Daniel, 19.09.2026,
        Peace Maker Kurogane: „nach reload ist der meldeknopf weg, obwohl dort
        gemeldet stehen müsste"). Eine 404 hat keine Staffeln, also keine
        Checkliste — und der Merker „eben gemeldet" hängt an der Sitzung, nach
        dem Neuladen ist er weg. Hier sagt es deshalb die Marke.
      */
      knopf.style.display = 'none'
      knopf.disabled = true
      gemeldetMarke(true)
      return true
    }
    /**
     * **Dieselbe Staffel zweimal im Auswahlfeld — die zweite ist erledigt.**
     *
     * JoJo führt „Staffel 3" und „Staffel 4" je zweimal: einmal mit
     * Kaufsymbol und vollständiger Folgenliste, einmal im Abo und ohne jede
     * Folge. Wer die Kauffassung gemeldet hat, hat die Staffel beantwortet —
     * die leere Zwillingsseite darf daraus kein zweites, widersprechendes
     * `weg` machen. Daniel am 25.08.2026: „diese doppelt gelisteten staffeln
     * bereiten probleme".
     *
     * Der Vergleich läuft über die Nummer, nicht über die Kennung: Beide
     * Fassungen tragen dieselbe Staffelnummer, und genau darauf kommt es an.
     */
    const dieseStaffel = staffelSchluessel()
    /*
      Auch hier gilt: Eine Seite, deren Kennung der Briefkasten nicht führt, ist
      offen — was auch immer lokal abgehakt wurde. Derselbe Griff wie im Zweig
      darüber; er fehlte hier, und der Knopf blieb gesperrt (02.09.2026).
    */
    if (totAbgehakt?.staffeln?.[dieseStaffel] && !seiteOffen()) {
      knopf.disabled = true
      knopf.textContent = `✓ Staffel ${staffelText(dieseStaffel)} gemeldet`
      knopf.title =
        'Diese Staffel steht im Auswahlfeld zweimal — gemeldet wurde die Fassung mit Folgen.'
      return true
    }
    return false
  }
  /**
   * **Ein Film hat keinen „Folgen"-Reiter — und ist trotzdem in Ordnung** (25.08.2026, „Bayonetta:
   * Bloody Fate", „Heidi"): Ohne diesen Zweig stand dort „✕ keine Folgen — melden" oder die Zahlen
   * des vorigen Titels. Nach einem Wechsel ohne Neuladen ist der Quelltext der des vorigen Titels, und
   * eine `EpisodeList` gibt es bei Filmen nicht; die einzige ehrliche Auskunft ist dann: neu laden.
   *
   * **Ein Film mit frischem Quelltext** liest seine Tonspuren direkt aus dem Block der Seite
   * (28.08.2026, „Blood-C: The Last Dark"); sonst lief er bis zum Warte-Zweig durch und stand fest.
   */
  const ungeladenFilm = () => {
    if (istFilmSeite() && !quelltextVeraltet() && !gesehen.jeFolge.size) {
      const film = filmAusSeite()
      if (film) {
        gesehen.fuerAdresse = globalThis.akPrimeAdressSchluessel(location.pathname + location.search)
        gesehen.gesamt = null
        gesehen.jeFolge.set(1, film.sprachen)
        gesehen.nummern.add(1)
        gesehen.metaJeFolge ??= new Map()
        gesehen.metaJeFolge.set(1, {
          kennung: film.kennung,
          nummer: 1,
          titel: film.titel,
          erschienen: film.erschienen,
          dauerSek: film.dauerSek,
          sprachen: film.sprachen,
          untertitel: film.untertitel,
        })
        letzterFortschritt = Date.now()
      }
    }
    if (istFilmSeite() && quelltextVeraltet()) {
      knopf.dataset.tot = 'false'
      knopf.disabled = false
      knopf.textContent = '↻ Seite neu laden — Film, Daten noch vom vorigen Titel'
      knopf.title =
        'Ein Film hat keine Folgenliste, die nachgeladen werden könnte. Nach einem Wechsel ' +
        'ohne Neuladen steht im Quelltext noch der vorige Titel.'
      return true
    }
    return false
  }
  /**
   * `!fehlerseite` gehört dazu — sonst frisst die Regel den toten Verweis.
   *
   * Eine Amazon-Fehlerseite („Suchen Sie etwas?") hat naturgemäß auch
   * keinen „Folgen"-Reiter, und die Regel schickte Daniel dort zu einer
   * anderen Fassung, die es nicht gibt: „inu ni kann ich nicht als toten
   * link melden" (25.08.2026, Minuten nach dem Einbau).
   *
   * Der Unterschied: Bei JoJo **gibt** es die Seite, sie führt nur diese
   * eine Fassung ohne Folgen. Hier gibt es die Seite nicht.
   */
  const ungeladenOhneReiter = ({ hatFolgenReiter, fehlerseite, regionWeg, nichtAbrufbar, wartet }) => {
    /*
      Kein Reiter **und** keine Folgenzahl: Dann führt die Staffel bei Amazon
      nichts — anders als eine Seite, die nur noch lädt.

      **Eine Fehlerseite ist keine Staffel ohne Folgen** (Daniel, 19.09.2026,
      Peace Maker Kurogane `B0D59HJGBZ`, mit zwei Bildern): Auf Amazons 404
      stand erst richtig „✕ nicht abrufbar — melden", nach acht Sekunden
      sprang der Knopf auf das gesperrte „führt keine Folgen" — die tote
      Adresse ließ sich nicht mehr melden. Auf einer Fehler-, Region- oder
      Nicht-verfügbar-Seite gilt deshalb der Melde-Knopf darunter.
    */
    if (
      !hatFolgenReiter &&
      !fehlerseite &&
      !nichtAbrufbar &&
      !regionWeg &&
      !seitenLage().folgenLautSeite &&
      !istFilmSeite() &&
      Date.now() - letzterFortschritt > 8000
    ) {
      notiere('staffel-ohne-folgen', { gelesen: gesehen?.jeFolge?.size ?? 0 })
      knopf.disabled = true
      knopf.textContent = 'Diese Staffel führt bei Amazon keine Folgen'
      return true
    }
    if (!hatFolgenReiter && !fehlerseite && !regionWeg && !nichtAbrufbar && !wartet && !istFilmSeite()) {
      /**
       * **Gesperrt war zu viel** (Daniel, 25.08.2026: „keine folgen für die
       * staffel - melden nicht möglich", an „Space Dandy" Staffel 2).
       *
       * Die Regel entstand für JoJo, wo dieselbe Staffel zweimal im
       * Auswahlfeld steht und nur die Kauffassung Folgen führt — dort ist
       * eine Meldung falsch, die andere Fassung ist einen Klick entfernt.
       * „Space Dandy" hat aber genau zwei Staffeln, eine davon ohne jede
       * Folge, und keine Alternative dazu. Der Knopf schickte Daniel zu einer
       * Fassung, die es nicht gibt.
       *
       * Welcher der beiden Fälle vorliegt, sieht der Mensch vor dem Bildschirm
       * am Auswahlfeld — die Erweiterung sieht es nicht. Also entscheidet er:
       * Der Knopf sagt, was er weiß, lässt melden und warnt im Tooltip.
       *
       * Gefährlich ist das nicht: Ein `weg` löscht nichts, es landet in der
       * Arbeitsliste (`fetch-pruefungen.ts`) und wird dort vorgelegt.
       */
      knopf.dataset.tot = 'true'
      knopf.disabled = false
      knopf.textContent = '✕ keine Folgen für diese Staffel — melden'
      knopf.title =
        'Steht dieselbe Staffel noch einmal im Auswahlfeld (meist mit Kaufsymbol), ' +
        'dort nachsehen statt melden — dann führt nur die andere Fassung die Folgen.'
      return true
    }
    return false
  }
  /**
   * **Eine Seite, die "48 Folgen" schreibt, ist nicht "nicht abrufbar".**
   *
   * Hierher fuehrt jeder Weg, auf dem keine einzige Folge gelesen wurde —
   * auch der, auf dem der Quelltext bewusst verworfen wurde und der
   * Mitleser noch nichts geliefert hat. Das ist "unbekannt", nicht
   * "nichts", und der Unterschied entscheidet ueber eine Meldung, die
   * einen Verweis loescht.
   *
   * Daniel am 25.08.2026 an JoJo Staffel 3: Nach dem Neuladen stand
   * "nicht abrufbar - melden" ueber einer Seite mit achtundvierzig
   * sichtbaren Folgen.
   *
   * Zeigt die Seite eine Folgenzahl an, wird deshalb gesperrt statt
   * gemeldet. Lieber nicht melden koennen als falsch melden.
   */
  const ungeladenLautSeite = ({ regionWeg, nichtAbrufbar, fehlerseite, wartet, ladeFristReif }) => {
    if (seitenLage().folgenLautSeite && !regionWeg && !nichtAbrufbar && !fehlerseite) {
      knopf.dataset.tot = 'false'
      knopf.disabled = true
      /*
        **„Noch nicht geladen" liest sich wie ein Fehler — meistens ist es
        Warten.** Nach einem Wechsel ohne Neuladen holt der Mitleser die
        Folgenliste; gemessen am 25.08.2026 dauerte das rund drei Sekunden,
        der Abruf selbst 554 ms. Daniels Eindruck war trotzdem „geht nicht",
        und das lag an diesem Satz.

        Also sagt der Knopf, was gerade geschieht — und ab wann es wirklich
        hakt. Die Grenze liegt bei acht Sekunden: Das ist mehr als das
        Doppelte des gemessenen Falls und immer noch kurz genug, dass niemand
        ins Leere wartet.
      */
      knopf.textContent =
        ladeFristReif
          ? 'Tonspuren nicht gefunden — Seite neu laden'
          : 'Folgen werden geladen …'
      /*
        **Ab hier steht fest, dass nichts kam — und das gehört gemeldet.**

        Acht Sekunden sind mehr als das Doppelte des gemessenen Normalfalls
        (554 ms). Was danach noch „nicht gefunden" heißt, ist ein Vorfall:
        Vielleicht hat Amazon den Seitenaufbau geändert, vielleicht greift ein
        Muster nicht mehr. Stünde das nur auf dem Knopf oder in der Konsole,
        erführe es niemand.

        Netflix meldet denselben Zustand seit 4.17.11 als `ohne_tonspur`.
        Der Riegel „je Art und Seite einmal" fängt den Takt ab, in dem
        `zeichnen()` läuft.
      */
      if (ladeFristReif) {
        void vorfallMelden('ohne_tonspur', {
          text: 'Nach acht Sekunden keine Tonspur auf der Seite gefunden',
        })
      }
      return true
    }
    return false
  }
}
