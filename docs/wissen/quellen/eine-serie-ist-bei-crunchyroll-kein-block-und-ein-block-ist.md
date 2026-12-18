## Eine Serie ist bei Crunchyroll kein Block — und ein Block ist kein Beleg über die Serie

Am 25.08.2026 fehlte im Kalender jeder Crunchyroll-Verweis für **Detektiv Conan**, obwohl die
Serie dort auf Deutsch läuft. Daniel: „crunchyroll hat die titel, prime hat sie auch mit
crunchy abo, unser crunchy lauf hätte alle finden müssen." Sein Stand, von Hand geprüft:
**Folgen 1–254 und 334–483 auf Deutsch, dazu drei Specials und 1–182 als HD-Remaster.**

Die Kette, die dazu geführt hat, ist vollständig nachgemessen:

1. aniSearch liefert die richtige Adresse: `crunchyroll.com/detektiv-conan`.
2. Im Titel steckte aber schon ein Crunchyroll-Verweis — `crunchyroll.com/de/**case-closed**`,
   der **englische** Titel. Weil je Anbieter nur ein Verweis übernommen wird, verdrängte er den
   deutschen.
3. Der Lauf las zu `case-closed` die Serienkennung `G6JQVM3ER`, fand dort **eine** Staffel mit
   33 Folgen und `ja-JP`, und schrieb `deutschImAngebot: false`.
4. Weil der Befund `katalog: 'de'` trug, wurde daraus ein `dub: false` — und der Filter „ohne
   deutsche Synchro" entfernte den letzten Crunchyroll-Verweis der Serie.

Am Ende blieb eine Prime-**Suchadresse** übrig. Genau das sah Daniel.

**Der Fehler steckt in Schritt 3, und er ist kein Einzelfall.** Eine Serienkennung bei
Crunchyroll bezeichnet einen **Block**, nicht das Werk: Der ältere CMS-Pfad legt je Tonspur
und je Ausgabe eine eigene Staffel an, und bei langen Serien liegen die deutschen Folgen unter
einer anderen Kennung als die japanischen. „33 Folgen, kein Deutsch" ist deshalb eine wahre
Aussage über `G6JQVM3ER` und eine falsche über Detektiv Conan.

**Daraus folgt (Daniel, 25.08.2026): „der lauf muss jede folge individuell prüfen."** Solange
die Einheit der Prüfung die Staffel oder gar die Serie ist, entscheidet die Auswahl des Blocks
über das Ergebnis — und die Auswahl trifft eine Adresse, die aus einer fremden Datenbank
stammt. Je Folge geprüft, ist der Befund unabhängig davon, welchen Block man erwischt hat.

**Und Prime zählt anders als Prime.** Im selben Zug gemessen (Daniels Bildschirmabzug vom
25.08.2026, `primevideo.com/detail/0QH1CWNXTTK6IXP1G4H5B8M7W9`): In **einer** Staffelansicht
stehen nebeneinander

| Nummer | Titel | Datum |
|---|---|---|
| 149 | Besucht doch mal die Heimat des Steinzeitmenschen | 25. Juli 2026 |
| 150 | Wer ist das Ziel? | 1. Aug. 2026 |
| 151 | Das verfluchte Nachbarhaus | 22. Aug. 2026 |
| **1146** | The Whistling Bookstore 4 | **21. Dez. 2024** |
| **1147** | 1147 - Case Closed - S03 | — |

Dieselbe Liste führt die deutsche Zählung (149–151) und die japanische Gesamtzählung
(1146–1148) nebeneinander, mit Titeln in zwei Sprachen und Terminen aus zwei Jahren. **Eine
Folgennummer von Prime ist damit kein Ordnungsmerkmal**, und ein Releasedatum dort belegt
keinen deutschen Termin. Verlässlich bleibt, was je Folge an der Folge steht — die Tonspur.
