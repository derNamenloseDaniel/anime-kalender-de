## Preisaktionen aus Anime2You: Art `aktion` (09.12.2026)

**Anlass:** Artikel 1082439 (08.12.2026, „»Banana Fish«-Blu-rays und -Merchandise nur heute zu Sonderpreisen“, Akiba Pass Shop, Adventskalender-Türchen 8, Ende 08.12. 23:59). Der Extraktionslauf las ihn und schrieb `vorschlaege: 0`, ohne Grund: Die Anleitung kannte nur Termin-, Sprach- und Rhythmus-Arten, Preisaktionen hatten weder Art noch Datenfeld noch Anzeige. Daniel: „hätten wir mitbekommen können“.

**Muster:** Art `aktion` in `pipeline/anime2you-extraktion-anleitung.md` und `pipeline/lib/anime2you-aktion.ts` (Aktionswort und Ende im Zitat, „nur heute“ = Artikeltag; Produkte ohne Adresse, ohne Preis). Jeder gelesene Artikel ohne Vorschlag trägt einen `grund`; der Bericht zählt nach Grund, nennt „ohne Grund“ mit Kennung und jeden Artikel mit Aktionswörtern ohne Vorschlag (`ohneVorschlagZeilen`). Übernahme von Hand nach `data/aktionen.yaml` (Shop-Adresse ohne `ref=`/`utm_`, die `aktionFehler` ablehnt); der Bau gibt laufende und künftige nach `public/data/aktionen.json`, das Panel prüft das Ende gegen die Uhr (`shared/preisaktion.ts`), die News meldet die Aktion am Artikeltag (Art `aktion`).

**Cloud:** anime2you.de und akibapassshop.de sind aus der Cloud nicht erreichbar (ENOTFOUND bzw. Proxy 403, 09.12.2026); den Artikeltext und das Türchen des Tages liest nur ein lokaler Lauf.
