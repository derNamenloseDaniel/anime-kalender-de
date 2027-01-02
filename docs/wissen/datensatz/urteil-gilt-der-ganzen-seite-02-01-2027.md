## Ein Sprachurteil gilt für jede belegte Adresse derselben Amazon-Seite (02.01.2027)

Acht Ghibli-Filme (431, 512, 513, 572, 1030, 7711, 10029, 16662) standen bei Prime auf „Sprache offen“, obwohl unser Beleg vom August Ja sagt. Das Ja hing an B0CXXJ73ND, der Weg an B0CXXG53QX. Beides ist dieselbe Seite: Die Meldung nennt sie („Seitenadresse: …“), und die Messung vom 26.12.2026 las auf B0CXXG53QX den Film B0CXXJ73ND (`asin` in `data/prime-zugeordnet.json`). Im Dezember war die Seite zugleich ein Kanal-Titel. Eine Kanal-Zeile hat kein eigenes Urteil und hielt das Ja der Nachbaradresse fern (`belegOhneGenaueAdresse`).

**Regel jetzt** (`uebertrageUrteile`, `pipeline/lib/selbe-seite.ts`, am Ende des Laders `ladeHandbelege`, damit alle Leser dasselbe sehen):

1. **Dieselbe Seite** heißt: gleiche gti laut Adresse oder `data/amazon-gti-belegt.json`. Fehlt eine der beiden, zählt die zweite Adresse aus der Notiz, aber nur bei „Film geprüft“ (`filmAuchUnter`). Verschiedene gti heißt verschiedene Seite.
2. Das jüngste Urteil der Seite gilt für ihre übrigen Zeilen beim selben Titel, Ja wie Nein. Keine Zeile kommt dazu, jede behält ihre Adresse.
3. Offen bleibt es, wenn eine gleich alte oder jüngere Kanal-Messung das Gegenteil las, wenn Ja und Nein am selben Tag stehen oder wenn eine gesperrte Staffelseite jünger ist.
4. Die übertragene Zeile trägt die Marke `urteilDerSeite`. Sie wählt keinen Weg: Ein Probebau ohne die Marke wechselte bei fünf Titeln die Adresse (Kokoro Connect, 11887, vom Kauf ins Kanal-Abo).

**Warum die zweite Adresse bei Serien nicht zählt:** Dort steht oft die Adresse einer anderen Staffel. Gemessen an 339 Notizen mit zweiter Adresse:

| | gleiche gti | verschiedene gti | gti fehlt |
|---|---|---|---|
| Serie | 20 (davon 16 dieselbe Kennung) | 26 | 126 |
| Film | 0 | 0 | 167 |

Bei Filmen hilft die Meldung: Unter der zweiten Adresse las sie in 41 Fällen genau den Film des Belegs, in einem Fall eine andere Kennung (99900), sonst keine Auskunft.

**Warum gleiche gti reicht:** Bei 272 Titeln liegen mehrere Adressen mit derselben gti. Die jüngste Messung stimmt in 271 überein, die letzte Adresse schweigt.

**Bestand:** 108 Wege ohne Urteil, davon 28 unter einer zweiten Adresse: 8 mit Ja (die Ghibli-Filme), 20 nur mit Kanal-Meldung (bleiben offen), 0 Nein, 0 gesperrt. Über die gti kommen drei Wege dazu: Stimme des Herzens (585), Trinity Seven: Eternity Library & Alchemic Girl (21874), Swordsmith Village Arc (145139). Hashira Training Arc (166240) bleibt offen: Der Weg B0DTQDMQSS hat eine andere gti als das Ja.

Probe: `pipeline/check-urteil-selbe-seite.ts`.
