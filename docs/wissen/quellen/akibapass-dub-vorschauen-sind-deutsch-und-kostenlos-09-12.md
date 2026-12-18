## Akibapass: Dub-Vorschauen sind deutsch und kostenlos (09.12.2026)

Anlass: Daniel (09.12.2026 14:35/14:36), Banana Fish: Akibapass stand „nur Folge 1“ unter „Weitere Anbieter“ (Sprache offen, Zugang Abo). Screenshot der Seite `www.akibapass.tv/exklusive-dub-previews/videos/banana-fish-s1e01-ein-idealer-tag-fur-bananenfische-de`: Titel „Banana Fish - S1E01 - Ein idealer Tag für Bananenfische (DE)“, darunter „Exklusive Dub-Previews – Jetzt kostenlos schauen!“, 22 min, ohne Login spielbar.

- **Ursache „offen“:** Die Vorschauseite hat keine Zeile „Sprache: … / Untertitel: …“; `spracheAusSeite` fand nichts (Befund 28.11.2026). Jetzt `spracheAusWeg` (`pipeline/lib/akibapass-sprache.ts`): bleibt die Seite offen, gilt eine Adresse unter `/exklusive-dub-previews/` mit `-de` am Ende oder „(DE)“ im `<title>`/`<h1>` als Deutsch (`shared/akibapass-vorschau.ts`). Der Bau wendet dieselbe Regel auf einen alten Befund „offen“ an, der nächste Sammlerlauf schreibt „de“.
- **Zugang:** `zugangsart()` setzt Akibapass an einer Vorschau-Adresse auf „kostenlos“, andere Akibapass-Adressen bleiben Abo.
- **Nur die eine Folge:** Ein Weg mit `nurFolge` bekommt `dubRanges` nur für diese Folge, nie 1 bis Folgenzahl des Titels. Titelweite Felder (Stream-Wege, Termin-Sprache „offen“ des Netflix-Termins) hebt er nicht: `istDeutschBelegt` liest nur `streams` desselben Anbieters.
- **Bestand 09.12.2026:** 1 Vorschauweg von 119 Akibapass-Wegen (Banana Fish 100388).
- **Nicht aus der Cloud lesbar:** `www.akibapass.tv` löst in der Cloud-Sitzung nicht auf (ENOTFOUND); Beleg ist Daniels Screenshot.
