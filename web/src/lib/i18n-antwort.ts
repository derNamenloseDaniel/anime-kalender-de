/** Texte des Antwort-Kastens und der Reihenliste im Detail-Panel (`components/detail/`); `i18n-spaet.ts` nimmt sie auf. Weder der Start noch der Kalender nennt einen davon (`check-kalender-paket.ts`). */
export const TEXTE_ANTWORT = {
  // Wie die Pille „≈ 26 Fg.“: die Zahl ist die Folgenzahl des Werks, nicht am Weg belegt.
  // Nur Filme mit belegter Synchro und einem deutschen Kinostart bei TMDB; der Monat, nie ein Tag.
  'antwort.kinoZuletzt': 'Zuletzt im Kino: {monat}',
  'antwort.fertigUngefaehr': 'Auf Deutsch, {count} Folgen',
  // Katalogstart ohne Uhrzeit am Starttag: die Folgen sind da, die Kopfzeile nennt keine Uhrzeit.
  'antwort.heuteDa': 'Alle {count} Folgen da',
  // Kein Stream mit Deutsch, aber ein künftiger Stream-Termin, und die Disc liegt schon auf Deutsch vor (Banana Fish, 09.12.2026).
  'antwort.streamAbDiscDeutsch': 'Im Stream ab {datum} · auf Disc schon auf Deutsch',
  // Nebenzeile unter „26 von 41 Folgen auf Deutsch“: woher die deutsche Zahl stammt.
  'antwort.deFolgenQuelle': 'Laut {quelle}: „{zitat}“',
  // Die Auskunft unter einer ausgebliebenen Folge. {anbieter} wird im Panel zum Verweis.
  'antwort.vermerkPruefen': 'Wir sehen mehrmals täglich bei {anbieter} nach und tragen die Folge ein, sobald sie da ist.',
  'antwort.vermerkZuletzt': 'Zuletzt nachgesehen: {wann}.',
  // Nachweis klein unter „Folge 9 seit 15:30 Uhr“: der Ausbleiben-Messer hat die deutsche Fassung gesehen (nie in der Hauptzeile, design-regeln §14).
  'antwort.bestaetigt': 'bestätigt {zeit}',
  'antwort.vermerkNews': '{quelle} am {datum}:',
  'antwort.vermerkNewsLeer': 'Anime2You meldet bisher keine Verschiebung.',
  'antwort.vermerkQuelle': 'Quelle',
  'antwort.vermerkRechercheLeer': 'Auch in weiteren News und auf Social Media haben wir bis zum {datum} nichts dazu gefunden.',
  // „Offen kommunizieren": je Stufe, wann zuletzt und wann als Nächstes.
  // Die Folge hat einen neuen Termin, ist aber weiterhin überfällig (Daniel,
  // 20.09.2026): „entsprechend muss eine ausfallnotiz im detail panel stehen".
  // Ausfälle entstehen nur für geschätzte Termine (`pipeline/termine-pruefen.ts`), daher „erwartet“.
  'antwort.vermerkUeberfaellig': 'Folge {n} wurde für den {datum} erwartet (geschätzt) und ist bis heute nicht erschienen.',
  'antwort.vermerkAnnahme': 'Der Termin oben ist unsere Annahme — ändert sich etwas, tragen wir ihn nach.',
  'antwort.vermerkNaechsterBlick': 'Der nächste Blick folgt in wenigen Stunden.',
  'antwort.vermerkNewsLeerStand': 'Anime2You meldet bisher keine Verschiebung (Stand: {wann}, nächster Abgleich morgen früh).',
  'antwort.vermerkRechercheZuletzt': 'Zuletzt gesucht: {wann}. Nächste Suche {naechste}.',
  'antwort.vermerkRechercheStart': 'Die Suche in News und Social Media beginnt {naechste}.',
  'antwort.vermerkRechercheEnde': 'Nach zwei Monaten suchen wir nicht mehr aktiv; beim Anbieter sehen wir weiter nach.',
  // Mehrere belegte Folgen am selben Tag: eine Überschrift, ein Satz im Plural (Avatar: Die sieben Häfen, 4–6 am 16.10.).
  'antwort.naechsteFolgenNr': 'Nächste Folgen ({von}–{bis})',
  'antwort.ersteFolgenNr': 'Erste Folgen ({von}–{bis})',
  'antwort.finaleFolgenNr': 'Finale Folgen ({von}–{bis})',
  'antwort.erscheinenRelativ': 'erscheinen {rel}, am {tag} den {datum}.',
  'antwort.erscheinenDatum': 'erscheinen am {tag} den {datum}.',
  // „Deutsche Releases" war zweideutig — es klang nach „hier erschienen",
  // gemeint ist aber der Termin der deutschen Synchronfassung (Daniel,
  // 15.08.2026).
  /* Disc-Termin ohne Shop-Adresse — die Pille verspricht dann keinen Klick (23.09.2026). */
  /* Der Kino-Banner im Detail-Panel (17.09.2026). */
  'detail.abDatum': 'ab {d}',
  'detail.seitDatum': 'seit {d}',
  'detail.neuAm': 'neue Folge {d}',
  // Steht bei den Titeln, zu denen wir keinen Anbieter kennen — 665 von 2.760.
  // Ein Satz, weil er eine Aufgabe hat: das Suchen auf dieser Seite beenden.
  // Ohne ihn fehlte der Abschnitt ganz, und „läuft nirgends" war von „wissen
  // wir nicht" nicht zu unterscheiden.
  // Steht unter einer Pille, deren Adresse auf genau eine Folge zeigt — etwa
  // eine Dub-Vorschau. Ohne die Angabe sieht sie aus wie ein Weg zur Serie.
  // Steht, wo der Anbieter mehrere unserer Einträge in **einer** durchlaufenden
  // Folgenliste führt: Prime zeigt „Captain Tsubasa (2018)" mit 91 Folgen, und
  // dieser Eintrag sind davon die Nummern 53 bis 91. Ohne die Angabe sucht
  // jemand 39 Folgen auf einer Seite, die 91 zeigt.
  'detail.teilLautTmdb': 'laut TMDB',
  // Steht als „!" neben dem Anbieter, wenn der deutsche Ton Lücken hat. Der
  // Anbieter gilt trotzdem als deutsch — eine Folge genügt (Daniel,
  // 27.08.2026: „de anzeigen ab min 1 folge ist die richtige weise").
  //
  // Kurz gehalten, weil es aufgeklappt neben einer Pille steht: Wer es liest,
  // will wissen, welche Folgen — nicht, wie wir es herausgefunden haben.
  // **Auf eine Zeile gekürzt**. In der Pille steht
  // nur noch, was fehlt: das Kreuz, die Sprache, die Folgen. Der volle Satz
  // steht im Tooltip daneben.
  // Bewusst „kann abweichen", nicht „weicht ab": Belegt ist nur, dass mehrere
  // unserer Einträge auf dieselbe Adresse zeigen. Wie der Anbieter seinerseits
  // in Staffeln teilt, steht auf einer Seite, die ihre Staffelliste per
  // JavaScript nachlädt — geprüft ist es also nicht.
  // Steht nur, wo der deutsche Ton **mittendrin** aufhört oder anfängt — bei
  // Black Clover auf Netflix ab Folge 156. Ist die ganze Staffel deutsch, sagt
  // das Häkchen daneben schon alles, und eine zweite Angabe wäre Lärm.
  //
  // „Flg." ist Netflix' eigene Abkürzung; wer aus dem Player kommt, liest sie
  // dort genauso.
  // Dieselbe Kurzform: ein Häkchen für das, was auf Deutsch da ist, dahinter der
  // Bereich. Ausgeschrieben stand es in einer Pille, die dafür zu schmal ist.
  'detail.dubUntil': 'Fg. 1–{n}',
  'detail.dubFrom': 'Fg. ab {n}',
  // Wo nur die erste Folge dort liegt — auf einem Verlagskanal bei YouTube der
  // Normalfall. „1–1" wäre richtig gerechnet und trotzdem verwirrend.
  // **Das Label sagt, was es auf Deutsch gibt**. Vorher nannte es die Lücke — „✕ DE 5–7" —, also das, was
  // fehlt. Wer vor der Pille steht, will aber wissen, was er bekommt, und bei mehr als
  // einem Wechsel wird die Lücken-Form ohnehin unübersichtlich.
  // Ab drei Bereichen bliebe die Pille nicht mehr schmal. Die Zahl sagt, dass da noch
  // etwas kommt; die vollständige Aufzählung steht im Hinweis daneben.
  // Der Hinweis, zeilenweise.
  'detail.dubKopfVon': '{n} von {m} Folgen auf Deutsch',
  'detail.dubKopf': '{n} Folgen auf Deutsch',
  // Sammeltitel mit laufender letzter Staffel (Horizonte): je Staffel statt einer Gesamtzahl.
  'detail.dubKopfStaffeln': '{voll}: {n} Folgen auf Deutsch · Staffel {offen}: {m} Folgen (läuft)',
  'detail.dubKopfStaffelnEine': '{voll}: {n} Folgen auf Deutsch · Staffel {offen}: 1 Folge (läuft)',
  'detail.staffelBereich': 'Staffel {von}–{bis}',
  // „Nicht im Angebot" statt „nicht erfasst": Bei bekannter Folgenzahl ist das die
  // Aussage, die der Leser braucht — dort gibt es sie nicht, nicht einmal untertitelt.
  // Die vier Gruppen der Reihenliste. „Hauptserie" statt „Staffeln", weil eine
  // Reihe aus einem einzigen Teil bestehen kann und „Staffeln" dann falsch
  // klingt; „Specials & OVAs" nennt beides, weil der Unterschied hier keiner ist.
  'detail.gruppeStaffeln': 'Hauptserie',
  // Am Abzeichen in der Reihenliste — das Zeichen selbst ist 🇩🇪 ✕, der Satz
  // steht im Hinweis. „Bisher" fehlt bewusst: Wir wissen nicht, ob eine kommt.
  'detail.folgenKurz': '{n} Fg.',
  'detail.folgenBereich': 'Fg. {bereich}',
  // Unterscheidet Karten mit gleicher Staffelzahl (Pokémon: drei Teile der Staffel 16); Zählung innerhalb der deutschen Staffel.
  'detail.reiheFolgen': 'Folge {von}–{bis}',
  'detail.reiheFolgenMitS': 'S{staffel} Folge {von}–{bis}',
  // Die Antwortzeile ganz oben im Panel — sie beantwortet in einem Satz,
  // wonach jemand das Panel überhaupt öffnet. Vier Fälle, gleiche Höhe.
  /*
    **Die Überschrift nennt zuerst, wonach gefragt wird.**

    Vorn steht, worum es geht — „Nächste Folge (Folge 2)" —, und der
    Termin folgt als Satz. Der Wochentag steht dabei ausgeschrieben im Datum
    und ist deshalb aus der Rhythmuszeile darunter verschwunden: „am Samstag
    den 12.09.2026" und „Wöchentlich samstags" wären dieselbe Auskunft zweimal
    auf einem Bildschirm (CLAUDE.md, „Keine Information zweimal").
  */
  // Wo noch keine Folge draußen ist, ist die nächste die erste — und das ist
  // die interessantere Auskunft: Die Reihe fängt an.
  /*
    **Ein Komplettabwurf bringt alle Folgen an einem Tag**.

    Der Kasten las den ADN-Abwurf von „86: Eighty Six" als Sendeplan und schrieb
    „Erste Folge … · Wöchentlich · letzte Folge". Für `available-from` ist weder
    das eine noch das andere wahr — es kommt der ganze Block.
  */
  'antwort.abwurfFolgen': 'Folgen {von}–{bis}',
  'antwort.alleFolgen': 'Alle {count} Folgen',
  'antwort.alleFolgenOhneZahl': 'Alle Folgen',
  // Nur noch diese eine steht aus.
  // Ohne relative Angabe (Kino, Angebot) trägt das Datum allein.
  // Die Uhrzeit hängt hinten an, wo eine bekannt ist — „voraussichtlich", weil
  // der einzelne Termin aus dem gemessenen Rhythmus fortgeschrieben ist.
  // Die nächste Folge kam nicht zum angekündigten Termin (`schedule.verpasst`).
  // Angekündigt und verstrichen: die Seite behauptet den Termin (Erwartung aus Fakten und Vergangenheit), kein Prüfstand (22.11.2026).
  'antwort.faellig': 'Folge {n} seit {wann}',
  'antwort.angekuendigtFuer': 'angekündigt für {tag} den {datum}.',
  // Fortgeschriebener Tag (`estimated`): kein vom Anbieter genannter Tag (Wochentakt, Starttag laut Quelle, Meldetag), also „geschätzt“.
  'antwort.erwartetFuer': 'erwartet für {tag} den {datum} (geschätzt).',
  // Steht der neue Tag nur geschätzt da, klänge „verschoben“ nach einer Ansage des Anbieters.
  // Ohne Wochentag: der Rhythmus sagt nur noch die Frequenz, der Tag steht in
  // der Überschrift.
  'antwort.rhythmusWoechentlichKurz': 'Wöchentlich',
  // „freitags", nicht „Frs" — siehe DetailPanel. Kleingeschrieben, weil es ein
  // Adverb ist: „wöchentlich freitags".
  'antwort.nochFolgen': 'noch {count} Folgen bis zum Finale am {datum}',
  'antwort.erschienenZahl': '{raus} von {gesamt} Folgen erschienen',
  // Dieselbe Zeile, aber ohne die vordere Zahl: Die steht hervorgehoben
  // davor, weil sie die Auskunft ist, um die es geht.
  'antwort.erschienenRest': 'von {gesamt} Folgen erschienen',
  // Zählt der Anbieter durch (Folge 1 im Vorfilm): „Folge 2–11“ fett, dahinter „von 12 erschienen“.
  'antwort.folgeNr': 'Folge {nr}',
  'antwort.erschienenNrRest': 'von {gesamt} erschienen',
  // Steht nur noch, wo die Folgenzahl fehlt — sonst trägt „Alle {count} Folgen
  // auf Deutsch" die Überschrift allein. „Vollständig synchronisiert" und
  // „Alle Folgen auf Deutsch" sagten dasselbe noch zwei weitere Male und sind
  // am 03.09.2026 entfallen („Keine Information zweimal", CLAUDE.md).
  'antwort.fertigZahl': 'Alle {count} Folgen auf Deutsch',
  /*
    **Was belegt ist, nicht was vermutet wird.**

    „Kill Blue" stand mit „Alle 12 Folgen auf Deutsch" da, belegt waren vier.
    Der Satz hier nennt beide Zahlen — er ist genauso kurz
    und sagt die Wahrheit.
  */
  'antwort.teilweiseZahl': '{raus} von {gesamt} Folgen auf Deutsch',
  'antwort.teilweiseNeben': 'Übrige Folgen: nicht auf Deutsch belegt',
  'kostenlos.zahl': '{frei} von {von} Folgen',
  // Steht unter der Überschrift bei Titeln, zu denen wir keinen eigenen Termin
  // haben — 1.985 Stück. „Seit" statt „erschienen am": aniSearch nennt die
  // deutsche Erstveröffentlichung, oft eine DVD, und bei einem Simuldub sogar
  // den Simulcast-Start. Die Quelle steht im Tooltip, damit die Zeile kurz bleibt.
  // **Dieselbe Angabe, aber unter einem Nein.** Wo wir selbst keine Fassung
  // belegen können, stand „Noch keine deutsche Fassung" über „Auf Deutsch seit
  // 03.11.2024" — ein offener Widerspruch. Die Fremdquelle
  // muss sich hier selbst nennen: Dann steht dort nicht zweimal dasselbe mit
  // umgekehrtem Vorzeichen, sondern unsere Auskunft und die von aniSearch.
  // Ein angekündigter Kinofilm ohne deutsche Fassung: Der
  // Kasten nennt den japanischen Kinostart und was zum deutschen bekannt ist,
  // statt nur „Noch keine deutsche Fassung" zu sagen.
  // Der deutsche Kinostart steht fest, aber ohne Synchro — der Stern wartet dann auf die Fassung.
  // Der deutsche Termin stand da, doch der Anbieter selbst führt an dem Tag nur OmU (02.10.2026).
  'antwort.widerlegtTitel': 'Angekündigt — vom Anbieter widerlegt',
  'antwort.widerlegtNeben': 'Am {datum} führt Crunchyrolls Wochenprogramm nur die japanische Fassung.',
  'antwort.widerlegtNebenAnbieter': 'Für {datum} angekündigt, {anbieter} führt nur die japanische Fassung.',
  // Angekündigter Simulcast (data/ankuendigungen.yaml, 25.09.2026) — kurz, der Kasten ist klein.
  'antwort.synchroAngekuendigt': 'Deutsche Synchro angekündigt',
  'antwort.erwartetGrund': 'Vorstaffel bei {anbieter} auf Deutsch',
  'detail.lastEpisode': 'Letzte Folge',
  // Kopf ohne Beleg (`antwort-regeln.ts`).
  'detail.statusAnbieter': 'Deutsch laut Anbieter',
  'antwort.sprachOffen': 'Anbieter, Sprache offen',
  // Fortsetzung mit eigenem Titel in der Reihenliste, keine Staffel.
  'detail.gruppeEigene': 'Eigene Serien',
  // Neuverfilmung einer Serie der Reihe samt ihren Fortsetzungen; zählt für sich (Yaiba 2025).
  'detail.gruppeNeuverfilmung': 'Neuverfilmung',
  // Unterreihe mit eigener Staffelfolge (Baki Hanma zählt für sich, nicht als Staffel 5 von Baki).
  'detail.gruppeUnterreihe': 'Eigene Staffelfolge',
} as const
