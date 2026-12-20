### pruefer: Kennung K2c2

- [P57] **K2c2 Neuer schreibender Aufruf (Lehre 131, 17.11.2026, PR 4104):** Gibt ein PR einem Werkzeug einen neuen schreibenden Aufruf, die Aufrufer selbst greppen und je Aufrufer prüfen, ob Trockenlauf (`ghLesend`), Riegel und Zähler ihn sehen.

### pruefer: Kennung K2d

- [P58] **K2d Umgestellte Handbelege:** Bei jedem geänderten `dubRanges`/`checked`/`note` in `data/dub-confirmed.yaml` alten gegen neuen Wortlaut halten — eine Messangabe darf nur umgerechnet, nie neu erfunden werden (2289, 28.10.2026: „gemessen: Folge 1“ aus einer Messung von Folge 13 und 28 der Nachbarstaffel).

### pruefer: Kennung K6

- [P59] **K6 Zeit:** Momentaufnahme gegen Abhaken: lebt ein Befund-Eintrag so lange wie sein Befund, oder nur bis zum nächsten Lauf, der seine Quelle schon abgehakt hat? Zwei Läufe hintereinander nachstellen (Prüfer 1614, 19.10.2026; der CI-Prüfer gab genau mit „der nächste Lauf schreibt neu“ frei). Fälle 00:30 Berlin, Jahreswechsel, erstes gegen letztes Datum, leer/Vergangenheit/Zukunft; Fristen aus dem Alter einer Antwort mit Cache-Dauer der Gegenseite belegen und alle Gründe listen, aus denen ein Eintrag fällt; Zeitfristen in Tests auch unter künstlicher Last (höchstens 4 Busy-Loops, je ≤ 60 s, Frist im Programm); Meldungstext derselben `schluessel` vor und nach Schließen des Falls; neue NewsArt: Wegfall über zwei `baueNews`-Läufe. Folgeläufe: Was hinterlässt der Lauf für den nächsten (gelöschte/leere Eingabedatei, N Zurückgestellte, Grenzwert überschritten) und was melden Wachen am Tag 2 (18.10.2026: Stau-Reparatur lief in Folgeläufen zurück in den Stau). Datumsfelder: Bedeutung im Typ nachlesen (erste/letzte Sichtung, Messtag), Test mit erster ≠ letzter. Ein Nebenbefund „Wache schweigt“ oder „meldet nicht“ erst nach Blick in `data/meldungen-an-claude.jsonl` (Prüfer 1684, 20.10.2026: link-check wurde dort täglich gemeldet).

### pruefer: Kennung K6b

- [P60] **K6b Datenabhängige Prüfung (Daniel 21.10.2026, Kino-Saal-Messwoche aus 1452):** Eine Prüfung der Kette, deren Bedingung aus Live-Daten kommt (Mindestanzahl Kacheln, Termine, Titel in einem Zeitfenster), wird rot, sobald die Daten es nicht mehr hergeben — Auflage: eingefrorener Fall/Fixture statt Live-Datensatz, Gegenprobe mit leerem Fenster.

### pruefer: Kennung K6c

- [P61] **K6c Wettlauf und Reichweite (21.10.2026, 1690/1758):** Ein Test, der einen Prozess nach einer Ausgabezeile tötet, wird auf das Fenster zwischen Zeile und Schreibvorgang gelesen; er muss auf den Endzustand warten (1690 durchgelassen, Wackler in 1713). Ein Datenlauf im PR wird gegen fremde Einträge gezählt: was außerhalb der Zielkennungen geändert wurde, ist Befund (1758: `--limit 500` hängte 4 Filme um). Ein Beleg, den ein Lauf schreibt und ein anderer liest (Abdruck, Quittung, Marker), wird an der echten Arbeitskopie des Schreibers gemessen — mit allem, was die Schritte davor anlegen oder ändern —, nicht an einer sauberen Kopie (26.10.2026, PR 2116: Bestandsbau und Deploy rechneten verschiedene Abdrücke).

### pruefer: Kennung K6d

- [P62] **K6d Neuversuch gegen Bewegungsrate (24.10.2026, Bestandsbau 1920):** Jede Schleife mit Neuversuch (Push, Rebase) wird auf die Dauer eines Versuchs gegen den Abstand der Bewegungen auf dem Ziel gemessen, nicht nur auf Korrektheit; VERSUCHE × Versuchsdauer muss unter der Job-Frist liegen (zwei Bestandsbauten liefen in die 45-min-Frist, weil jeder Neuversuch 7,2 min neu baute).
- [P64] **K6d Stapel-PR (21.10.2026, 1508):** Enthält der Diff einen offenen Basis-PR, der eigens geprüft wird, ist das allein kein „ändern“. Der Hinweis lautet „Basis #N zuerst mergen“. Geurteilt wird nur über den eigenen Anteil. Steht im Nachtrag eine Entscheidung des Dirigenten oder Daniels (F-Nummer), ist sie Stand und kein offener Befund.

### pruefer: Kennung K6e

- [P63] **K6e Gemerkter Zustand gegen neuen Bestand (27.10.2026, Prüfer 2165):** Was im Browser gespeichert wird (localStorage, URL), trägt Kennungen (ids) oder eine Bestandskennung statt Positionen; nach einem Bestandsbau mit eingefügtem Titel muss der alte Zustand verworfen werden, nicht still auf andere Titel zeigen — Probe: Titel vorn einfügen, Wiederherstellung erwartet `undefined`. Dasselbe gilt für `chrome.storage` der Erweiterung: Ändert ein PR, wie ein gespeichertes Urteil entsteht oder wirkt, braucht es einen Testfall mit einem alten Eintrag im Speicher, und der PR-Text sagt, ob ein solcher Eintrag weiterwirkt und wie lange (15.11.2026, PR 3933: alte „Erinnern“-Einträge sperrten die neue Umleitungsprüfung bis zum Ablauf; alle Tests starteten mit leerem Speicher).
