## Anime2You: Prime-Link auf einen Kanal (24.12.2026, Issue 8047)

„Stream: RTL+, Prime Video“ mit Link auf `amazon.de/gp/video/channel/…` meint den RTL+-Kanal bei Prime, nicht das Prime-Abo (Artikel 1077491: Heidi, Wickie, Biene Maja).

- `pipeline/lib/anime2you-prime-kanal.ts` liest beim Abruf die Stream-Zeile unter der Titel-Überschrift aus dem HTML; die Links stehen nicht im Artikeltext.
- Ein Anbieter daneben = dessen Kanal am Prime-Vorschlag (`kanal`); keiner, mehrere, unbekannt oder Link im Fließtext: Warnung im Lauf, kein Kanal.
- Der Termin mit Kanal übernimmt keine Kaufseite ohne diesen Kanal, die Prüfliste öffnet dann nichts.
- Altbestand: nur 1077491 nachgetragen. Von 28 Artikeln mit Prime-Lesungen hatten 3 Kanal-Links, die zwei anderen (1086302, 1088709) nur im Fließtext.
