## Ursachen und Schritte

| # | Ursache | Schritt |
|---|---|---|
| 1 | Ein verpasster Termin bekam die Nummer der Folge, die der umgeplante Kalender dort zeigte. Am 30.09. war das wieder Folge 10 (statt 12); je Folge gilt der jüngste Vermerk, also stand Folge 10 als „erwartet 30.09." da, Folge 12 fehlte. | Nummer nach Takt: letzte beobachtete Folge + Wochen seither (`folgeNachTakt`; Stand 11.12.2026: umbenannt mit 43e40e8f67, heißt `folgeAmVerpasstenTermin()` in `pipeline/lib/ausgeblieben.ts`, siehe „Stand“ unten). Datenkorrektur für Hana-Kimi, Zusicherung. |
| 2 | Die Verspätungsmeldung schrieb ihren Satz um, sobald die Folge kam. | `verspaetet` bleibt „war für den … angekündigt und ist nicht erschienen". Neue Art `nachgereicht`: je Release und Tag **gebündelt** („Folgen 10–12 verspätet erschienen"), datiert am Tag des Erscheinens. |
| 3 | Beide Meldungsarten hängten `belegeVonRelease()` an — dieselben Quellen an jedem Eintrag. | Beleg = Messung: Crunchyroll-Kalender an diesem Tag, „nachgesehen am …". |
| 4 | Der Tooltip zeigte „gelesen am 01.10." | Artikel: „veröffentlicht am …" (aus `data/beleg-lesungen.json`); Messung: „gemessen am …". |
| 5 | Die Messungsbelege haben kein Bild. | Die Kalenderwochen der Meldungen kommen in die Warteschlange der Beleg-Lesung (Bild + HTML.gz, privat). Wirkt erst nach dem Worker-Deploy. |
| 6 | Die Ankündigung nennt den **heutigen** Termin des Release (15.07.), datiert ihn auf diesen Tag und hängt alle Quellen an; die Quelle selbst (aniSearch, 29.06.) sagte „ab 01.07., auch als Simuldub". | Später, eigener Schritt: je Quelle eine Ankündigung, datiert am Veröffentlichungstag (Beleg-Lesung), Text aus dem, was die Quelle sagt. Braucht verlässliches `sagt` je Quelle und berührt das News-Gedächtnis (`ersetzt`-Ketten) — erst messen, dann umbauen. |
