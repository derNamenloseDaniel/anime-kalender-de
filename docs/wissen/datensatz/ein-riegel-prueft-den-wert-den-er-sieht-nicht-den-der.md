## Ein Riegel prüft den Wert, den er sieht — nicht den, der gleich daraus wird

Am 17.09.2026 stand ein toter Prime-Link („Your Name.", `B0FLLFC2L6`, HTTP 404 gemessen)
nach **jedem** Bau wieder im Datensatz. Drei Riegel wurden nacheinander eingebaut — in der
Ergänzung aus Handbelegen, in der aus den Rohfolgen, in der aus aniSearch —, und keiner
half. Der Filter für tote Verweise lief längst und ließ den Verweis durch, weil er zu
diesem Zeitpunkt die **Suchadresse** trug (`amazon.de/s?k=…`, HTTP 200). Erst wenige
Zeilen weiter ersetzte der Handbeleg sie durch die gelöschte Seite.

**Die Reihenfolge ist der ganze Fehler:** Ein Riegel bewertet den Zustand, den er vorfindet.
Wird derselbe Wert danach ersetzt, war die Bewertung eine über etwas anderes. Prüffrage bei
jeder Prüfung mitten in einer Kette: *Ist der Wert, den ich hier prüfe, derselbe, der am Ende
dasteht?*

**Und drei Fixes aus Vermutungen kosteten mehr als eine Messung.** Gefunden hat es eine
Ausgabe im Lauf selbst (`console.error` an der Filterstelle, Titel fest verdrahtet, danach
zurückgenommen) — dieselbe Lehre wie „beim zweiten Fix am selben Symptom wird gemessen".

**Was bleibt, ist eine Prüfung am Ergebnis statt am Quelltext:** `npm run check:tote-adressen`
(in `check:bestand`) fragt den ausgelieferten Datensatz, ob ein Weg auf eine Adresse mit
belegtem 404 oder einer Regionssperre führt. Eine Zusicherung über den Quelltext fängt immer
nur die Stelle, die man schon kennt; diese nennt jede neue. Sie hat sofort einen zweiten Fall
gefunden, von dem niemand wusste (Fate/Grand Order Solomon auf Netflix).

### „kostenlos", „teilweise kostenlos", „auch kostenlos" (19.09.2026)

Daniel: TOGGO (nicht TOGGO plus) und YouTube sind kostenlose Wege; der Titel soll zeigen, ob er ganz oder teilweise frei zu sehen ist. `shared/kostenlos.ts` zählt je kostenlosem Weg: TOGGO die jetzt offenen Fenster, ein einzelnes Video eine Folge, sonst die deutschen Folgenbereiche; ohne Zahl ist der Weg „unbekannt". Wege werden nicht addiert (dieselben Folgen?), der größte gilt. Verglichen wird mit den deutschen Folgen der Kopfzeile, bei laufenden Serien ohne Gesamtzahl mit der größten belegten Zahl eines Anbieters (Beyblade X: Disney+ 100 gegen TOGGO 117 → „kostenlos"). **Ein Weg ohne Zahl macht nie „teilweise"** — er könnte den Rest abdecken; dann steht „auch kostenlos". **Seit dem 19.09.2026 ist Kostenlos ein eigener Bereich** (Daniel: „trenn die bereiche, sodass es besser visuell sichtbar ist"; das kehrt die Entscheidung vom 03.09.2026 um, die Zugangsart nur an der Pille zu nennen). Aus drei Entwürfen in drei Szenarien (1 frei + 3 Abo + 2 Kauf, 5 frei + 1 Abo, 5 frei + 5 Abo) gewählt: ein grün umrandeter Block mit dem Etikett als Überschrift, darunter „Abo", „Kauf / Leihe", „TV". Nebeneinander-Spalten stapelten sich bei vielen Pillen ohnehin, eine einzige Reihe mit Zwischenlabels zerfiel. Gegliedert wird nur, wenn es einen kostenlosen Weg gibt; der Bereich je Pille kommt als Schlüssel-Zuordnung (`pillenGruppen`) in den Kasten.

### TV-Pille: Folge, Tag, Uhrzeit, Premiere oder Wiederholung (19.09.2026)

Daniel: „im tv muss auch sagen welche folge an dem termin kommt + uhrzeit ist wichtig" und „premiere bzw wiederholung". `web/src/lib/tv-angabe.ts` nennt den nächsten Sendetermin („Fg. 19 · Mo 21:15 · Premiere"), sonst den letzten („zuletzt …"). Sichtungen zu verschiedenen Zeiten tragen jetzt `schedule.zeiten` je Folge. **Premiere** heißt: vor dem Sendetag keine deutsche Veröffentlichung — weder laut Folgenliste (`ersteDeutsch` aus Wikipedia-`EAD` bzw. RTL+-Start; ohne das hieß Dragon Ball Folge 1 von 1999 auf ProSieben MAXX „Premiere") noch im Streaming (Termine des Anbieters, sonst seine belegten Bereiche, `dub: true` ohne Bereich = alles). Disc zählt nicht.

### Pillen: neutral mit Markenstreifen, ✓ auf der Ecke, Premiere als Fähnchen (19.09.2026)

Drei Entscheidungen Daniels aus Entwürfen (je drei bis vier Varianten, dunkel und hell): Fläche neutral, Markenfarbe nur im Zeichen und als 3-px-Streifen links (vorher „rot auf rot"); der Synchro-Beleg als grünes ✓ auf der oberen rechten Ecke mit Tooltip, unbelegte ohne Zeichen („DE ✓" kostete ~35 px je Pille); „Premiere" als Fähnchen auf der oberen Kante (kostet keine Breite). Leitsatz: verfügbaren Platz wirksam nutzen. Die Pillenreihen haben dafür `gap-y-2.5` — Ecke und Fähnchen ragen über die Kante. `DubMark` („🇩🇪 ✓") stand danach nur noch in Favoriten und „Wo sehen?" — beide entfielen am 26.09.2026.
