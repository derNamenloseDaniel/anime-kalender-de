/**
 * Die Kasten-Helfer der Amazon-Seite (Gerüst, Titelzeile, Verweise, Auswahl- und Knopf-Bauer, Marke „gemeldet“,
 * Trefferkarte), aus `amazon.js` herausgelöst (reiner Umbau).
 *
 * Gleiche Bauart wie `amazon-dialog.js`: Der Zustand von `amazon.js` liegt als `AK_KASTEN_WELT` bereit
 * (Getter, von `amazon.js` gefüllt, nie mit Setter, weil die Funktionen nichts zuweisen); `with` löst jeden bloßen
 * Namen dort auf, die Rümpfe blieben Zeile für Zeile unverändert. Lädt im Manifest vor `amazon.js`; `amazon.js`
 * nimmt `AK_KASTEN` entgegen. Ein `let` von `amazon.js`, das beim Zeichnen noch nicht angelegt ist (`listenId`, `id`),
 * wirft über den Getter dieselbe „before initialization“-Meldung wie vorher.
 */
globalThis.AK_KASTEN_WELT = { __proto__: null }
// @ts-expect-error TS2410: `with` ist hier Absicht (siehe Kopf); die Namen darin gelten als any
with (globalThis.AK_KASTEN_WELT) {
  /**
   * **Der Kasten hat fünf feste Zeilen — sie entstehen zusammen und bleiben.**
   *
   * Bis 4.10.33 löschte `hinweisKasten()` den Kasten und baute ihn neu, und der
   * Takt tat das zweimal je Sekunde. Was im Takt einzieht — Melde-Knopf,
   * Prüflisten-Knopf, Debugleiste — flog dabei jedes Mal heraus und musste
   * zurück. Im Video vom 02.09.2026 ist das an vier Stellen zu sehen: erst
   * 2,3 Sekunden nichts, dann drei Stufen über 1,4 Sekunden, dazwischen ein
   * Bild, in dem Elemente wieder verschwinden (Frames 239/240) und eins, in dem
   * sie zurückkommen (277/278).
   *
   * Daniels Vorgabe dazu ist eine Bauanweisung, keine Bitte um weniger
   * Flackern: „es soll ruhig sein, möglichst wenig ui changes, kein flackern …
   * Es gibt elemente die je nach zustand sichtbar/nicht sichtbar sind, und
   * elemente die immer sichtbar sind, und elemente die je nach zustand
   * unterschiedliche label haben."
   *
   * Also von oben nach unten, und jede Zeile entsteht **einmal**:
   *
   * | Zeile | Inhalt | wechselt |
   * |---|---|---|
   * | `ak-z-titel` | Titel · erwartete Folgen | Text |
   * | `ak-z-inhalt` | Checkliste, Hinweise, Warnungen | Inhalt |
   * | `ak-z-melden` | der Melde-Knopf | Label |
   * | `ak-such-fuss` | Prüflisten-Knopf, aniSearch | Label |
   * | `ak-z-debug` | Diagnose-Schalter, standardmäßig aus | — |
   *
   * Gefüllt werden nur die ersten beiden; die unteren drei nehmen auf, was der
   * Takt hineinschiebt, und behalten es. Die Höhe steht damit ab der ersten
   * Zeichnung.
   */
  /**
   * **Die Adresse des Kastens — ohne das, was Prime laufend umschreibt.**
   *
   * `location.search` ist als Schlüssel unbrauchbar: Prime Video schreibt
   * `ref_`, `qid`, `sr` und `pageTypeId` während des Betrachtens immer
   * wieder um. Der Vergleich schlug damit bei **jedem** Takt fehl, der Kasten
   * wurde zweimal je Sekunde verworfen und neu gebaut — und die Knöpfe, die
   * darin sitzen, mit ihm. Daniel am 02.09.2026, mit Bild: „wieso seh ich das
   * (prime alles geprüft button in box, alle anderen elemente unsichtbar)".
   *
   * **Derselbe Fehlgriff steht seit dem 28.08.2026 in `CLAUDE.md`**, für
   * `filmAusSeite()`: „Ein Zwischenspeicher, dessen Schlüssel sich ständig
   * ändert, ist keiner." Dort fiel er als Rechenlast auf, hier als
   * verschwundene Oberfläche. Die alte Fassung baute den Kasten ohnehin bei
   * jedem Takt neu — sie konnte an dem Schlüssel nicht scheitern, weil sie ihn
   * nicht brauchte.
   *
   * Gebraucht wird von der Query genau ein Wert: der **Suchbegriff**. Jede
   * Prime-Suche liegt unter `/s`, und zwei Suchen unterscheiden sich nur
   * darin (31.08.2026 — ohne ihn zeigte der Kasten den Auftrag von vorhin).
   * Auf Titelseiten trägt der Pfad die Kennung und die Query nichts, was den
   * Kasten anginge.
   */
  function kastenAdresse() {
    try {
      const begriff = new URLSearchParams(location.search).get('k')
      return location.pathname + (begriff ? '?k=' + begriff : '')
    } catch {
      return location.pathname
    }
  }

  /**
   * **Das Gerüst kommt aus `box.js`, der Inhalt von hier.**
   *
   * Bis zum 10.09.2026 baute diese Funktion den Kasten selbst — fünf Zeilen,
   * ein Fuß mit drei Plätzen, eine Debug-Zeile. Netflix und Disney+ hatten
   * nichts dergleichen, und Daniel wollte es dort auch: „am besten selbe
   * extension design auf allen seiten fürs reporten, aber jede seite hat
   * eigenheiten."
   *
   * Zwei Kopien desselben Gerüsts laufen auseinander — deshalb steht es einmal
   * in `box.js` und wird von allen drei Meldern gerufen. Was Prime auszeichnet,
   * bleibt hier: die bereinigte Adresse als Schlüssel und die Klasse, an der
   * das Stylesheet die Lage festmacht.
   */
  function kastenSkelett() {
    const kasten = akBox('ak-amazon-suchhinweis', kastenAdresse())
    /*
      **Die letzte Zeile entsteht mit dem Kasten, nicht einen Takt später.**

      `debugLeisteZeichnen()` lief bisher nur am Anfang von `taktSchritt()` und
      suchte dort `.ak-z-debug` — ein Element, das es zu diesem Zeitpunkt noch
      gar nicht gab: Der Kasten entsteht erst weiter unten im selben Takt. Die
      Zeile kam deshalb frühestens im **nächsten** Durchlauf, und weil der Kasten
      seinerseits erst entsteht, sobald ein Knopf sichtbar ist, lagen dazwischen
      mehrere halbe Sekunden.

      Hier ist der Platz schon da. Der Aufruf im Takt bleibt als Rückfall — er
      steigt aus, sobald die Leiste steht.
    */
    debugLeisteZeichnen()
    return kasten
  }

  /**
   * **Der Ladepunkt für eine Zeile, deren Inhalt noch berechnet wird.**
   *
   * Er stand bis 4.10.33 als „···" da, halbdurchsichtig und pulsierend —
   * Daniels Urteil im Video: „das ist ein furchtbares load icon, auch weil du
   * es mit opacity kaum sichtbar gemacht hast". Ein drehender Ring sagt
   * dasselbe und ist zu sehen.
   */
  function ladeRing(text) {
    const huelle = document.createElement('span')
    huelle.className = 'ak-laedt'
    const ring = document.createElement('span')
    ring.className = 'ak-laedt-ring'
    huelle.appendChild(ring)
    if (text) {
      const wort = document.createElement('span')
      wort.textContent = text
      huelle.appendChild(wort)
    }
    return huelle
  }

  function kastenStandMarken(kasten) {
    /*
      **Der Kasten gehört zu einem Folgenstand, nicht nur zu einer Adresse.**

      Der Auftragshinweis entscheidet über die Folgenzahl, ob die Seite ein
      Werk bündelt, es teilt oder ein anderes ist. Gebaut wird er beim
      Seitenaufbau — da steht die Zahl oft noch auf null, und der Kasten wählte
      den Zweig „zeigt deutlich weniger, ist ein anderes Werk" (Danganronpa 3,
      Daniel, 30.08.2026).
    */
    try {
      kasten.dataset.beiFolgen = globalThis.akPrimeFolgenStand(gesehen, location)
    } catch {
      kasten.dataset.beiFolgen = '0'
    }
    /*
      **Und zu einem Stand der bestätigten Auswahl (15.09.2026).** Touken Ranbu:
      Im neuen Tab entstand der Kasten, bevor der Worker die Auswahl geliefert
      hatte — beide Ausgaben vorgekreuzt, „Auswahl bestätigen". Neu gezeichnet
      wurde nur bei neuer Adresse oder Folgenzahl, also nie. Beim Neuladen kam
      die Antwort zufällig früher. Das Eintreffen der Auswahl ist jetzt selbst
      ein Anlass.
    */
    kasten.dataset.beiErwartungen = erwartungsMarke()
    kasten.classList.remove('ak-nur-huelle')
  }

  function kastenTitelZeile(kasten, titel, unterzeile) {
    /*
      **Titel und Folgenzahl in einer Zeile.** Zwei Zeilen für zwei Wörter
      kosten Höhe, die der Kasten für die Auswahl braucht.
    */
    const kopf = kasten.querySelector('.ak-z-titel')
    const kopfText = unterzeile ? titel + ' · ' + unterzeile : titel
    if (kopf) {
      /*
        Der Titel steht in einem eigenen Feld neben dem X — sonst überschreibt
        `textContent` den Knopf gleich wieder mit.
      */
      let text = kopf.querySelector('.ak-z-titel-text')
      if (!text) {
        kopf.replaceChildren()
        text = document.createElement('span')
        text.className = 'ak-z-titel-text'
        kopf.appendChild(text)

        /*
          **Das X legt den Titel weg, es schließt nicht den Kasten.**

          Ein Kasten, der ganz verschwindet, nimmt den Prüflisten-Knopf mit —
          und damit den Weg zum nächsten Titel. Weggelegt wird deshalb nur, was
          diesen einen Auftrag betrifft; was den Stand der Arbeit zeigt, bleibt.
        */
        const x = document.createElement('button')
        x.type = 'button'
        x.className = 'ak-z-weg'
        x.textContent = '✕'
        x.title = 'Diesen Titel nicht mehr suchen — bis zum nächsten aus der Prüfliste'
        x.addEventListener('click', (e) => {
          e.preventDefault()
          e.stopPropagation()
          weglegen(suchauftrag())
          kasten.classList.add('ak-weggelegt')
        })
        kopf.appendChild(x)
      }
      if (text.textContent !== kopfText) text.textContent = kopfText
    }

    /*
      Der Zustand wird bei jedem Zeichnen neu gesetzt, nicht nur beim Klick: Ein
      Auftragswechsel hebt ihn damit von selbst auf, ohne dass eine zweite
      Stelle daran denken muss.
    */
    kasten.classList.toggle('ak-weggelegt', istWeggelegt(suchauftrag()))
  }

  function verweisAuftrag() {
    /*
      **Der Verweis gilt dem Auftrag — egal, aus welcher der beiden Listen er
      stammt.**

      Bis 4.12.7 kam er nur aus `suchauftrag()`, also aus einem Klick auf eine
      **Such**adresse. Wer einen Auftrag mit eigener Titelseite oeffnete —
      seit heute wieder vier davon —, stand ohne Gegenprobe da (Daniel,
      05.09.2026: „wo ist der anisearch link zum gegenpruefen?").

      Die Kennung liegt seit derselben Fassung in der Liste: `eintraege[].asId`.
      Wo sie fehlt, bleibt es beim Suchverweis ueber den Namen — besser als
      nichts, und derselbe Weg wie bisher.
    */
    /*
      Der Auftrag kann unter einer anderen Kennung stehen als die Seite — seit
      4.20.35 unter JustWatchs gti (To Love-Ru, 19.09.2026: kein aniSearch-Knopf).
      `listenId` entsteht weiter unten; beim ersten Zeichnen gibt es ihn noch nicht.
    */
    const listenEintrag =
      (() => {
        try {
          return listenId ? liste[listenId] : undefined
        } catch {
          return undefined
        }
      })() ?? liste[id]
    return suchauftrag() ?? {
      asId: listenEintrag?.eintraege?.find((e) => e?.asId)?.asId,
      malId: listenEintrag?.eintraege?.find((e) => e?.malId)?.malId,
      imdb: listenEintrag?.eintraege?.find((e) => e?.imdb)?.imdb,
      titel: listenEintrag?.titel,
    }
  }

  function kastenNachschlagen(kasten, auftrag) {
    /*
      **„Nachschlagen: MAL IMDb“ — eine schmale Zeile über der Fußzeile** (Daniel,
      19.09.2026, Entwurf B). Für Staffel- und Teilfragen, die aniSearch allein nicht
      beantwortet (Grisaia Stargazer, Fushigi Yugi OVA). Die Kennungen kommen aus der
      Prüfliste; IMDb über Wikidata, abgerufen wird IMDb nie.
    */
    const ziele = [
      auftrag?.malId ? ['MAL', 'https://myanimelist.net/anime/' + auftrag.malId] : null,
      auftrag?.imdb ? ['IMDb', 'https://www.imdb.com/title/' + auftrag.imdb + '/'] : null,
    ].filter(Boolean)
    const signatur = ziele.map((z) => z[1]).join(' ')
    let zeile = kasten.querySelector('.ak-nachschlagen')
    if (!ziele.length) {
      zeile?.remove()
    } else if (!zeile || zeile.dataset.signatur !== signatur) {
      if (!zeile) {
        zeile = document.createElement('div')
        zeile.className = 'ak-nachschlagen'
        const fuss = kasten.querySelector('.ak-such-fuss')
        if (fuss) kasten.insertBefore(zeile, fuss)
        else kasten.appendChild(zeile)
      }
      zeile.dataset.signatur = signatur
      const vorn = document.createElement('span')
      vorn.textContent = 'Nachschlagen:'
      zeile.replaceChildren(
        vorn,
        ...ziele.map(([text, adresse]) => {
          const a = document.createElement('a')
          a.href = adresse
          a.target = '_blank'
          a.rel = 'noopener noreferrer'
          a.textContent = text
          return a
        }),
      )
    }
  }

  function aniSearchZiel(auftrag) {
    return auftrag?.asId
      ? 'https://www.anisearch.de/anime/' + auftrag.asId
      : auftrag?.titel
        ? /*
            Gesucht wird mit dem **Kern** des Titels: „Kizumonogatari III:
            Kaltes Blut — Teil 3" findet nichts, „Kizumonogatari" findet beide
            Filme. Und über `/search?q=` — `/anime/index?text=` ist der Filter
            des Index und antwortet von außen mit „Suchanfrage ist ungültig".
          */
          'https://www.anisearch.de/search?q=' +
          encodeURIComponent(auftrag.titel.split(/[:—–-]/)[0].trim() || auftrag.titel)
        : null
  }

  function kastenAniSearchVerweis(kasten) {
    /*
      **Der aniSearch-Verweis sitzt in der Fußzeile, nicht im Inhalt.**

      Er gehört zu den Dingen, die immer da sind (Daniel, 02.09.2026:
      „Prüfliste Button und anisearch button | immer sichtbar"). Als Zusatzzeile
      wäre er bei jedem Neuzeichnen mit verschwunden und wieder erschienen.

      aniSearch statt AniList, weil es deutsche Titel, deutsche Beschreibungen
      und eine Episodenliste mit deutschen Folgentiteln führt — genau das
      entscheidet bei Reihen, die Prime durchnummeriert.
    */
    try {
      const rechts = kasten.querySelector('.ak-such-fuss-rechts')
      const auftrag = verweisAuftrag()
      kastenNachschlagen(kasten, auftrag)
      /*
        Die Adresse wird bei jedem Zeichnen neu bestimmt und nur bei einer Änderung
        getauscht: Beim ersten Zeichnen ist der Auftrag oft noch unbekannt (Suchverweis),
        einen Takt später steht die aniSearch-Kennung fest.
      */
      const ziel = aniSearchZiel(auftrag)
      if (rechts && ziel && rechts.firstChild?.href !== ziel) {
        rechts.replaceChildren(kastenVerweis('aniSearch', ziel))
      }
    } catch {
      /* Ohne Auftrag kein Verweis — die Fußzeile behält ihre beiden anderen Plätze. */
    }
  }

  function kastenInhalt(kasten, zusatz) {
    /*
      **Derselbe Inhalt wird nicht noch einmal gebaut.**

      `zeigeAuftragshinweis()` läuft bei jedem Takt, also zweimal je Sekunde.
      Würde die Zeile jedes Mal geleert und neu gefüllt, verlöre ein Haken, den
      Daniel gerade gesetzt hat, im nächsten halben Takt seinen Zustand — und
      der Kasten wäre wieder das, was er nicht mehr sein soll: eine Fläche, auf
      der sich ohne Anlass etwas bewegt.

      Verglichen wird der **Text** der Zeilen. Er ändert sich, wenn sich der
      Befund ändert; ein Haken ändert ihn nicht, und genau das ist gewollt.
    */
    const inhalt = kasten.querySelector('.ak-z-inhalt')
    if (inhalt) {
      const teile = []
      for (const z of zusatz) if (z) teile.push(String(z.textContent ?? ''))
      const signatur = teile.join('\u0000')
      if (inhalt.dataset.signatur === signatur && inhalt.firstChild) return
      inhalt.dataset.signatur = signatur
      inhalt.replaceChildren()
      /*
        **Ein wackeliger Auftrag sagt es selbst, bevor jemand sucht.**

        Der Vermerk kommt aus `vorschlaege-anbieter.ts`: Dort passte das Format
        oder das Jahr des TMDB-Treffers nicht zu unserem Eintrag. Wer das vorher
        weiß, hört nach zwei Blicken auf zu suchen statt nach zwei Minuten.

        Er steht hier und nicht an einer Aufrufstelle, aus demselben Grund wie
        der aniSearch-Verweis: Jeder Kasten gehört zu einem Auftrag.
      */
      try {
        const auftrag = suchauftrag()
        if (auftrag?.unsicher) {
          inhalt.appendChild(kastenZeile('ak-such-warn', 'Wackeliger Vorschlag: ' + auftrag.unsicher))
        }
      } catch {
        /* Ohne Auftrag bleibt die Zeile leer — der Kasten steht trotzdem. */
      }
      for (const z of zusatz) if (z) inhalt.appendChild(z)
    }
  }

  function hinweisKasten(titel, unterzeile, ...zusatz) {
    const kasten = kastenSkelett()
    kastenStandMarken(kasten)
    kastenTitelZeile(kasten, titel, unterzeile)
    kastenAniSearchVerweis(kasten)
    kastenInhalt(kasten, zusatz)
    return kasten
  }

  /**
   * **Die Adresse eines Suchtreffers ohne ihre Parameter.**
   *
   * Der Link in einer Trefferkarte trägt Amazons Verfolgungsmarken mit:
   * `?qid=…&pageTypeIdSource=ASIN&pageTypeId=…&ref_=atv_sr_fle_c_…&sr=1-1`.
   * Ein Klick darauf landet bei „Da ist etwas schief gelaufen." — dieselbe
   * Adresse ohne alles hinter dem Fragezeichen öffnet die Titelseite normal
   * (Daniel, 27.08.2026, mit Bild und Gegenprobe an „Angels of Death").
   *
   * Was genau Amazon daran stört, ist von hier nicht zu klären. Es genügt zu
   * wissen, dass die Parameter nichts tragen, was wir brauchen: Die Kennung
   * steht im Pfad.
   */
  const ohneParameter = (url) => (url ?? '').split('?')[0]

  /** Ein Knopf im Kasten — gleiche Form für alle Fälle. */
  /**
   * **Woher der Auftrag stammt, gehört in den Kasten.**
   *
   * Daniel am 28.08.2026: „pack in dieses prüf-div fenster auch den link zu
   * anilist, wo du das herhast, damit ich nachschauen kann und nicht jedes mal
   * manuell googlen muss."
   *
   * Der Kasten nennt Titel und erwartete Folgenzahl — beides stammt aus unserem
   * Bestand, und der stammt aus AniList. Wenn die Zahl nicht zur Seite passt (was
   * bei Prime der Regelfall ist, siehe „Prime schneidet Reihen anders zu"), ist
   * die erste Frage: Was steht dort eigentlich? Ein Klick beantwortet sie.
   *
   * `target="_blank"` mit `rel="noopener"`, damit die Prime-Seite stehen bleibt —
   * ein Wechsel würde den halb geladenen Zählstand wegwerfen.
   */
/**
   * **Die Marke „gemeldet ✓" — gesetzt und zurückgenommen an einer Stelle.**
   *
   * In 4.13.2 wurde sie nur gesetzt. Der Kasten überlebt aber den Wechsel zum
   * nächsten Titel, und damit stand sie dort weiter: „Detektiv Conan …" zeigte
   * gleichzeitig einen grünen „melden"-Knopf und daneben „gemeldet ✓" (Daniel,
   * 06.09.2026, mit Bild). Zwei Aussagen, die sich widersprechen, und die
   * falsche sah aus wie ein Ergebnis.
   *
   * Wer setzt, nimmt auch zurück — und beides im selben Takt, damit kein
   * Zwischenzustand übrig bleibt. Angefasst wird nur bei echter Änderung: Ein
   * Entfernen und Neubauen je halbe Sekunde wäre genau das Flackern, das am
   * 30.08.2026 abgestellt wurde.
   */
  function gemeldetMarke(an, text = 'gemeldet ✓') {
    try {
      /*
        **Sie steht, wo der Knopf stand** — in der Meldezeile, über der Fußzeile
        und so breit wie sie.

        Das ist zugleich der Platz, den sie seit 4.11.0 hatte; in 4.13.2 war sie
        versehentlich in die Fußzeile gewandert und drängte dort die beiden
        Knöpfe zusammen.
      */
      const zeile = document.querySelector('.ak-amazon-suchhinweis .ak-z-melden')
      if (!zeile) return
      const da = zeile.querySelector('.ak-such-fertig')
      if (an && !da) zeile.appendChild(kastenZeile('ak-such-fertig', text))
      else if (an && da.textContent !== text) da.textContent = text
      else if (!an && da) da.remove()
    } catch {
      /* Ohne Kasten gibt es nichts zu markieren. */
    }
  }

  function kastenVerweis(text, adresse) {
    const a = document.createElement('a')
    a.className = 'ak-such-quelle'
    a.href = adresse
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = text
    /*
      **Kein Stil am Element — sonst gewinnt er gegen jedes Stylesheet.**

      Hier stand `style.cssText = 'display:block;margin-top:4px;…'`. In der
      Fußzeile ist der Verweis aber eine Pille neben dem Prüflisten-Knopf, und
      gegen `display:block` plus 4 px Abstand von oben kommt keine Klassenregel
      an: Beide Knöpfe standen auf verschiedenen Höhen (Daniel, 06.09.2026:
      „mach die buttons für anisearch und prüfliste auf selber höhe").

      Das Aussehen ist dasselbe geblieben, es steht nur in `melder.css` unter
      `.ak-such-quelle` — dort, wo die Fußzeile es überschreiben darf.
    */
    return a
  }

  /**
   * Die Karte zu einer Prime-Kennung auf der Trefferseite.
   *
   * Gesucht wird über den Verweis, nicht über einen gespeicherten Knoten: Amazon
   * baut die Trefferliste beim Filtern neu auf, und eine gemerkte Referenz zeigt
   * danach auf ein Element, das nicht mehr im Baum steht.
   */
  /**
   * Die Prime-Kennung aus einer Trefferadresse — oder `null`.
   *
   * Steht dreimal im Kasten und wird jedes Mal für dasselbe gebraucht: Ein
   * Knopf, der zu einer Karte springt, gibt sie an `kastenKnopf` weiter, und
   * die markiert damit beim Überfahren die gemeinte Kachel.
   *
   * **26 Zeichen, nicht 10** — Prime Video führt neben ASINs auch GTIs, und
   * ein Muster mit `{10}` schnitt sie ab (25.08.2026).
   */
  function kennungAus(url) {
    return /\/(?:dp|detail)\/([A-Z0-9]{10,26})/.exec(ohneParameter(url) ?? '')?.[1] ?? null
  }

  function karteZu(kennung) {
    if (!kennung) return null
    try {
      return (
        document.querySelector(`article[data-testid="card"] a[href*="${kennung}"]`)?.closest('article') ?? null
      )
    } catch {
      return null
    }
  }

  /**
   * Ein Knopf im Auftragskasten — mit der Karte, die er meint.
   *
   * Daniel am 30.08.2026 vor „One Punch Man", das die Suche achtmal ausgibt:
   * „ich hab überhaupt keine ahnung was der eine oder der andere button meint,
   * welcher der button springt zu welchem der suchtreffer? markier beim hover
   * auf die button die suchtreffer irgendwie und setz in klammern hinter die
   * label evtl die asin."
   *
   * Beides ist hier drin: Die Kennung steht im Label, und beim Überfahren
   * bekommt die Karte einen Rahmen und wird ins Bild geholt. Ohne das ist ein
   * Klick ein Sprung ins Ungewisse — zwischen einem Kauftitel und einem
   * Kanal-Abo entscheidet er, was überhaupt belegbar ist.
   */
  /**
   * **Eine Auswahlzeile: welche Seiten gehören zu diesem Titel?**
   *
   * Prime führt denselben Anime regelmäßig zweimal — über einen Kanal (aniverse,
   * Crunchyroll) und als Kauftitel. Beide sind Wege, und **nur ein Mensch sieht
   * vorher, welche Karten zusammengehören**: Der Bau kennt höchstens eine
   * Adresse, und aus einem Namensvergleich folgt es nicht.
   *
   * Daniels Vorschlag am 02.09.2026, nachdem eine abgeleitete Lösung dreimal
   * danebenging: „auf search seite checkboxen anbieten, welche titel erwartet
   * werden sollen. ich wähle alles aus, klicke auf bestätigen, dann melde ich
   * die beiden, so kann es vorher getracked werden … und du musst keine
   * fehleranfällige implementierung bauen."
   *
   * Genau das: Was er ankreuzt, ist die Erwartung. Der Auftrag gilt erst als
   * erledigt, wenn jede angekreuzte Seite gemeldet ist — und **gemeldet** sagt
   * der Briefkasten, nicht ein lokaler Zähler.
   */
  /**
   * **Die Fußzeile: Ergebnis links, Nachschlagen rechts.**
   *
   * „gemeldet ✓" und der aniSearch-Verweis standen als zwei Zeilen untereinander
   * und sahen beide wie Fließtext aus. Sie beantworten verschiedene Fragen — was ist passiert,
   * und wo sehe ich nach — und teilen sich deshalb eine Zeile mit klaren Enden.
   *
   * Die Marke wird eingesammelt, nicht neu gebaut: Wo sie im Kasten schon steht,
   * wandert sie hierher; sonst bleibt die linke Seite leer.
   */
  function kastenAuswahl(beschriftung, kennung, angehakt) {
    const zeile = document.createElement('label')
    zeile.className = 'ak-such-auswahl'
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = angehakt !== false
    box.dataset.kennung = kennung ?? ''
    zeile.append(box, document.createTextNode(' ' + (kennung ? `${beschriftung} (${kennung})` : beschriftung)))
    if (kennung) {
      zeile.addEventListener('mouseenter', () => {
        const karte = karteZu(kennung)
        if (!karte) return
        karte.classList.add('ak-treffer-zeigen')
        karte.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
      })
      zeile.addEventListener('mouseleave', () => {
        for (const el of document.querySelectorAll('.ak-treffer-zeigen')) {
          el.classList.remove('ak-treffer-zeigen')
        }
      })
    }
    return zeile
  }

  function kastenKnopf(beschriftung, tun, kennung = null) {
    const k = document.createElement('button')
    k.type = 'button'
    k.className = 'ak-suchknopf'
    k.textContent = kennung ? `${beschriftung} (${kennung})` : beschriftung
    k.addEventListener('click', () => tun(k))
    if (kennung) {
      k.title = `Zeigt auf ${kennung} — beim Überfahren wird die Karte markiert`
      k.addEventListener('mouseenter', () => {
        const karte = karteZu(kennung)
        if (!karte) return
        karte.classList.add('ak-treffer-zeigen')
        /* `nearest` statt `center`: Steht die Karte schon im Bild, soll nichts springen. */
        karte.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
      })
      k.addEventListener('mouseleave', () => {
        for (const el of document.querySelectorAll('.ak-treffer-zeigen')) {
          el.classList.remove('ak-treffer-zeigen')
        }
      })
    }
    return k
  }

  globalThis.AK_KASTEN = {
    adresse: kastenAdresse,
    skelett: kastenSkelett,
    ladeRing,
    hinweisKasten,
    ohneParameter,
    gemeldetMarke,
    verweis: kastenVerweis,
    kennungAus,
    auswahl: kastenAuswahl,
    knopf: kastenKnopf,
  }
}
