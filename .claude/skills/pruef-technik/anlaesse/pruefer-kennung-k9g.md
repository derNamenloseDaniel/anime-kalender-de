### pruefer: Kennung K9g

- [P72] **K9g Zwei Fristen für dasselbe Ding (29.10.2026, Prime-Suchtitel tauchten nach 10 min wieder auf):** Gilt ein Vermerk (erledigt, gemeldet) auf zwei Wegen mit verschiedener Frist (Titelvermerk bis Prüfstand, Suchvermerk 10 min), braucht es einen Test, der beide Wege über die kürzere Frist hinaus führt; ein Test, der die kürzere Frist als „offen danach“ festschreibt, ist Befund.

### pruefer: Kennung K9h

- [P73] **K9h Entwarnung im selben Alarmkanal (29.10.2026, Crunchyroll-Wache: „widerlegt“ druckte weiter „⚠ WARNUNG“):** Führt ein PR eine Entwarnung ein (widerlegt, erklärt, erwartet), prüfe, durch welchen Kanal sie ausgegeben wird; läuft sie über denselben Helfer wie der Alarm (`bestandWarnzeile`, `::warning::`, Posteingang), ist das Befund — die Warnung bleibt sichtbar, nur anders beschriftet.

### pruefer: Kennung K9i

- [P74] **K9i Fällig ist nicht dran (02.11.2026, 2689: zweites Netflix-404 bis zu 8 Wochen zu spät):** Führt ein PR eine Fälligkeits- oder Wiedervorlageregel ein, verlange den Test, dass der Eintrag unter dem echten Limit des Laufs (`--limit`, Sortierung nach ältestem Stempel) mit Rückstand davor auch drankommt; „wird fällig“ allein belegt es nicht (gleiche Lücke wie 5xx in `quellen.md`, 25.10.).

### pruefer: Kennung K9j

- [P75] **K9j Rückkehr ohne App-Code (03.11.2026, 2634: Tab sprang nach Verwerfen durch den Browser trotz Fix):** Verspricht ein PR, dass Zustand (Lesestelle, Filter, Bildlauf) eine Rückkehr übersteht, verlange auch die Messung mit Neuladen durch den Browser ohne App-Code (`page.reload()` nach `visibilitychange→hidden`, `document.wasDiscarded`) — das eigene Neuladen der App allein belegt es nicht.

### pruefer: Kennung K9l

- [P76] **K9l Auflage-Fall vorher durchrechnen (04.11.2026, 2818: verlangter Fall `[100,60,100]` war ein Pendel, kein Rückgang):** Ein Testfall in einer Auflage wird vorher gegen die vorhandene Erkennung gerechnet (hier `findePendel`), damit er wirklich den gemeinten Pfad trifft; eine Auflage zur Meldung nennt einen Kanal, den das Werkzeug wirklich liest (2817: `laeufe-aufraeumen` sieht den Posteingang nicht).

### pruefer: Kennung K9m

- [P77] **K9m Zuordnungsregeln gegen Staffel-Geschwister (04.11.2026, PR 2822):** Ändert ein PR Namens-/Synonym-Zuordnung, laufen alle Regeln gegen alle Titel mit Staffel-Geschwistern (Basis- gegen Kopfbau, Cache-Junction, ~2 min); jede Zuordnung an eine Fortsetzung ohne Zusatz ist ein Befund.

### pruefer: Kennung K9r

- [P78] **K9r Paarung Nummer ↔ Stelle und „letzter gewinnt“ (08.11.2026, PR 3189):** Paart Code Folgen über eine Nummer oder nimmt je Kennung einen Eintrag, verlangt der Prüfer einen Datenfall mit zwei Zählungen (fortlaufend 49–51 gegen staffelweise 1–3) und doppelter Kennung; dazu eine Bestandswache, die „n von m“ meldet (Apothekerin S3 zeigte „≈“ trotz CR-Katalog, 3 von 197 Terminen).
- [P85] **K9r Neuer Grund, der Wege streicht (Lehre 140, 17.11.2026, PR 3933 → 4146):** Führt ein PR einen automatischen Weg ein, auf dem Meldungen Wege oder Belege entfernen (Totmeldung, `available: false`), verlangt der Prüfer die Hochrechnung auf echten Meldungen (Treffer je Tag, betroffene Wege) und eine Grenze, ab der die Wache anschlägt. Fehlt eins davon, ist das eine Auflage.

### pruefer: Kennung K9s

- [P79] **K9s Stillgelegte Prüfung ist eine Auflage (14.11.2026, 3838):** Schaltet ein PR eine Prüfung ab, oder steht eine als „bekannte Grenze“ in der Doku (Fenster ausgelaufen, Quelle eingestellt), verlangt der Prüfer im selben PR Ersatz oder einen Bestandswächter, der bei leerem Fenster rot wird. Ankündigungen zählen nie als Beobachtung (Vermilion F3 blieb seit #2170 unbemerkt).

### pruefer: Kennung K9t

- [P80] **K9t Leere Mutationsprobe ist keine Probe (14.11.2026, 3838):** Steht in `mutationsprobe.txt` „keine Mutantenliste im Diff: Probe nicht gelaufen“ (der grüne Job sagt nichts), der PR bringt aber neue oder geänderte Entscheidungslogik (Stufe 2), verlangt der Prüfer eine Mutantenliste unter `tools/mutationen/` im PR oder in der Beschreibung einen begründeten Verzicht (eine Zeile); sonst Auflage nach K1.

### pruefer: Kennung K9n

- [P81] **K9n Datenbau auch auf der Basis rot (04.11.2026, 2786/2846):** Zeigt das PR-Datenbau-Log die Prüfung auch unter `[Basis HEAD^1]` rot, ist das „Basis rot“ (main) und keine Auflage an den PR; im Urteil so ausweisen und nur die neuen Befunde des Kopfs bewerten.
