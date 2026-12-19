## Fenster mit Verlaufseintrag: Zurück nur über die Marke (23.11.2026)

`useVerlaufEintrag` (Filterfenster, Cover groß) markiert den Eintrag vor dem Fenster (`vorFenster`); nur ein Zurück dorthin schließt. Die alte Prüfung „Eintrag weg und Adresse gleich“ schloss das Filterfenster in der Datenbank beim dritten Klick auf einen Chip (kw → xkw → ohne: die Adresse kehrt zum Wert beim Öffnen zurück). Wächter: `pipeline/check-verlauf-eintrag.ts` (Verlaufsspeicher wie im Browser, Hash-Wechsel feuert popstate). Neues Fenster mit Verlaufseintrag nimmt den Hook, keine eigene popstate-Logik.
