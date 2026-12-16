# Ansatzvergleich: erst den besten Weg finden, dann bauen

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: vor jedem Ansatz, der gebaut werden soll (14.10.2026).*

## Ansatzvergleich: erst den besten Weg finden, dann bauen (14.10.2026)

Daniel: „unabhängig von kontingent, das muss allgemein formuliert werden und gilt für jede
architektur, code planung". Anlass: Das Einspielen der Titelzeile lief als SQL in der Datenbank
und las 9,1 Mio. Zeilen (Limit 5 Mio./Tag). Der richtige Weg — einmal exportieren, lokal bauen,
nur Ergebnisse einfügen — kam von Daniel, nicht aus meiner Planung. Ich hatte den ersten Ansatz
gebaut, der funktionierte, und seine Kosten geschätzt statt gemessen.

**Gilt für jede nicht-triviale Planung** (Architektur, Datenfluss, Umbau, Migration, Lauf,
Algorithmus), nicht nur bei Kontingenten. Pflichtabschnitt „Ansätze“ in Plan, Bericht und PR:

1. **Untergrenze:** der einfachste denkbare Weg zum Ziel, ohne Rücksicht auf den Bestand — für
   Daten etwa „Bestand einmal lesen, Ergebnis einmal schreiben“, für Code „wie wenige Zeilen,
   welche vorhandene Funktion“. Prüffrage: Was würde jemand bauen, der den bisherigen Code nie
   gesehen hat?
2. **Mindestens zwei Ansätze**, jeder erprobt und gemessen (Laufzeit, gelesene/geschriebene
   Zeilen, Abrufe, Zeilen Code, Fehlerfälle) in Produktionsgröße, nicht geschätzt. Der
   naheliegende Ansatz ist einer davon, nie beide.
3. **Abstand zur Untergrenze:** Liegt der gewählte Ansatz deutlich darüber (Faustregel: mehr als
   das Dreifache an Kosten oder Umfang), steht die Begründung daneben.
4. **Gegenentwurf bei tragenden Aufgaben** (Tier careful, Datenmodell, Schnittstellen, alles
   schwer Umkehrbare): Vor dem Bauauftrag entwirft ein unabhängiger Agent einen Weg, dem nur das
   Ziel und die Randbedingungen gesagt werden, nicht mein Plan. Weicht er ab, wird beides
   gemessen.
5. **Probelauf:** Vor jedem vollen Lauf an echten Daten oder Diensten eine Stichprobe, deren
   Kosten hochgerechnet werden; erst wenn die Hochrechnung passt, der volle Lauf.
   **Ein Probelauf mit Kontingent (D1, API-Limit) ist dreifach gesichert** (15.10.2026: Netflix-
   Probelauf las in 10 Minuten 2,5 Mio. D1-Zeilen, eine Altzeilen-Prüfung ohne Index, ~50.000 je
   Anfrage; der Messlauf vorher kannte den neuen Codeweg nicht):
   a) **Jeder Codeweg, den der Probelauf berührt, ist vorher lokal in Produktionsgröße gemessen**
      — mit genau dem Schalter, der live gilt (`TITELZEILE_PLATTFORMEN` …), und mit jedem Fall:
      neu, unverändert, geändert, ohne Altbestand. Ein Messwerkzeug, das den Schalter nicht setzt,
      misst den alten Weg.
   b) **Harter Riegel im Dienst, nicht im Kopf:** eine Grenze je Anfrage, die bei Überschreitung
      sofort sperrt (Worker antwortet 429, Erweiterung hält an) — der Tagesdeckel allein greift
      erst nach dem Schaden.
   c) **Erster Messpunkt nach einem Titel, nicht nach zehn Minuten:** Daniel startet, ich messe
      nach dem ersten Titel (`d1 insights`, Top-Abfrage nach Lesezeilen), erst dann läuft er weiter.
   d) **Freigabe erst, wenn jede Top-Abfrage im Messfenster erklärt ist.** Teure Abfragen, die neu
      oder ungeklärt im Fenster auftauchen, rechne ich dem Probelauf zu, bis das Gegenteil belegt
      ist, und nicht der „Grundlast“. Am 15.10.2026 zeigte der Prime-Test `offenePruefungen` mit
      25.600 Zeilen je Aufruf. Ich ordnete das als Grundlast mit unbekanntem Aufrufer ein und gab
      frei. In Wahrheit rief die Prime-Erweiterung es bei jedem Seitenaufruf auf: 2,7 Mio. in einer Stunde.
6. **Prüfer:** Fehlt der Abschnitt, fehlt die Untergrenze oder ist eine Zahl geschätzt statt
   gemessen, lautet das Urteil „ändern“.

Trivial (kein Ansatzvergleich) ist nur, wofür es offensichtlich genau einen sinnvollen Weg gibt:
ein Tippfehler, eine Beschriftung, ein Datenpunkt.
