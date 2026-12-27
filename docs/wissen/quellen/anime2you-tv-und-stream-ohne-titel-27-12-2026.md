## Anime2You: TV- und Stream-Zeilen ohne Titel (27.12.2026, N155)

Die Übernahme ließ 17 richtig gelesene Zeilen für Fernsehen, Streaming und Kino ohne Termin (6 künftig), sieben weitere Zeilen zu zwei Silvester-Filmen hingen dahinter an der Uhrzeit-Sperre. Gelöst in `pipeline/lib/anime2you-uebernahme.ts`:

- **Film mit angehängtem Originalnamen** („Tränen der Erinnerung“, bei uns „Tränen der Erinnerung: Only Yesterday“): `pipeline/lib/anime2you-filmname.ts` leitet den Kurznamen ab, wenn der hintere Teil selbst ein Name des Films ist und kein anderer Titel so beginnt.
- **Filmnummer und Schreibweise** („Detektiv Conan Film 27: … Pentagram“): die Nummer fällt weg, doppelte Mitlaute zählen einfach. Selbstlaute und Ziffern bleiben, sonst wäre „II“ gleich „I“.
- **Staffel beim Streaming** („»Goblin Slayer« – Staffel 2“): `pipeline/lib/anime2you-stream-staffel.ts`, nur wenn die Folgenzahl der Zeile genau die des Titels ist.

Bewusst weiter ohne Termin:

- Eigene Zählung des Anbieters: Shaman King „Staffel 4“ (Folgen 49 bis 64), Berserk „Part 2“. Beide stehen von Hand im Kalender.
- Kurznamen, mit denen eine Reihe beginnt („DanMachi“, „Project Itoh“), und Kurznamen aus einem Wort.
- Titel, die nur in `public/data/ohne-synchro.json` stehen (Apothekerin-Film), und Titel außerhalb des Umfangs (`data/ausserhalb-umfang.yaml`).

**Fernsehserien** werden nie von selbst ein Termin: Der Artikel nennt den Takt, aber Pausen und Doppelfolgen stehen in anderen Artikeln. Seit tv.de gesperrt ist, fehlten sieben laufende Serien auf ProSieben MAXX und ProSieben FUN. Sie stehen jetzt in `data/curated/tv-2026.yaml`. Neue Serien mit Tag und Takt ohne Eintrag nennt die tägliche Prüfung `pipeline/check-tv-zeile-ohne-tag-bestand.ts` als Warnung (`pipeline/lib/anime2you-tv-serie.ts`).

Folgennummern und Uhrzeiten je Woche stehen im TV-Guide von Anime2You (Reihe „TV-Guide: Anime im deutschen Fernsehen“, montags).
