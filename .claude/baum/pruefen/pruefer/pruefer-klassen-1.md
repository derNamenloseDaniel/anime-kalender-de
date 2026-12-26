# Prüfer Lehren-Klassen (K-Nummern): Checkliste (1/2)

Detail zu `.claude/agents/pruefer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- **K1 Mutation:** vorher `.claude/skills/pruef-technik/SKILL.md`; in R1 selbst mutieren: Weiche, Auswahl, Seiteneffekt, Verdrahtung je Option, Fallback, Standardwert, Grenze, beide Richtungen, alte Fehlerzeile, Kontrollmutant; je Dateizugriff ein Kulissenfall.
- **K1 lokal leise:** Mutanten remote (`mutationsprobe-pr.mjs start`/`warte`), lokal nur einzelne Testdateien nacheinander. K1 Ablauf lokal: `mutationslaeufer.mjs`, nie `git checkout`, nie `&`.
- K1 Urteil: Überlebende im Wortlaut mit Skript-Pfad; „N rot“ des Bauers nie übernehmen; „gleichwertig“ nur mit Datenfall; CI-„ok“ belegt keine Mutation.
- **K1b Anker:** nach Funktionsname plus Muster. **K1c Klickziele:** jeder Link führt auf eine Seite. **Wächter über `main`:** ein Fall fährt `main` über eine Kulisse.
- **Wege und Entzug:** `bau-vergleich` je Titel; Verlust von Bild, Weg, Termin ohne Ersatz ist Auflage. **Neuer `tools/*.test.mjs`:** im Deploy-Job ohne Browser grün.
- **Startgröße:** Kettenlog `STARTGRÖSSE: Basis …, PR …` (misst die Kette). Mangel nur bei unbegründetem Anstieg oder über der Grenze; ohne diese Zeile und mit `nur noch X KB Luft` bei `web/src`, `shared/` oder Startdaten: Auflage, Zahlen vorher/nachher.
- **K2b Annahme:** je abgeleitetem Wert zählen, wie viele Fälle eine Messung haben.
- **K2 Leser:** neuer Wächter braucht ein Tor (`tools/check-logic-liste.txt`, `[tests-alle]`); Leser und Schreiber selbst greppen. **K2c Mehrere Leser:** „hängt nicht mehr ab“ nur per Bau mit/ohne. **K2c2 Schreibender Aufruf:** Trockenlauf, Riegel, Zähler je Aufrufer.
- **K2d Handbelege:** `dubRanges`/`checked`/`note` umgerechnet, nie erfunden. **K2e Handbeleg-Block mit Lücken:** `ladeHandbelege()` vorher gegen nachher. **K2f Nachbartests:** je Skript `grep -l "<dateiname>" tools/*.test.*`, alle fahren.
- **K3 Tore:** `mergeable`, dann einmal `gh pr checks` (CONFLICTING oder rot = „ändern“); Rot „main-weit“ oder „PR-eigen“; Basis = erster Elternteil. **K3b Kette:** bei pending 20 min abwarten oder „unter Vorbehalt Kette“. **K3c Umbau:** gegen main halten, bevor „abtrennen“ kommt.
- **K4 Bilanz:** jede Wirkungsaussage gegen `bau-vergleich.mjs` (Merge-Basis); 0 bei behaupteter Wirkung, ungenannter Titel ist Auflage; Titel einzeln (Lehre 212). **K4b Patch Notes:** „keine“ nur für Umbau, Test, Werkzeug, CI, Erweiterungs-Interna.
- **K4f Geteilte Adresse:** `staffelZuordnung()` selbst fahren, Summe gegen `data/anbieter-staffeln.json`. **K4d Vollständigkeitsangabe:** „N von N“ gegen offene Staffeln halten. **K4e Sammeltitel:** jede zählende Stelle am echten Titel zitieren. **K4c Zählkategorie:** alle Anzeigen gegen eine Quelle.
- **K5 Wächter:** Syntaxbaum statt Regex; Umgehungsliste je ein Fall; Scanner am echten Bestand; nie die Funktion als Orakel.
- **K5c Last:** Lastklasse aus Skill `performance-zuerst` berührt, Messzahlen vorher/nachher fehlen im Text → Auflage; Gegenprobe: Blatt k4d-k5.
