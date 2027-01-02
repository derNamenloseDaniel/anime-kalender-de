# Zum Ende kommen (Daniel, 18.10.2026) — Bericht beim sanften Ende; danach, bis alles still ist; geplantes Ende

Teil 4 von 4 des Skills `zum-ende-kommen`; Einstieg: [SKILL.md](SKILL.md).

## Bericht beim sanften Ende

Daniel entscheidet damit, ob er den PC anlässt. Zuerst ein Satz: „Der PC kann jetzt aus“ oder „Der PC sollte bis etwa HH:MM anbleiben“. Dann je laufender Sache eine Zeile, höchstens sechs, die längste zuerst:

- **was** läuft, in Alltagsworten, mit Link, falls es einen PR gibt;
- **wo:** auf dem PC (endet beim Ausschalten) oder in der Cloud (läuft weiter);
- **fertig etwa um HH:MM**, mit Grundlage;
- **was danach geschieht**, und beim PC auch, was beim Ausschalten verloren geht.

**Dauer messen, nicht raten:**
- GitHub-Lauf: Median der letzten erfolgreichen Läufe desselben Workflows minus bisherige Laufzeit, `gh run list --workflow <datei> --status success --limit 7 --json startedAt,updatedAt`. Wartet der Lauf noch auf einen Platz, das dazusagen.
- Lokaler Test, Merge-Reihe: Dauer des letzten gleichen Laufs, sonst Fortschritt (erledigt von gesamt).
- Agent: offene Schritte aus seinem letzten Stand und die Dauer ähnlicher Aufträge, als „geschätzt“ gekennzeichnet.
- Ohne Grundlage: „Dauer offen“ und warum. Nie eine Zahl erfinden.

Was auf dem PC läuft, steht in der Übergabe ans Nacht-Orchester als „läuft lokal, nicht anfassen“, damit niemand doppelt daran arbeitet. Läuft nichts mehr, steht genau das da, ohne Liste.

## Danach, bis alles still ist

Jeder eintreffende Bericht wird wie oben abgeschlossen, die Übergabe danach im selben Zug nachgeführt (wer nicht mehr läuft, fliegt aus „läuft noch“). Ist nichts mehr offen, läuft der Ende-Bericht (Schritt 6) noch einmal, in der Übergabe steht „nichts läuft mehr“ und im Chat ein Satz mit seinem Ergebnis. Kein Wecker, keine Schleife — die Berichte wecken von selbst.

## Geplantes Ende („ende 23 uhr“, Daniel 18.10.2026)

Nennt Daniel eine Uhrzeit, gilt bis dahin der normale Betrieb; um die Uhrzeit startet der Schnitt von selbst, ohne dass er „ende“ schreiben muss.

1. **Sofort:** Uhrzeit als ISO mit Offset in `~/.claude/ende-um.txt` (z. B. `2026-10-18T23:00:00+02:00`), Zeile in `stand.md`, Daniel einen Satz bestätigen. Läuft ein autonomer Modus mit späterem Ende, gewinnt die frühere Zeit.
2. **Bis dahin:** Das Hook-Modul `ende-termin.mjs` meldet an jeder Eingabe „[Ende geplant HH:MM (in N min) …]“ — kein Wecker über diese Zeit hinaus, der letzte `CronCreate`-Wecker fällt genau auf sie. Neue Agenten nur, wenn ihr Bericht realistisch vorher kommt; sonst gleich in die Übergabe.
3. **Ab der Uhrzeit** meldet das Modul „[Ende fällig …]“: Schnitt wie oben, dann `ende-um.txt` löschen. Ohne diesen Wecker endet der Turn und nichts passiert — der Wecker ist der Auslöser, nicht der Vorsatz.

- **Reste (Lehre 125, 17.11.2026):** Was in einem Übergabeordner liegt, bekommt im selben Zug einen Besitzer (auswerten, sichern oder löschen), auch wenn es älter als der Auftrag ist. Was die Sitzung überdauern soll, liegt unter `C:/code/ai/__assets/notes/<thema>/` mit Löschbedingung; das Scratchpad ist nur für Wegwerfbares. Zum Tagesende eine Zeile „Reste von heute“.
