## ADN: Die Staffel kommt aus der Folge, nicht aus dem Slug (25.12.2026)

Anlass: Dan Da Dan Staffel 2 (185660) führte bei ADN auf `?s=1`.

ADN führt beide Staffeln der Serie 1160 mit `season` „1“ und „2“, aber derselben Staffelkennung `dandadan_tv` (`reference` ohne Nummer). `staffelBloecke` (`pipeline/lib/adn.ts`) schneidet nach der Kennung, also entsteht ein Block über 24 Folgen mit der Staffel der ersten Folge. `ordneBloeckeZuStaffeln` teilt ihn richtig auf zwei Titel, Slug und Erklärung nannten aber für beide Staffel 1.

- **Weg:** `staffelnAusAdnSlugs` (`pipeline/bau/09-5-2-adn-adressen.ts`) nimmt die Staffel der verlinkten Folge aus `data/adn-raw` (`staffelDerFolge`), der Slug ist nur noch Rückfall.
- **Erklärung am Termin:** `adnHinweis` nennt die Staffel der Folgen des Abschnitts.
- **Der Slug bleibt** (`adn-1160-s1-20241003-185660`): Er ist eine Adresse und Teil des News-Schlüssels, ein neuer ergäbe eine falsche Neuigkeit.
- **Nicht nach Staffel und Kennung schneiden:** Dragon Ball Super (Arc 1 bis 5), Eyeshield 21, Yu-Gi-Oh!, Babar, The Garfield Show und One Piece führen ebenfalls eine Kennung über mehrere „Staffeln“; Arc 1 (18 Folgen) passte dann ungefähr auf Dragon Ball Daima (20).

Gezählt am Bestand vom 25.12.2026 (07:28 UTC): 301 ADN-Wege und -Termine an 176 Titeln gegen `data/adn-raw`; nur dieser eine Weg nannte eine andere Staffel als seine Folgen. Ohne Staffel in der Adresse, obwohl ADN mehrere führt: JoJo (14719, 20474), Durarara!! (6746), Terra Formars (20629), Fire Force (105310, 114236) und Dorohedoro (105228, 173172).

Prüfung: `pipeline/check-adn-staffel-aus-folge.ts`.
