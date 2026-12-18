## „Alle Crunchyroll-Blöcke deutsch" gilt nicht für eine Staffel, die danach begann (27.09.2026)

„A Wild Last Boss Appeared!" Staffel 2 stand als „Auf Deutsch verfügbar" (Daniel: „die folge ist
nicht deutsch"). Unter der Kennung `GT00361955` kannte Crunchyroll beim Abruf am 21.09. nur
Staffel 1 (12/12 deutsch); `beurteile()` gab bei „alle Blöcke vollständig deutsch" jedem unserer
Einträge `dub: true`, auch der am 26.09. mit Untertiteln gestarteten Staffel 2.

Jetzt (`vollstaendigDeutsch()` in `pipeline/lib/crunchyroll-dub.ts`): kein Urteil für einen
Eintrag, dessen Synchro nur angekündigt ist (`ankuendigung.synchro`) oder der nach der Prüfung
beginnt (`ankuendigung.omuAb > geprueftAm`). Gemessen auf dem Bestand: 2 von 510 Urteilen fallen
weg — Last Boss Staffel 2 und Apothekerin Staffel 3, beide zu Recht.

**Verworfen:** Zuordnung über die Folgenzahl (Block ↔ Eintrag, Ketten, Rest 1:1). Crunchyroll zählt
zu oft anders (Iruma Staffel 4: 23 statt 24, Attack on Titan, Haikyu) — 74 echte Synchros hätten
ihr Urteil verloren. Zusicherungen: `check:cr-zuordnung`, „Last Boss: …".

**Der erste Fix griff im Bestandslauf nicht** (27.09.2026, am Morgen nachgemessen: Staffel 2 blieb
deutsch). Er las `title.ankuendigung` — das Feld hängt `mitAnkuendigung` aber erst beim Schreiben
von `titles.json` an, zur Zeit der Auswertung fehlt es. Die Zusicherungen setzten das Feld selbst
und waren deshalb grün. Jetzt liest die Regel `data/ankuendigungen.yaml` direkt, und eine
Zusicherung prüft den Titel **ohne** Feld. Allgemein: Eine Zusicherung baut den Titel so, wie ihn
der Bau an dieser Stelle kennt — nicht so, wie er am Ende in `titles.json` steht.
