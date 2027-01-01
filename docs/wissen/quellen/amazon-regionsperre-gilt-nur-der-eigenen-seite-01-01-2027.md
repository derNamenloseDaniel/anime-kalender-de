## Amazon: „in der Region gesperrt“ gilt nur für die gelesene Seite (01.01.2027)

Fairy Tail fehlte bei Amazon, obwohl es dort die Staffeln 2–9 zu kaufen gibt (B0CHQFTP1B). Gemeldet war auch eine zweite, gesperrte Seite (B0BZZQ2HGZ, „24 in der Region gesperrt“, `regionsperre=` in der Notiz, `dub: false`).

**Ursache:** Hat ein Titel bei einem Anbieter nur einen Weg, nimmt `belegFuer` den jüngsten Beleg auch dann, wenn er eine andere Adresse nennt (`belegOhneGenaueAdresse`, gedacht als Berichtigung der Adresse). So galt die Sperre der einen Seite als „kein Deutsch“ der anderen, der Weg fiel heraus und stand in `data/verweise-entfernt.json`.

**Regel:** Ein Nein mit `regionsperre=` und eigener Adresse gilt nur für diese Adresse. Sagt zusätzlich eine zweite Quelle „kein Deutsch“ (`zweiteQuelle`), gilt es weiter für den Anbieter (Kakushite! Makina-san!!). Nennt eine Meldung den Weg als zweite Adresse derselben Seite („Seitenadresse: …“, Feld `auchUnter`), gilt die Sperre auch dort: Der Film A Certain Magical Index steht unter B0D169XWP1 und B0D16PXLP8.

**Gemessen:** Bestand mit und ohne die Korrektur gebaut, 2957 Titel: geändert haben sich genau zwei, beide Fairy Tail (6702, 20626). Ein Vergleich nur über `belegFuer` und die heutigen Wege hatte den Film übersehen, weil sein Weg im Bestand fehlt; erst der Bau zeigte ihn.

**Irrweg davor:** Zuerst sahen alte Sperrvermerke der Linkprüfung und danach 165 nicht zugeordnete Meldungen nach der Ursache aus. Gezeigt hat sie `data/verweise-entfernt.json`: Dort steht zu jedem entfernten Weg der Grund. Bei „Titel fehlt bei Anbieter X“ zuerst dort nachsehen.
