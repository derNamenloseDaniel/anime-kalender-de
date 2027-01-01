## Amazon: halb geladene Folgenliste belegt kein „kein Deutsch“ (01.01.2027)

Amazon führt manche Staffeln in zwei Ausgaben auf einer Seite: je Folge eine Zeile mit deutschem und eine mit englischem Ton. Die Notiz „nur 26 von 52 Folgen geladen“ klingt nach halbem Laden, geladen war aber alles: Der Leser der Erweiterung führte je Nummer eine Folge und warf die zweite Ausgabe als Nummernkollision weg (berichtigt am 01.01.2027, abends). Welche übrig blieb, hing an der Lesereihenfolge. Das Ergebnis ist ein Zickzack aus Ja und Nein.

Gemessen an der Meldungskopie vom 25.12.2026 (19 Seiten mit Teilladung, 15 davon gemischt):
- My Little Pony Staffel 1 und 2: 52 Zeilen für 26 Folgen. Die Nein-Zeilen tragen nur Englisch und Französisch, 14 Folgen standen live als „nicht auf Deutsch“.
- My Little Pony Staffel 6: „Scherzkekse“ steht einmal englisch, einmal deutsch da.
- Solo Leveling Staffel 2 (B0DQTBWY5K): zwei Messungen derselben Seite ergaben zwei verschiedene Muster.

**Regel** (`pipeline/lib/teilladung.ts`) für die Meldungen, die so entstanden sind: Fehlen Zeilen und ist das Ergebnis gemischt, zählt das Ja, das Nein nicht; die Folge gilt als nicht erfasst. Sie gilt beim Einlesen der Belege (`ohneLueckenOhneBeleg`, `pipeline/lib/dub-confirmed.ts`) und beim Verteilen auf Anbieterstaffeln (`pipeline/lib/anbieterstaffeln-reihe.ts`). Nur Nein ohne ein Ja bleibt ein Nein. Die Rohmeldung bleibt unverändert.

Wirkung am 01.01.2027: 1 von 4767 Belegen ändert sich (My Little Pony); die Crunchyroll-Kanal-Seiten verloren ihr Nein schon durch die Kanal-Regel.

**An der Quelle:** Der Leser erkennt die zweite Ausgabe jetzt selbst (Wissen zur Erweiterung, „Amazon: eine Staffel in zwei Ausgaben auf einer Seite“); neue Meldungen nennen alle Folgen.
