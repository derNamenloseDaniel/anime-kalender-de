## Zweite Abarbeitung: 47 offene Aussagen der Wochenwache vom 12.12.2026 (N-301)

Zählbasis: `data/proposals/aussagen.json` am Stand `origin/zug` f0e4951bab, `erstGesehen` nach 04.12.2026 = 107 Aussagen, davon `offenOderUnklar` = 47 (die Zahl der Wochenwache vom 12.12.). Die 47 sind die 43 der Abarbeitung oben (Nummern 0–42, bereits entschieden und im Zweig) plus 4 neue Zeilen (Nummern 43–46) aus Artikel 1082936 (Anime2You, 11.12.2026), die der Lauf am 12.12. dazulegte. Der Leser hat keinen Erledigt-Marker; erledigte Zeilen zählen bis zum Ablauf der sieben Tage weiter.

Messung der Restzahl: `frischeDiscTvAuf` (Bestandsabgleich N-170) über alle gespeicherten Aussagen gegen `public/data/releases.json` gibt für dieselben 107 Aussagen noch 27 offene/unklare (statt 47). Das sind die 25 Zeilen der Tabelle oben, deren Bestandsweg der Abgleich nicht erkennt (Starts ohne Zuordnung, Zeilen ohne Folgenabgleich, Nicht-Animation), plus die beiden Cyborg-Zeilen unten. Neue Entscheidungen ergibt das nicht: jede der 27 steht oben oder unten mit Ergebnis und Beleg.

Artikel 1082936 am 12.12.2026 von `www.anime2you.de` gelesen (robots.txt ohne `Crawl-delay`, Sperre nur `/wp-admin/`, `/wp-includes/`, `/media/partner/`; ein einzelner Abruf). Der Artikel nennt für keinen der vier Titel eine Sprache (bei Disc-Tabellen üblich, deshalb `deutsch: unklar`).

| # | Aussage (Artikel) | Ergebnis | Beleg |
|---|---|---|---|
| 43 | Burst Angel, Komplettbox, 25.03.2027, Blu-ray (1082936) | bestätigt, im Bestand: der Abgleich zählt sie nicht mehr offen | `auto-a2y-109-disc-2027-03-25` (Quelle Artikel 1084173); Artikel 1082936: „alle 24 Episoden und die OVA Infinity“ |
| 45 | Petals of Reincarnation, Komplettbox, 25.03.2027 (1082936) | bestätigt, im Bestand | `auto-a2y-179950-disc-2027-03-25`; Artikel: „alle 13 Episoden“ |
| 46 | Snowball Earth, Komplettbox, 25.03.2027 (1082936) | bestätigt, im Bestand | `auto-a2y-196144-disc-2027-03-25`; Artikel: „alle 13 Episoden der ersten Staffel“ |
| 44 (und 25) | Cyborg 009: Call of Justice, Blu-ray-Premiere inklusive Film „009 Re:Cyborg“, 25.03.2027 (1082936, 1082972) | unklar, nicht angelegt | Der Bestand führt die Serie nur als drei Film-Titel (87481–87483, Folgen 1–12 aus drei Filmen); die Box umfasst alle drei Teile plus einen vierten Film. Welchem Titel die Disc gehörte, wäre geraten; der Artikel nennt keine Sprache. Der Termin steht damit nirgends im Bestand, ein Eintrag braucht erst einen Weg, eine Box mehreren Titeln zuzuordnen. |

Zusatzbefund zu den Nummern 38–40 der Tabelle oben: Der Leser ordnet „Sonic the Hedgehog“ (Artikel 1083096, Kinostart Teil 4) dem Titel 2263 („Sonic the Hedgehog: The Movie“, Anime-OVA von 1996) zu (`name-genau`). Der Artikel meint den Realfilm mit CGI-Figur; die Zuordnung ist falsch, ein Termin entsteht daraus nicht. Der Ausschlussweg `data/ausserhalb-umfang.yaml` führt „Sonic the Hedgehog“ und „Sonic the Hedgehog 2“ bereits mit Beleg; „Sonic the Hedgehog 3“ steht nicht auf `nicht-zugeordnet.json` und braucht keinen Eintrag.
