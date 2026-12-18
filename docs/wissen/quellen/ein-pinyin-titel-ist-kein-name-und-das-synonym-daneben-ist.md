## Ein Pinyin-Titel ist kein Name — und das Synonym daneben ist einer

AniLists `romaji` ist bei japanischen Werken die etablierte Umschrift; „Shingeki
no Kyojin" sucht auch hier jemand so. Bei chinesischen und koreanischen
Produktionen ist es eine Umschrift, die niemand kennt: „Guimi Zhi Zhu: Wu Mian
Ren Pian" (Daniel, 12.09.2026: „wu mian ren pian ist weiterhin chinesisch").

Fehlt dort der englische Name, führt AniList ihn oft unter **`synonyms`** — für
diesen Titel „Lord of the Mysteries 2". Der Katalogabruf holt `synonyms` und
`countryOfOrigin` seit dem 12.09.2026 mit; `bestesSynonym()` nimmt davon den
längsten rein lateinischen Eintrag, und nur bei `countryOfOrigin` ≠ JP.

Drei Riegel, jeder mit belegtem Fall aus derselben Liste: **nur ASCII-Latein**
(sonst gewinnt „Chúa Tể Huyền Bí"), **mindestens sechs Zeichen** (sonst „LOTM"),
und **Kleinbuchstaben müssen vorkommen** (ein reines Versalienkürzel ist kein
Name). Was übrig bleibt, ist ein Vorschlag für `titleEn` — nie für `titleDe`:
Ein englischer Name ist keine deutsche Fassung, und genau dort verläuft die
Trennlinie dieses Projekts.

**Die allgemeine Form:** Ein Feld, das für die halbe Welt die richtige Antwort
ist, ist deshalb noch keine Antwort für die andere Hälfte. Die Frage ist nicht
„ist das Feld gefüllt", sondern „beantwortet es hier die Frage".
