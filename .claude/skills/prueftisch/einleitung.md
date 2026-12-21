**Maßstab:** Jede Schwachstelle, die Daniel selbst meldet, ist ein Fehlschlag des Prüftischs
und bekommt neben den fünf Stufen (Skill `korrektur-schaerft-die-regel`) eine sechste Frage:
*Welcher Prüftisch-Bereich hätte das finden müssen, und warum nicht?* Die Antwort schärft
diese Datei (Bereich, Messgröße oder Rhythmus).

**Fehler der Webseite findet die Maschine, nicht Daniel (21.12.2026: „alle fehler der webseite müssen in zukunft selbst gefunden werden, ich will nicht allein dafür verantwortlich sein sowas zu finden und zu melden“):**
- Die Antwort auf die sechste Frage ist bei einem Fehler der Webseite nie nur ein Satz: sie wird eine **Invariante im Seiten-Detektiv** (täglich in der CI, alle Titel, ohne Kontingent), Fund als Meldung in den Posteingang. Erst dann ist die Meldung erledigt.
- Form der meisten Funde: **zwei Anzeigen derselben Tatsache widersprechen sich** (Tooltip gegen Karte, Laufstatus gegen Liste der Erweiterung, „Alle N Folgen“ ohne „gesehen bis“, Weg ohne Beleg). Jede neue Anzeige, die eine Tatsache ein zweites Mal zeigt, bekommt im selben PR ihre Gegenprobe.
- Der Prüftisch ruht nie wegen Sparmodus: der deterministische Teil läuft in der CI; nur der Nutzer-Rundgang (Modell) wartet auf freies Kontingent.
- Gefunden heißt nicht erledigt: jede ⚠-Meldung im Posteingang bekommt in derselben Wachphase eine `stand.md`-Zeile oder einen Auftrag (21.12.: stumme Quellen 20–38 Tage gemeldet, niemand handelte).
