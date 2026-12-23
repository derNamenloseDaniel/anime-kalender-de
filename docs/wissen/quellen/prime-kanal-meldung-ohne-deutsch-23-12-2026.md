## Prime-Kanal: Magazin und JustWatch belegen den Ton nicht (23.12.2026)

Anlass: DRAMAtical Murder (20677) stand ab 21.12. als deutsch bei Prime (Aniverse) im Kalender. Anime2You (1088372, „Sprache: Deutsch, Japanisch (UT)“) und JustWatch (Aniverse- und Crunchyroll-Kanal, je `audio: [de, ja]`) nannten Deutsch, die Prime-Seite nennt bei allen 12 Folgen nur 日本語. Gemerkt hat es ein Besucher beim Ansehen.

**Drei Lücken:**

- **Bestätigung:** JustWatch hätte „≈“ entfernt. Bei Prime zählt nur die Messung genau der Seite seit dem Starttag (`pipeline/lib/faellig-bestaetigung.ts`, PR 7915).
- **Prüfliste:** Sie nahm nur Titel mit Prime-Weg; ein Titel mit bloßem Termin fehlte (`tools/prime-faellig.mjs`, PR 7918).
- **Meldung ohne Wirkung:** „Kein Deutsch“ an einem Kanal-Titel schreibt `kanalMessung: nein`, kein Urteil. Der Termin blieb deutsch. Jetzt (`pipeline/bau/kanal-nein-nach-start.ts`): Aniverse-Termin widerlegt, bei Crunchyroll und ADN „Synchro offen“.

**Warum Aniverse anders:** Die Seite nennt Deutsch auch ohne Abo. Handbelege vom 23.12. mit Aniverse unter „Abos“ und ohne weiteren Kanal: 290 Seiten mit Deutsch, 8 ohne, davon 1 im Widerspruch zu JustWatch (Higurashi Kai, mit zweiter Quelle). Crunchyroll-Seiten ohne Deutsch: 37 von 211.

**Grenze:** Das Nein gilt nur, wenn die gemeldete Seite den Kanal des Termins nennt („Abos: aniversede“) und keine andere Prime-Seite des Titels Deutsch zeigt. Yandere Dark Elf (180829) wäre sonst zu Unrecht gefallen: ADN-Seite nur Japanisch, Aniverse-Seite deutsch.
