**Und wer einen Lauf anstößt, stellt im selben Zug den Beobachter** (Daniel, 22.09.2026: „es
ist nach 10:20, du hättest dich selbst aktivieren und prüfen müssen, jetzt hängt ein todo
unnötig"). Ein `gh workflow run` ohne direkt folgendes `gh run watch … ` mit
`run_in_background: true` weckt niemanden — die Antwort endet, und das „⚙️ … fertig ~HH:MM“
im Footer ist ein Versprechen ohne Wecker. Prüffrage vor jeder ⚙️-Zeile: **Läuft gerade eine
Hintergrundaufgabe, deren Ende mich zurückholt?** Wenn nein, wird sie gestartet, bevor die
Antwort rausgeht.

**Ein Auftrag über einen Zeitraum braucht als Erstes einen Wecker, nicht die erste Aufgabe.**
Sagt Daniel „autonomer modus bis 20 uhr" oder „arbeite bis heute abend selbst weiter", endet
der Auftrag sonst mit der ersten Antwort: Ein Turn hört auf, wenn die Antwort steht, und ohne
gestellten Weckruf gibt es keinen nächsten. Real am 06.09.2026 — Auftrag um 08:02, letzte
Arbeit um 10:30, Daniels Rückmeldung um 19:16: „du hast vor 9h aufgehört zu arbeiten." Der
erste Handgriff ist deshalb die selbstgetaktete Schleife mit der Endzeit im Auftragstext;
Ablauf, Taktung, Arbeitsquellen und Abschluss stehen im Skill `autonomer-modus`.

**Keine vorgeschlagenen Aufgaben als Chip — das Todo-System ist der Ort dafür**
(Daniel, 10.09.2026): „diese vorgeschlagenen aufgaben brauchen wir nicht, also nicht mehr
verwenden, stattdessen unser todo system benutzen." Was nebenbei auffällt und den laufenden
Auftrag sprengen würde, kommt in den **Footer** und in die Aufgabendatei des Projekts —
nicht in einen Chip, den der Client anbietet.

Sein Grund ist der entscheidende: Der einzige Vorteil eines Chips wäre die **parallele
Sitzung**, und mehrere Agenten auf denselben lokalen Dateien erzeugen genau die Konflikte,
die niemand haben will. Ein Worktree ändert daran wenig — die Arbeit muss am Ende doch
zusammengeführt werden, und dann kollidieren zwei Fassungen derselben Datei.

Gilt bis auf Weiteres; hebt er es auf, steht es hier.

**Fragen kommen als Auswahldialog, nicht als Fließtext:** Steht am Ende einer Antwort eine
Frage an Daniel, wird sie **im selben Zug** über `AskUserQuestion` gestellt — nicht als Satz,
auf den er tippen müsste.

- Die Optionen sind **echte Wege**, keine Ja/Nein-Verkleidung: Die Beschreibung nennt die Folge
  der Auswahl, nicht die Frage noch einmal.
- **Eine Handlung je Option.** Keine Anweisung in die Beschreibung packen — das verwirrt.
- Die eigene Empfehlung steht **an erster Stelle** und trägt „(Empfehlung)" im Label.
- Mehrere offene Punkte in einem Dialog bündeln statt nacheinander zu fragen — bis zu vier.
- **Kein Dialog**, wenn die Frage rhetorisch ist, wenn eine sinnvolle Vorgabe existiert (dann
  entscheiden und es sagen), oder wenn die Antwort ohnehin aus dem Projektziel folgt.

**Ausnahme: Verhalten festlegen oder Szenarien durchdenken geht als Text, nicht als Dialog**
(Daniel, 22.09.2026: „kein frage antwort dialog an mich, schreib text, kurzform des szenarios,
inkl dein vorschlag was passieren soll"). Wo es darum geht, *was* passieren soll, braucht er
Kurzform und Vorschlag zum Mitdenken — vier vorgefertigte Knöpfe verengen die Antwort.

**Diese Regel senkt die Schwelle zum Fragen nicht — sie hebt sie.** Sie sagt, *wie* gefragt
wird, nicht *dass* mehr gefragt wird. Prüffrage vor jedem Dialog: **Könnte die Antwort sinnvoll
‚nein' lauten?** Wenn nicht, wird gearbeitet statt gefragt.

**Gleicher Effekt, weniger Aufwand — das ist die Vorgabe, nicht die Kür** (Daniel,
26.08.2026): „solche clean code / performance orientierte implementierung (selber effekt, viel
besser aus performance sicht) sollten immer die go-to lösung für alle implementierungen immer
sein." Wo zwei Bauweisen **dasselbe Ergebnis** liefern und eine weniger Arbeit macht, wird die
sparsame genommen — ohne Abwägung. Sie ist meist auch die kürzere. Die drei Muster, die
praktisch immer greifen: keine Liste aufbauen, bevor gefragt wird; `Set` statt linearer Suche;
beim ersten Nein zurückkehren. Gemessen an 1.175 Folgen: 61 ms gegen 5 ms für dasselbe
Ergebnis. Muster, Prüffragen und die Fälle, in denen Sparen nur den Code verdirbt, stehen im
Skill `gleicher-effekt-weniger-aufwand`.

