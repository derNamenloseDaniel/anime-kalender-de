# Eine Korrektur gilt der Regel, nicht dem Einzelfall — § 4c Fehlermeldung als Befund, § 4d Wohin, § 5 Fallstricke

Teil 3 von 4 des Skills `korrektur-schaerft-die-regel`; Einstieg: [SKILL.md](SKILL.md).

## 4c · Daniels Fehlermeldung ist ein Befund über eine Lücke, nicht ein Symptom

**Datenkorrektur zuerst allein (09.11.2026, Yaiba PR 3298):** Meldet Daniel einen falschen oder fehlenden Eintrag, geht die Datenkorrektur (`data/curated/…`) als eigener kleiner PR sofort raus; Wächter, Klasse und Tests folgen als zweiter PR (Ziel live unter 5 min; 3298 brauchte 47 min).

Daniel, 16.10.2026: Gemeldete Fehler und Feedback müssen richtig erkannt und analysiert werden.
Es reicht nicht, das Symptom zu beheben. Die echte Ursache wird gefunden, die Lücke dauerhaft
geschlossen und dieselbe Fehlerart künftig verhindert. Anlass waren an einem Vormittag:
pünktliche Folgen auf der Verpasst-Liste, ein Panel, das „Sprache offen“ zeigt, während die
Erweiterung „beantwortet“ meldet, ein Link-Pfeil ohne Link und ähnliche Titel ohne Bezug.

Jede Meldung durchläuft fünf Stufen. Jede steht im Auftrag an den Bauer und im Bericht:

1. **Ursache:** Was ist kaputt, und warum konnte es entstehen? Die Antwort nennt die Stelle und
   die fehlende Regel, Prüfung oder Annahme. „Feld X fehlt“ ist das Symptom. Die Ursache ist
   „zwei Stellen entscheiden dieselbe Frage nach verschiedenen Regeln“.
2. **Klasse:** Wie viele andere Fälle hat dieselbe Ursache? Gemessen wird am ganzen Datensatz
   bzw. an allen Komponenten, nicht nur an Daniels Beispiel. Die Zahl steht im Bericht.
3. **Dauerhaft schließen:** Die Ursache wird behoben, nicht der Einzelfall. Eine Regel bekommt
   genau eine Quelle. Eine Handkorrektur ist nur zusätzlich erlaubt, nie an Stelle des Fixes.
4. **Wächter und Lehre:** Ein Test oder Check macht die ganze Fehlerart rot (mit Mutationsprobe
   belegt). Dazu gehört eine Zeile in `berichte/lehren.md` und in dem Dokument, das die Lücke
   zugelassen hat, also Agentenvorlage, Skill oder Projektregel.
5. **Warum ist es durchgerutscht?** Daniel, 16.10.2026: Es hätte dem Prüfer auffallen müssen.
   Für den PR, der den Fehler eingeführt hat (`git log -S`/`git blame`), wird geklärt: Hat der
   Prüfer-Agent oder der CI-Prüfer die Stelle gesehen? Hätte eine vorhandene Prüfung anschlagen
   müssen? Die Antwort schärft `.claude/agents/pruefer.md`, die CI-Prüfervorgabe oder die
   Prüfkette, damit dieselbe Fehlerart beim nächsten PR auffällt.

Erst wenn alle fünf Stufen erfüllt sind, gilt die Meldung als erledigt. Der Prüfer prüft alle
fünf. Fehlt Stufe 4 oder 5, lautet sein Urteil „ändern“.

## 4d · Wohin eine neue Lehre kommt (18.10.2026)

Erste zutreffende Stufe gilt: (1) Erzwingt schon ein Hook/Check/Test die Handlung? Nicht aufnehmen, im Commit den Erzwinger nennen; ab dem zweiten Verstoß wird er gebaut, nicht der Satz geschärft. (2) Nur eine Datei, ein PR, eine Werkzeug-Eigenheit oder ein Plattformfeld? Nicht in `bauer.md`/`pruefer.md`: Werkzeug nach `ai_agent_tools.md`, Datenregel nach `docs/wissen/<thema>.md`. (3) Passt sie in Klasse K1–K12? Klassenzeile umformulieren (Halbsatz, keine PR-Nummer, keine Datumsklammer; Anlass nur ins Archiv), erst zusammenlegen, dann ergänzen. (4) Nur Dirigent/Auftrag/Prozess? Eine Zeile in `lehren.md` mit konkretem Ort in „Verankert“, sonst nicht. (5) Keine Klasse, aber zweiter unabhängiger Fall? Neue Klasse (max. 14). (6) Erster Fall ohne Klasse: nur „Kandidaten“ in `lehren.md`, nach 14 Tagen ohne zweiten Fall streichen. Obergrenzen: `lehren.md` ≤ 8 KB, Lehren-Block in `bauer.md` ≤ 9,5 KB, in `pruefer.md` ≤ 8,5 KB (Ist-Stand 18.10.2026, dürfen nur sinken; wer eine Zeile ergänzt, legt vorher zusammen). Begründung: `daniel-zum-abarbeiten/berichte/2026-10/lehren-qualitaet-2026-10-18.md`, Abschnitt 5.

## 5 · Fallstricke

- **Nur den Einzelfall beheben.** Der häufigste Fehler. Die Antwort stimmt dann, das
  Dokument nicht — und beim nächsten Mal steht derselbe Fehler wieder da.
- **Die Regel an zwei Stellen schreiben.** Zwei Fassungen derselben Regel laufen
  garantiert auseinander (real passiert mit der Footer-Regel, 08.08.2026). Die Regel
  in `.claude/rules/` bekommt einen Auslöser von ein, zwei Sätzen; der ganze Inhalt
  lebt im Skill.
- **Vorher fragen, ob geschärft werden soll.** Wird nicht gefragt — siehe oben.
- **Aufschieben.** Dieselbe Antwort, nicht „beim nächsten Aufräumen".
- **Die Schärfung verschweigen.** In der Antwort gehört ein Satz dazu, was geändert
  wurde. Sonst weiß Daniel nicht, ob seine Korrektur angekommen ist, und meldet sie
  vorsichtshalber noch einmal.

---
