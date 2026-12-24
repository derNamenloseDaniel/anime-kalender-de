## Prime nennt den Tag jeder Folge (24.12.2026)

Anlass: DD-52 zählte 100 vergangene Termine mit „≈“ oder „offen“, 77 davon aus acht Wochenserien. Bei Prime steht der Erscheinungstag je Folge auf der Staffelseite, die Erweiterung meldet ihn seit August mit, der Bau warf ihn weg. „Die sieben Ritter des Königreichs der Marronniers“ zeigte deshalb am 19.12. Folge 12, erschienen ist Folge 11: Am 12.12. fiel eine Woche aus.

- **Aufnahme:** `pipeline/fetch-rohfolgen.ts` ruft `merkeFolgentage` (`pipeline/lib/prime-folgentage.ts`) auf. Je Staffelseite gilt die jüngste Meldung, nur Folgen mit Deutsch, nur Staffeln mit einer Folge aus den letzten 120 Tagen.
- **Übernahme:** `setzeFolgentage` trägt die Tage vor dem Ausrollen der Termine als beobachtet ein (`pipeline/bau/10-termine.ts`). Automatische Termine tragen dort noch keine eigene Adresse, die kommt erst beim Schreiben (`13-1-termin-adressen.ts`); für sie zählt die Adresse des Weges (`adresseDesWegs`). Ohne das fehlte Reborn as a Space Mercenary (Prüferbefund zu PR 8020).
- **Abstand:** Amazon nennt den Tag in Japan. Eine Folge um 17:00 MESZ steht dort mit dem Folgetag, eine um 16:30 mit demselben. Erlaubt ist deshalb ein gleichbleibender Abstand von 0 oder 1 Tag zum belegten Start. Jeder andere Abstand heißt: Die deutsche Fassung folgt einem anderen Plan, nichts wird übernommen.
- **Wirkung am 24.12.:** 5 Serien, 38 vergangene Folgen ohne „≈“.
- **Grenze:** Kommt der deutsche Ton einzelner Folgen später nach, nennt die Seite trotzdem den ersten Tag. Netflix und Disney+ nennen keinen Tag je Folge.
