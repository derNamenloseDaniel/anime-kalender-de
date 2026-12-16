# Was Daniel prüfen soll, wird vorher selbst geprüft — Format eines Prüfauftrags

Teil 3 von 3 des Skills `selbst-testen-vor-der-bitte`; Einstieg: [SKILL.md](SKILL.md).

## Format eines Prüfauftrags (Daniel, 05.10.2026)

Anlass: Prüfaufträge kamen als Fließtext, mal ohne Link, mal mit Link auf die Startseite, mal ohne zu sagen, woran „stimmt" zu erkennen ist.
Daniel soll **testen, nicht suchen** — angenehm, schnell, einfach. Jeder Auftrag hat dieses Muster:

```
**Prüfen: <Gegenstand in drei bis sechs Wörtern>**
1. [Ziel-Beschriftung](https://… geprüfte Adresse)
   Vorher: <was zu sehen war>
   Erwartet: <was jetzt dort steht — wörtlich, mit Ort auf der Seite>
   Falsch, wenn: <woran er einen Fehler erkennt>
2. …
Antwort reicht: „ok" oder die Nummer, die nicht stimmt.
```

- **Ein Link je Punkt, der den Zustand mitbringt:** Titel (`#/datenbank?t=<ak>`), Ansicht (`#/news`), Suche (`?q=…`), Filter, Datum (`d=`). Nie die Startseite mit der Bitte „such dann …".
  Die Adresse stammt aus einer Werkzeugausgabe (`curl` → 200) und die Kennung aus den ausgelieferten Daten, nicht aus dem Kopf.
  **`ak` ist nicht das `id`-Feld in `titles.json`** (das ist die AniList-ID und öffnet „keine Metadaten“): ak = erstes Feld je Eintrag in `data/kennungen.json` → `titel`. Am sichersten `https://anime-kalender.de/t/<ak>/` — `curl -s … | grep -o '<title>[^<]*'` muss den Titelnamen zeigen, ein Hash-Link lässt sich per curl nicht prüfen (16.10.2026, zwei tote Links in einer Prüfliste).
- **Reihenfolge spart Klicks:** erst alles auf einer Seite, dann die nächste; Punkte, die Zustand brauchen (angemeldet, Favorit gesetzt, Handy-Breite), sagen es in der ersten Zeile des Punkts.
- **Nur Live-Zustand:** Läuft Bau oder Deploy noch, steht der Auftrag als 📅-Zeile in `stand.md` („ab ca. 14:25 Uhr"), nicht im Text (Merkzettel `feedback-pruefauftrag-vorher-nachher`).
- **Erweiterung: erst wenn der Hauptordner sie hat, mit genauer Nummer (E168, 16.12.2026).** Chrome lädt die Erweiterung aus `C:\code\ai\anime-kalender-de\extension`; „auf main“ heißt nicht „dort“. Die Jetzt-Zeile entsteht erst nach `git pull --ff-only` im Hauptordner, und die Anleitung nennt die Version wörtlich aus dessen `extension/manifest.json` („danach steht dort **4.32.271**“), nie „über X“. Vorher steht der Auftrag nur als 📅-Zeile, nicht unter „Jetzt“. Anlass: E168 stand ab 15:58 unter „Jetzt“ mit „über 4.32.270“, der Fix kam erst 17:20:50 in den Hauptordner; Daniel testete 17:20:25 die alte Fassung.
- **Was ich selbst prüfen kann, prüfe ich vorher** und nenne es kurz („Ich habe … live gemessen"), damit seine Prüfung nur das enthält, was nur er sehen kann (Gefühl, Lesbarkeit, Inhalt).
- **Mehrere Aufträge in einer Antwort:** eine nummerierte Liste, nicht Absätze; Entscheidungen (🙋) und Prüfungen (📅) bleiben in `stand.md` getrennt.
