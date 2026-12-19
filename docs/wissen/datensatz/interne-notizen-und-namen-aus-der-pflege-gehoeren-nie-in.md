## Interne Notizen und Namen aus der Pflege gehören nie in `public/data` (26.10.2026)

Anlass: Das Panel von „Dragon Ball Super: Beerus“ zeigte die Notiz des Eintrags (`note`) wörtlich, samt „laut Daniels Sichtung“. `note`, `timeSighting.source` und die daraus abgeleitete `hinweis` einer „angekündigt“-Meldung sind Arbeitsnotizen, keine Besucher-Auskunft. Seitdem schreibt der Bau `releases.json` ohne `note` (`pipeline/lib/release-ohne-notiz.ts`), eine Meldung „angekündigt“ trägt keinen `hinweis` mehr, und die Sichtung nennt als Quelle „eigene Sichtung“. `check-interne-angaben-bestand.ts` (`check:bestand`) prüft jedes Textfeld unter `public/data` auf den Betreibernamen; ausgenommen sind nur die Namensfelder in `lib/interne-angaben.ts` (Sprecher, Figur, Titel, Synopse, Folgentitel) — ein neues Namensfeld dort eintragen, nie eine Wortliste lockern.

Lehre: Der Wächter sperrt das Feld `note` in `releases.json`, `woche.json` und `woche-kacheln.json` selbst, nicht nur den Namen darin (Prüfer, 26.10.2026). Eine Feldliste der Ausnahmen statt einer Wortliste. Prüfer und Prüfkette ließen den Text durch, weil sie nur Inhalt und Belege eines Eintrags prüften, nie, wohin Freitext aus `data/curated` veröffentlicht wird; `note` war als Panel-Hinweis eingeführt worden (Folge-12-Notiz) und wuchs zu einem Ablageort für Recherchestand. Wer ein Freitextfeld aus der Pflege veröffentlicht, nennt im PR, wer es liest.

Das löst die Regeln „`note` bleibt für Besucher“ (13.09.2026) und „Eine Notiz nennt nur, was der Bildschirm nicht sagt“ (13.10.2026) ab: `note` ist ausnahmslos intern, die beiden Abschnitte oben gelten für das, was das Besucherfeld `hinweis` tragen darf (seit 05.11.2026, Abschnitt unten).

Folge: Notizen mit Besucherwert (z. B. „Erhielt in Deutschland keine FSK-Freigabe“, „Eine deutsche Synchronfassung ist nicht geplant“) erscheinen nicht mehr; sie brauchen ein eigenes, bewusst veröffentlichtes Feld.

### Besucherhinweis `hinweis` am Termin (05.11.2026)

`hinweis` (Pflege-YAML und `Release.hinweis`) ist das bewusst veröffentlichte Feld: ein kurzer Satz, den das Panel im Kasten (bei Kinostarts im Banner) und die Teilen-Seite zeigen. `note` bleibt intern. Auch der Bau setzt `hinweis` (Termin aus einer Meldung ohne Sprachangabe, `meldungen.ts`). Wächter: `check-folge-zwoelf-hinweis-bestand.ts` (`check:bestand`) verlangt Text und keine Person der Pflege im kuratierten `hinweis`, `check-interne-angaben-bestand.ts` prüft das Ausgelieferte. `hinweis` steht nicht in `woche-kacheln.json` (Abzugsliste), nur in `releases.json`.
