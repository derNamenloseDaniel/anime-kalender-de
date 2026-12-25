/**
 * Die Leiste und der Knopf des Durchlaufs auf der Netflix-Seite: was sie zeigen und wie sie umziehen, aus `melder.js`
 * herausgelöst (reiner Umbau, `durchlaufKnopfZeigen` bleibt dort und ruft die neun Einstiege unten).
 *
 * Gleiche Bauart wie `amazon-dialog.js`: Der Zustand von `melder.js` liegt als `AK_LEISTE_WELT` bereit (nur Getter,
 * von `melder.js` gefüllt); `with` löst jeden bloßen Namen dort auf, der Rumpf blieb Zeile für Zeile unverändert.
 * Lädt im Manifest vor `melder.js`; `melder.js` nimmt `AK_LEISTE` entgegen. Ein `const` von `melder.js`, das beim Zeigen
 * noch nicht angelegt ist, wirft über den Getter dieselbe „before initialization“-Meldung wie vorher.
 *
 * Die Pfeilfunktion drumherum hält die Funktionsnamen aus dem Global heraus: `melder.js` legt dieselben Namen als `const` an,
 * und ein Skript-`var` gleichen Namens (Annex B, Funktion im `with`-Block) ließe das mit „already been declared“ scheitern.
 * Die Datei beginnt mit einer Anweisung, nicht mit der Hülle (`huellen-semikolon.test.cjs`); das `;` am Ende der ersten Zeile
 * trennt sie von der Hülle darunter (ein `;(` am Zeilenanfang zählte als Kette in `check:umfang`).
 */
globalThis.AK_LEISTE_WELT = { __proto__: null };
(() => {
// @ts-expect-error TS2410: `with` ist hier Absicht (siehe Kopf); die Namen darin gelten als any
with (globalThis.AK_LEISTE_WELT) {
  /*
    **Die Leiste gehört in den Kasten dieser Seite** (22.09.2026). Der Kasten entsteht je Adresse
    neu (`akBox(…, location.pathname)`); nach dem selbsttätigen Sprung zu Haikyu!! hing die Leiste
    noch am Kasten der vorigen Seite. Weil `DURCHLAUF.knopf` gesetzt blieb, wurde sie nicht neu
    gebaut — der Lauf meldete, ohne dass ein Knopf zu sehen war (Daniel mit Bericht).
  */
  function durchlaufLeisteUmhaengen() {
    if (DURCHLAUF.leiste) {
      const ziel = netflixKasten().querySelector('.ak-z-melden')
      if (ziel && DURCHLAUF.leiste.parentElement !== ziel) {
        ziel.appendChild(DURCHLAUF.leiste)
        /* Die Debug-Zeile (Bericht, Ruhemodus) entsteht sonst nur beim ersten Bau — sie zieht mit (22.09.2026). */
        netflixDebugZeile(netflixKasten())
      }
    }
  }

  /** Räumt die Leiste des Durchlaufs ab (aus `durchlaufKnopfZeigen` herausgelöst). */
  function durchlaufLeisteAbraeumen() {
    if (DURCHLAUF.leiste) {
      DURCHLAUF.leiste.remove()
      DURCHLAUF.leiste = null
      DURCHLAUF.knopf = null
      DURCHLAUF.grenzKnopf = null
      DURCHLAUF.nochmalKnopf = null
      DURCHLAUF.grenzeMeldenKnopf = null
      /*
        **Auch das Grenzfeld — sonst überlebt die Referenz ihr Element.**

        Daniel am 31.08.2026 an „Black Clover": Der Durchlauf endete
        uneinheitlich, das Feld „dt. bis Flg. ?" erschien, er öffnete einzelne
        Folgen zum Nachprüfen — und im Player räumt diese Stelle die Leiste ab.
        Zurück auf der Titelseite baute sie sich neu auf, das Feld aber nicht:
        `DURCHLAUF.grenzFeld` war noch gesetzt, also hielt der Aufbau es für
        vorhanden. Es hing nur längst in keinem Dokument mehr.

        Sein Befund: „ich hab einzeln episoden geprüft, herausgefunden es geht
        bis 155 deutsch, wollte melden, aber das input ist weg."
      */
      DURCHLAUF.grenzFeld = null
    }
      schutzflaecheZeigen(false)
  }

  /** Beschriftet den Knopf nach einer Störung des Durchlaufs (aus `durchlaufKnopfZeigen` herausgelöst). */
  function durchlaufStoerungZeigen() {
    /*
      **Nicht jede Störung heißt „zu viele Tabs".**

      Der Rat stand unter jedem Code. Bei „Pokémon: Blauer Himmel in der Ferne!"
      führte der Durchlauf auf eine Seite mit **E103** — „Dieser Titel steht
      nicht zum Streaming zur Verfügung" —, und der Knopf riet, andere Tabs zu
      schließen. Das schickt in die
      falsche Richtung: Kein geschlossener Tab macht einen Titel verfügbar.

      Netflix' Codes trennen die Fälle sauber: `M7…` meint die Wiedergabe selbst
      (zu viele Streams, Netzwerk), `E1…`, `UI…` und `NSES-…` meinen den Titel.
    */
    const wiedergabe = /^M7/.test(DURCHLAUF.stoerung)
    DURCHLAUF.knopf.textContent = wiedergabe
      ? `⚠ ${DURCHLAUF.stoerung} — andere Tabs schließen`
      : `⚠ ${DURCHLAUF.stoerung} — hier nicht abrufbar`
    DURCHLAUF.knopf.title = wiedergabe
      ? 'Netflix erlaubt nur eine laufende Wiedergabe. Andere Netflix-Tabs schließen, dann hier klicken.'
      : 'Netflix gibt den Titel nicht wieder — nicht im Angebot, nicht in dieser Region oder ' +
        'noch nicht erschienen. In der Prüfliste über „nichts da?" abhaken, wenn die Suche ihn auch nicht findet.'
    DURCHLAUF.knopf.disabled = false
    DURCHLAUF.knopf.classList.remove('ak-fertig')
  }

  /** Beschriftet den Knopf, solange der Durchlauf läuft (aus `durchlaufKnopfZeigen` herausgelöst). */
  function durchlaufLaeuftZeigen() {
    /*
      **Abbrechen lohnt erst ab drei Folgen.**

      Daniel am 26.08.2026: „nach den 2 getesteten folgen bleibt der button
      klickbar, bis nach mehreren sekunden der button zu „61 folgen geprüft"
      wird. mach ihn direkt unklickbar (nicht abbrechbar), macht eh nur sinn
      bei mehr als 2 folgen prüfung."

      Bei zwei Folgen ist der Lauf vorbei, bevor jemand den Knopf trifft — ein
      klickbarer Abbruch verspricht dann etwas, das er nicht mehr einlösen kann.
    */
    const lohntAbbruch = DURCHLAUF.gesamt > 2 || Boolean(DURCHLAUF.mehrfach)
    /* Über alle Staffeln gezählt, wenn „Alle Staffeln" läuft (24.09.2026). */
    const m = DURCHLAUF.mehrfach
    /* Zwischen zwei Staffeln steckt der letzte Lauf schon in `m` — nicht doppelt zählen. */
    const imLauf = DURCHLAUF.laeuft
    const fertig = (m?.fertig ?? 0) + (imLauf || !m ? DURCHLAUF.fertig : 0)
    const gesamt = m ? m.gesamt + (imLauf ? Math.max(0, DURCHLAUF.gesamt - 2) : 0) : DURCHLAUF.gesamt
    const zahl = (selbstAn && akNetflixKnopfZahl(taktTun.fortschritt())) || `${fertig}/${gesamt}`
    DURCHLAUF.knopf.textContent = lohntAbbruch ? `⏹ ${zahl} — abbrechen` : `${zahl} — läuft`
    DURCHLAUF.knopf.title = lohntAbbruch
      ? 'Läuft — jede Folge wird kurz geöffnet und wieder verlassen. Escape bricht ab.'
      : 'Läuft — gleich fertig.'
    DURCHLAUF.knopf.disabled = !lohntAbbruch
    DURCHLAUF.knopf.classList.remove('ak-fertig')
  }

  /** Solange die Staffel bestimmt wird oder nicht bestimmbar war, sagt der Knopf es statt seiner Beschriftung. */
  function staffelHinweisZeigen() {
    const unklar = akNetflixStaffelUnklar(DURCHLAUF, gemeinteReihe())
    if (!DURCHLAUF.lernt && !unklar) return
    DURCHLAUF.knopf.textContent = DURCHLAUF.lernt ? 'Staffel wird bestimmt …' : `⚠ ${unklar}`
    if (unklar) DURCHLAUF.knopf.title = 'Netflix nennt hier keine Staffel, die sicher zu diesen Folgen gehört.\nErst die Staffel im Menü wählen, dann noch einmal klicken.'
  }

  /*
    **In „Alle Folgen anzeigen" spricht der Knopf für alle Staffeln** (Daniel, 24.09.2026, mit
    Bild: „befindet man sich auf alle folgen anzeigen muss das button label was anderes zeigen … das
    0/2 passt nicht, eigentlich müsste er die 2 durch 2*(anzahl staffeln - (bereits gemeldete
    staffeln)) ersetzen. und entsprechend alle durchgehen und melden"). Er zeigte die Staffel,
    deren Titel am häufigsten sichtbar war — in dieser Ansicht sind es alle.
  */
  function alleStaffelnKnopfZeigen() {
    const offen = offeneGruppen().length
    const fertig = globalThis.akAlleStaffelnFertig(folgenJeStaffel(DURCHLAUF.alleFolgen ?? []), MELDUNGEN.get(String(gemeinteReihe()))?.jeFolge, DURCHLAUF.gemeldet)
    DURCHLAUF.knopf.textContent = offen
      ? `Alle Staffeln · ▶ ${offen * 2} Folgen prüfen (${offen} von ${fertig.gruppen} Staffeln offen)`
      : fertig.text
    DURCHLAUF.knopf.title = offen
      ? 'Prüft je offene Staffel die erste und die letzte Folge und meldet den Rest mit demselben Befund.'
      : `${fertig.title}\n↻ alle gibt ihn frei.`
    DURCHLAUF.knopf.disabled = !offen
    DURCHLAUF.knopf.classList.toggle('ak-fertig', !offen)
    staffelHinweisZeigen()
  }

  /** Der Knopf nach vollständiger Meldung (aus `durchlaufKnopfZeigen` herausgelöst). */
  function durchlaufFertigZeigen(staffelVorn) {
    const ang =
      DURCHLAUF.angenommen?.reihe === String(gemeinteReihe()) &&
      (DURCHLAUF.angenommen.seasonId ?? '') === String(DURCHLAUF.folgen?.[0]?.seasonId ?? '')
        ? DURCHLAUF.angenommen
        : null
    /*
      **„angenommen" sagte nicht, was mit den Folgen passiert ist.**

      Daniel am 15.09.2026 an FGO Babylonia, mit Bild: „✓ E1 + E22 deutsch ·
      E2-21 angenommen — warum angenommen? ist damit gemeint, e1 + 22 wurden
      erfolgreich gemeldet und e2-21 sind davon abgeleitet und alle als de
      markiert?" Genau das: zwei geprüft, der Rest mit demselben Befund
      gemeldet. Der Knopf sagt es jetzt so.
    */
    DURCHLAUF.knopf.textContent = staffelVorn + (ang?.grenze
      ? `✓ Grenze gemessen: ${ang.grenze} · ${ang.gemessen.length} geprüft, ${ang.rest.length} angenommen`
      : ang?.rest.length
      ? `✓ E${ang.gemessen.join(' + E')} geprüft: ${ang.deutsch ? 'deutsch' : 'ohne Deutsch'} · ` +
        `E${alsBereiche(ang.rest).join(', ')} ebenfalls ${ang.deutsch ? 'als deutsch' : 'ohne Deutsch'} gemeldet`
      : `✓ ${DURCHLAUF.folgen.length} Folgen geprüft`)
    DURCHLAUF.knopf.title =
      (ang?.rest.length
        ? 'Die Folgen dazwischen wurden nicht einzeln geöffnet, sondern mit dem Befund der beiden geprüften gemeldet. Die Notiz der Meldung vermerkt das.\n'
        : '') +
      'Alles gemeldet. Neue Folgen tauchen hier wieder auf.\nRechtsklick: Stand verwerfen und erneut prüfen.'
    /* Abgeschaltet wäre auch der Rechtsklick tot — also nur still, nicht taub. */
    DURCHLAUF.knopf.disabled = false
    DURCHLAUF.knopf.classList.add('ak-fertig')
  }

  /** Blendet Grenz- und Nochmal-Schalter während eines Laufs aus (aus `durchlaufKnopfZeigen` herausgelöst). */
  function durchlaufSchalterVerbergen() {
    /*
      **Während eines Laufs verschwindet der Schalter.**

      Daniel am 26.08.2026: „während das skript läuft sollte limit icon nicht
      sichtbar und nicht klickbar sein." Eine Einstellung, die den laufenden
      Durchlauf nicht mehr ändern kann, gehört nicht angeboten — ein Klick darauf
      sähe aus wie eine Wirkung und hätte keine.
    */
    if (DURCHLAUF.grenzKnopf) DURCHLAUF.grenzKnopf.hidden = DURCHLAUF.laeuft
    if (DURCHLAUF.nochmalKnopf) DURCHLAUF.nochmalKnopf.hidden = DURCHLAUF.laeuft
  }

  /*
    **Uneinheitliche Randprobe: hier entscheidet ein Mensch.**

    Ist die erste Folge deutsch und die letzte nicht, liegt die Grenze
    irgendwo dazwischen. Eine Annahme wäre hier eine Behauptung über bis zu
    sechzig Folgen, gestützt auf zwei — genau das, was dieses Projekt sonst
    an fremden Quellen bemängelt.

    Also wird gefragt: Bis zu welcher Folge ist es deutsch? Daniel prüft das
    schneller von Hand, als jeder Durchlauf es könnte. Wer lieber messen will,
    stellt auf „alle" und lässt laufen — beide Wege stehen offen.
  */
  function durchlaufGrenzeZeigen() {
    if (DURCHLAUF.randOffen && !DURCHLAUF.laeuft) {
      /*
        `isConnected` statt eines bloßen Daseins-Tests: Eine Referenz auf ein
        entferntes Element ist wahr und trotzdem wertlos. Der Fall oben ist der
        belegte; dieser Riegel fängt jeden weiteren, ohne ihn zu kennen.
      */
      if (!DURCHLAUF.grenzFeld?.isConnected) {
        DURCHLAUF.grenzFeld = document.createElement('input')
        DURCHLAUF.grenzFeld.className = 'ak-grenzfeld'
        DURCHLAUF.grenzFeld.type = 'number'
        DURCHLAUF.grenzFeld.min = '1'
        DURCHLAUF.grenzFeld.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') void grenzeUebernehmen()
        })
        DURCHLAUF.leiste.insertBefore(DURCHLAUF.grenzFeld, DURCHLAUF.leiste.firstChild)
      }
      /*
        **Enter allein ist keine Bedienung — der Weg muss zu sehen sein.**

        Die Aufforderung „Zahl eintippen, Enter" stand nur im Tooltip des Feldes.
        Daniel hat 155 eingetragen und dann gefragt: „wie melde ich die bis 155?
        es gibt kein bestätigen oder so button?" (31.08.2026). Enter blieb
        selbstverständlich, der Knopf steht jetzt daneben.
      */
      /**
       * **Eigene Variable — `grenzKnopf` gehört dem Umschalter.**
       *
       * Beide Knöpfe hießen `DURCHLAUF.grenzKnopf`: der Umschalter `⏱ 2 / ⏱ alle /
       * ⇤⇥` in der Leiste und dieser hier am Grenzfeld. Der Umschalter entsteht
       * beim Aufbau der Leiste und ist danach **verbunden** — die Bedingung
       * `!isConnected` traf deshalb nie zu, und der Melde-Knopf wurde nie
       * angelegt. Stattdessen bekam der Umschalter ein `hidden = false`, das ihm
       * ohnehin galt.
       *
       * Gefunden am 10.09.2026 beim Einbau des „↻ alle"-Knopfs daneben. Daniels
       * Meldung vom 31.08.2026 („wie melde ich die bis 155? es gibt kein
       * bestätigen oder so button?") war damit nur scheinbar behoben: Der Knopf
       * stand im Quelltext und im Sandkasten, aber nie auf der Seite.
       */
      if (!DURCHLAUF.grenzeMeldenKnopf?.isConnected) {
        DURCHLAUF.grenzeMeldenKnopf = document.createElement('button')
        DURCHLAUF.grenzeMeldenKnopf.className = 'ak-grenzknopf'
        DURCHLAUF.grenzeMeldenKnopf.textContent = '✓ melden'
        akKlick(DURCHLAUF.grenzeMeldenKnopf, () => void grenzeUebernehmen())
        DURCHLAUF.grenzFeld.after(DURCHLAUF.grenzeMeldenKnopf)
      }
      DURCHLAUF.grenzeMeldenKnopf.hidden = false
      const { erste, letzte } = DURCHLAUF.randOffen
      DURCHLAUF.grenzFeld.placeholder = `dt. bis Flg. ?`
      DURCHLAUF.grenzFeld.max = String(letzte.folge.nummer)
      DURCHLAUF.grenzFeld.title =
        `Folge ${erste.folge.nummer}: ${erste.deutsch ? 'deutsch' : 'kein Deutsch'}, ` +
        `Folge ${letzte.folge.nummer}: ${letzte.deutsch ? 'deutsch' : 'kein Deutsch'}.\n` +
        'Bis zu welcher Folge ist es deutsch? Zahl eintippen, Enter.'
      DURCHLAUF.grenzFeld.hidden = false
      DURCHLAUF.knopf.classList.add('ak-uneinheitlich')
    } else {
      if (DURCHLAUF.grenzFeld) DURCHLAUF.grenzFeld.hidden = true
      if (DURCHLAUF.grenzeMeldenKnopf) DURCHLAUF.grenzeMeldenKnopf.hidden = true
      DURCHLAUF.knopf?.classList.remove('ak-uneinheitlich')
    }
  }

  /** Beschriftung und Hinweis des Knopfes bei offenen Folgen (aus `durchlaufKnopfZeigen` herausgelöst). */
  function durchlaufOffenZeigen(offen, staffelVorn) {
    /* Der Knopf nennt, was ein Klick wirklich tut — nicht, was insgesamt offen ist. */
    /* Die offenen Folgen selbst — für die Spanne im Knopftext. */
    let liste = durchlaufOffen()
    /**
     * **Der Knopf sagt, was er tut — und das steht in der Prüfliste.**
     *
     * Drei Lagen, und keine davon fragt zurück:
     *
     * | Was die Prüfliste sagt | Was der Knopf tut |
     * |---|---|
     * | genaue Folgen („S1 F26", „S1 F13–15") | prüft genau die, vollständig |
     * | nur „diese Staffel ist offen" | erste und letzte offene — der sparsame Weg |
     * | nichts mehr offen | erscheint gar nicht |
     *
     * Daniel am 10.09.2026: „ein button für alles je nach zustand und melde-item."
     * Ein Umschalter davor wäre eine Frage an den Menschen, deren Antwort schon
     * dasteht.
     */
    const auftrag = durchlaufAuftrag()
    /* Die Stichprobe über einen Titel nennt dessen Spanne, nicht die aller offenen Folgen. */
    if (!auftrag && DURCHLAUF.stichprobe) liste = DURCHLAUF.stichprobe
    /*
      **Kennt die Liste die Staffel und will daraus nichts mehr, ist der Knopf
      fertig** — keine Stichprobe über Folgen, die längst belegt sind (Daniel,
      11.09.2026: „nur E2 + E25" bei Haikyu!!, Staffel 1, wo E26 schon gemeldet
      war).
    */
    if (auftrag && !auftrag.length) {
      durchlaufStaffelErledigtZeigen(staffelVorn)
      return
    }
    durchlaufOffenText(offen, staffelVorn, auftrag, liste)
    durchlaufOffenTitel(offen, auftrag)
  }

  /*
    **Die ganze Staffel, mit Herkunft und Datum** (Daniel, 11.09.2026:
    „extension box muss sagen was bereits für die staffel gemeldet wurde").
    Die Zeilen kommen aus `zustandZeilen()`, derselben Funktion wie im Dialog.
  */
  function durchlaufStaffelErledigtZeigen(staffelVorn) {
    const geladen = geladeneZustaende() ?? []
    DURCHLAUF.knopf.textContent = `${staffelVorn}✓ E${alsBereiche(geladen.map((z) => z.n)).join(', ')} erledigt`
    DURCHLAUF.knopf.title = [
      ...zustandZeilen(geladen),
      'Aus dieser Staffel steht nichts mehr auf der Prüfliste.',
      '„↻ alle" prüft trotzdem jede Folge noch einmal.',
    ].join('\n')
    DURCHLAUF.knopf.classList.add('ak-fertig')
  }

  function durchlaufOffenText(offen, staffelVorn, auftrag, liste) {
    /*
      **Wo die Staffel mehrdeutig ist, sagt der Knopf es.**

      Konosuba hat in Staffel 1 **und** 2 je elf Folgen, beide von 1 an gezählt —
      `staffelnDerGruppe()` liefert dann zwei Kandidaten, und `zustandDerFolge()`
      nimmt den strengeren. Auf der Titelseite von Staffel 1 (seit dem 23.08.2026
      belegt) stand deshalb „▶ Episoden 1-10 prüfen", die Zahlen aus Staffel 2.
      Daniel am 12.09.2026: „warum sagt melde button bei s1 e1-10 prüfen? der
      denkt es ist staffel 2 ausgewählt???"

      **Gemeldet würde trotzdem richtig** — `staffelFuerFolge()` gibt bei mehreren
      Kandidaten `null` zurück, und die Pipeline ordnet über Folgennummer und
      Titel zu. Falsch ist nur die Aufforderung: Sie schickt ihn zu Arbeit, die
      vielleicht schon getan ist.

      Die strengere Wahl bleibt (lieber eine Folge zu viel geprüft als eine
      Lücke), sie nennt sich jetzt nur beim Namen. Eindeutig wird es, sobald der
      Player einmal lief: Dann kennt die Erweiterung die Folgenkennungen der
      Staffel, und `staffelnDerGruppe()` entscheidet ohne Raten.
    */
    const staffelUnklar =
      auftrag && staffelnDerGruppe(gemeinteReihe(), DURCHLAUF.folgen ?? []).length > 1 ? ' · Staffel unklar' : ''
    DURCHLAUF.knopf.textContent = staffelVorn + (auftrag
      ? auftrag.length === 1
        ? `▶ Episode ${auftrag[0].nummer} prüfen${staffelUnklar}`
        : `▶ Episoden ${alsBereiche(auftrag.map((f) => Number(f.nummer))).join(', ')} prüfen${staffelUnklar}`
      : offen > 2
        ? /*
            **Zwei Folgen, keine Spanne.** „Anfang & Ende (1–26)" las sich wie
            „prüft 1 bis 26" — Daniel am 10.09.2026: „erst stand auf button 1-26,
            ich hab geklickt, er hat gemeldet, jetzt steht 2-25… was ist los?"
            Geprüft wurden genau zwei, und danach war der Rest offen. Das Pluszeichen
            sagt, was der Bindestrich verschwiegen hat.
          */
          /*
            **E wie Episode, nicht F wie Folge**. Die Pillen der
            Prüfliste schreiben seit jeher `E26`; hier stand `F26`, und zwei
            Schreibweisen für dieselbe Sache auf einem Bildschirm liest man als
            zwei Angaben.
          */
          /*
            **Und das Plus verschweigt nicht mehr, was daraus folgt** (Daniel,
            11.09.2026: „wenn es dazu führt das e2-e25 als dub true gekennzeichnet
            werden muss es besser kommuniziert werden"). Stimmen beide überein,
            meldet `randMelden()` den Rest als Annahme mit.
          */
          `▶ E${liste[0]?.nummer ?? 1} + E${liste[liste.length - 1]?.nummer ?? offen} prüfen → gilt für ` +
          `E${alsBereiche(liste.map((f) => Number(f.nummer))).join(', ')}`
        : `▶ ${offen} ${offen === 1 ? 'Folge' : 'Folgen'} prüfen`)
  }

  function durchlaufOffenTitel(offen, auftrag) {
    const stand =
      offen === DURCHLAUF.folgen.length
        ? `${offen} Folgen sind bekannt. Jede wird kurz geöffnet; das landet in „Weiter ansehen".`
        : `${DURCHLAUF.folgen.length - offen} von ${DURCHLAUF.folgen.length} sind gemeldet, ${offen} fehlen noch.`
    /**
     * **Warum etwas offen blieb, gehört an den Knopf.**
     *
     * Blieb eine Folge ohne Tonspur, stand die Zahl bisher in einer
     * **eingeklappten** Konsolengruppe („3 Folge(n) geprüft, 2 ohne Tonspur") —
     * also an der einen Stelle, die niemand aufklappt. Sichtbar war nur die
     * Warnung im Fehler-Panel, und die las sich wie eine Störung.
     *
     * Jetzt sagt es der Knopf selbst: Der Lauf ist durch, so viele blieben offen,
     * und ein zweiter Klick holt sie. Daniel am 10.09.2026: „erweiterung muss
     * klar und deutlich ihr verhalten kommunizieren."
     */
    const ohneSpur = DURCHLAUF.ohneSpur ?? 0
    if (!DURCHLAUF.laeuft && ohneSpur > 0 && offen > 0) {
      DURCHLAUF.knopf.textContent =
        `↻ ${ohneSpur} ohne Tonspur — noch einmal`
    }
    DURCHLAUF.knopf.title =
      stand +
      (!auftrag && offen > 2
        ? '\nWeichen beide voneinander ab, wird nichts angenommen; dann fragt die Leiste nach der Grenze.'
        : '') +
      (ohneSpur
        ? `\n${ohneSpur} Folge(n) lieferten binnen zwanzig Sekunden keine Tonspur. Das ist keine Störung — ein zweiter Lauf holt sie meist.`
        : '') +
      '\nUmschalt+Klick: prüft alle offenen Folgen statt nur der genannten.' +
      '\nDer Knopf „↻ alle" daneben prüft auch schon gemeldete Folgen noch einmal.'
    staffelHinweisZeigen()
  }

  globalThis.AK_LEISTE = {
    umhaengen: durchlaufLeisteUmhaengen,
    abraeumen: durchlaufLeisteAbraeumen,
    stoerung: durchlaufStoerungZeigen,
    laeuft: durchlaufLaeuftZeigen,
    alleStaffeln: alleStaffelnKnopfZeigen,
    fertig: durchlaufFertigZeigen,
    schalterVerbergen: durchlaufSchalterVerbergen,
    grenze: durchlaufGrenzeZeigen,
    offen: durchlaufOffenZeigen,
  }
}
})()
