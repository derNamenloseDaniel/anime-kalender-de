/**
 * Das Zeichnen des Meldeknopfs auf Amazon (`zeichnenRoh`), aus `amazon.js` herausgelöst (reiner Umbau).
 *
 * Die Funktion liest und ändert Zustand von `amazon.js` (Knopf, Liste, Zähler …). Statt ihn zu kopieren,
 * liegt er als `AK_ZEICHNEN_WELT` bereit: Eigenschaften mit Getter/Setter, die `amazon.js` beim Start
 * füllt. `with` löst jeden bloßen Namen im Rumpf dort auf — der Rumpf blieb dadurch Zeile für Zeile
 * unverändert. Lädt im Manifest vor `amazon.js`; Aufruf: `globalThis.AK_KNOPF_ZEICHNEN()`.
 */
/* Adressschlüssel einer Titelseite: Pfad und Staffel, sonst nichts. Amazon räumt nach dem Laden `?autoplay=0` weg (16.12.2026) und hängt `?tr=de` an (24.12.2026); jeder Zusatz im Schlüssel machte die Antworten „überholt“ (docs/wissen/erweiterung.md). */
globalThis.akPrimeAdressSchluessel = (adresse) =>
  /^\/(?:dp|gp\/video\/detail)\//.test(adresse) ? `${adresse.split('?')[0]}|${/[?&]ref_=[^&]*_s(\d+)/.exec(adresse)?.[1] ?? ''}` : adresse
globalThis.AK_ZEICHNEN_WELT = { __proto__: null }
with (globalThis.AK_ZEICHNEN_WELT) {
  globalThis.AK_KNOPF_ZEICHNEN = function zeichnenRoh() {
    if (taktVorspann()) return
    /* Einmal berechnen, mehrfach lesen: `quelltextPasst()` zieht `spuren()` mit (25.08.2026). */
    const { deutsch, geladen, fehlerseite, stoerung, nichtAbrufbar, gesperrteFolgen, regionWeg, wartet, zahlenStehen, freigabeReif, ladeFristReif } = lesestandBilden()
    if (knopfGrundzustand({ deutsch, geladen, wartet, zahlenStehen, freigabeReif, ladeFristReif })) return

    if (!geladen && seiteErledigtZeigen({ deutsch, geladen, vollstaendig: false })) return
    if (!geladen) return zeichnenUngeladen({ stoerung, fehlerseite, regionWeg, nichtAbrufbar, wartet, ladeFristReif })
    knopf.dataset.tot = 'false'
    const { wegInRegion, vollstaendig, istFilm, umfang, kanalHinweis, zugang } = umfangBilden({ geladen, regionWeg, wartet })

    if (gemeldetAnzeigen({ deutsch }) || seiteErledigtZeigen({ deutsch, geladen, vollstaendig })) return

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
      globalThis.akPrimeKnopfAus(knopf, 'staffel-gemeldet')
      weiterText =
        `✓ Staffel ${staffelText(jetzigeStaffel)} gemeldet` +
        (weiterMit ? ` · weiter mit Staffel ${weiterMit}` : '')
      weiterTextPfad = location.pathname
      durchFuerPfad = location.pathname
      gemeldetMarke(true, weiterText)
    } else {
      globalThis.akPrimeKnopfAus(knopf, 'staffel-gemeldet')
    }
    knopf.disabled = true
    knopf.dataset.deutsch = String(deutsch)
  }
  /** Alles durch: Knopf weg, die Marke „gemeldet ✓“ bleibt (über den Pfad-Merker). */
  const alleDurchZeigen = ({ deutsch }) => {
    /* Rot heißt „hier ist nichts mehr“: `dataset.tot` blieb sonst stehen (02.09.2026). Der Knopf geht, die Checkliste sagt es schon (Daniel, 02.09.2026). */
    globalThis.akPrimeKnopfAus(knopf, 'alles-gemeldet')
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
      /* Die gelesenen Folgen gehören zu einer anderen Staffel: weder sie noch ein „weg“ melden, sondern neu lesen. */
      knopf.dataset.tot = 'false'
      knopf.dataset.neuLaden = 'true'
      knopf.disabled = false
      knopf.dataset.deutsch = 'false'
      knopf.textContent = '↻ Seite neu laden — die Folgen gehören zu einer anderen Staffel'
      knopf.title = 'Diese Seite führt keine Folgenliste. Was hier an Zahlen steht, stammt aus einer anderen Staffel.'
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
  /** Wahr, wenn eine Seite außerhalb der Prüfliste nichts Neues bringt (`prime-bekannt.js`): Knopf weg, die Marke sagt warum. */
  const seiteErledigtZeigen = (lesung) => {
    const urteil = globalThis.akPrimeSeiteEinordnen({
      eintrag,
      kennungen: [asinAusAdresse(), asinAusSeite(), gesehen.seite?.gti],
      seiteGelesen: Boolean(gesehen.seite),
      gemeldet: !seiteOffen(),
      lesung,
    })
    if (urteil.melden) return false
    globalThis.akPrimeKnopfAus(knopf, urteil.art === 'gemeldet' ? 'seite-gemeldet' : 'seite-bekannt')
    knopf.disabled = true
    durchFuerPfad = weiterTextPfad = location.pathname
    weiterText = globalThis.akPrimeSeitenMarke(urteil)
    return true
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
    const stand = globalThis.akPrimeZeichenStand(deutsch, geladen, gesehen.gesamt, wartet, zahlenStehen, freigabeReif, ladeFristReif, standGeladen, Boolean(gesehen.seite))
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
      globalThis.akPrimeKnopfAus(knopf, 'unbekannt')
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
      globalThis.akPrimeKnopfAus(knopf, 'suchseite')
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
}
