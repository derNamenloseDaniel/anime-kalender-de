# Bereiche (Rotation) und Ablauf je Termin

*Teil des Skills `prueftisch` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: am Termin selbst.*

## Bereiche (Rotation)

| Bereich | Messgröße (gemessen, nicht geschätzt) |
|---|---|
| Daniel-Funde | Was hat Daniel in 7 Tagen gemeldet, das ein Mechanismus hätte fangen können? |
| Durchlaufzeit | Auftrag → live, PR → Merge, CI-Dauer, Deploy-Dauer (Median, p90) |
| Prüfung | Prüfer-Runden je PR, Befunde, die erst Runde 2+ fand, Mutationen, die überleben |
| Delegation | Agenten-Leerlauf, Doppelarbeit, Berichte ohne Beleg, Tokens je Ergebnis |
| Priorisierung | Wie lange lagen Top-Prios ohne Agenten? Was lag in „Als Nächstes“ > 3 Tage? |
| Code | `check:umfang`, Dateien > 800 / Funktionen > 80 Zeilen, tote Pfade, doppelte Helfer |
| Daten | Unzuordenbares, Lücken, Widersprüche je Quelle — Trend gegen Vorwoche |
| Tooling & Läufe | rote/abgebrochene Läufe, Flakes, Kontingente (D1, API) |
| Ressourcen & Last-Ort | Last auf Daniels PC je Agent (`prozess-inventur/inventur.mjs --alle`: Node-RAM/CPU), was davon in Actions laufen könnte, Tokens je Auftrag, Actions-Dauer |
| Skills & Regeln | Widersprüche, Doppelungen, Veraltetes, Regeln ohne Wächter, Lücken in `lehren.md` (Tage mit Daniel-Fund ohne Lehre) |
| Oberfläche, Mobil & Erweiterung | Trefferprobe (`elementFromPoint`) aller sichtbaren Links/Knöpfe, Überlappung, Lesbarkeit bei 360 px und beiden Themen, Stiländerung der Gastseite durch die Erweiterung |

**Prüfungslücke Gegenprobe (26.11.2026, PR 5101):** Eine Gegenprobe gilt erst, wenn ihr Fall nachweislich den geprüften Zweig erreicht (Fixture traf die neue Bedingung nicht, Test grün ohne Prüfwert); Bauer und Prüfer setzen je neuer Bedingung einen Mutanten und zeigen ihn rot (Skill `pruef-technik`).

**Dichte (ab 16.10.2026):** Funde wiederholen sich binnen 4 Tagen, eine Runde über 10 Bereiche
dauert 10 — darum täglich **zwei** Termine: der älteste Bereich der Rotation **und** die Klasse mit
den meisten Daniel-Funden ohne Wächter. Ausgangswert Daniel-Funde 09.–16.10.: **59** (Oberfläche 21,
Daten 18, Workflow/CI 12, Rest 8); Wochenzahl im Protokoll fortschreiben. Zählquelle (seit 01.12.2026):
`node C:/code/ai/__assets/tools/daniel-funde-zaehlen.mjs <von> <bis> <ausgabe.txt>` liefert die echten Nachrichten
ohne Kompaktier-Zusammenfassungen (sonst 3 von 4 Zeilen); Fund/Wunsch/Frage trennt der Analyst von Hand.

## Ablauf je Termin

1. Analyst misst die Messgröße, vergleicht mit dem letzten Bericht desselben Bereichs, nennt die
   drei größten Schwachstellen mit Beleg und je einen Vorschlag samt Untergrenze.
2. Ich entscheide selbst (Rahmen: Regel „Selbstständig aufs Projektziel hinarbeiten“) und setze
   um — Bauer-Auftrag, Skill- oder Regel-Schärfung; nur Geld, Außenwirkung, schwer Umkehrbares
   oder eine Umkehr einer Daniel-Entscheidung kommen als F-Zeile nach `stand.md`.
3. Jede Umsetzung wird mehrstufig beobachtet (sofort, ~5 Fälle, Tag, Woche).
4. Eine Zeile ins Protokoll unten: Datum, Bereich, Befund, Maßnahme.
5. Vorschlags-Ledger (seit 01.11.2026, PR 2611): im Hauptordner von anime-kalender-de
   `node tools/vorschlags-ledger.mjs` laufen lassen; neue Zeilen in
   `daniel-zum-abarbeiten/listen/vorschlaege-offen.md` je Zeile mit „verankern“ (Lehre an der
   passenden Stelle) oder „verwerfen“ (Grund) abschließen. Stichwortabgleich ist grob; Schwelle
   70 % am 08.11. gegen echte Treffer nachmessen.
