# Live-Nachprüfungen 06.12.2026 — zweiter Lauf mit Netz

Gemessen am 06.12.2026 ab 14:15 (Systemuhr) gegen https://anime-kalender.de, headless mit Playwright/Chromium (1100×1500, kein sichtbares Fenster). Datenabrufe: `https://anime-kalender.de/data/titles.json?v=b13fed73` (2927 Titel), `/data/folgen/<id>.json`, AniList-GraphQL (4 Abfragen, keine GitHub-Abrufe). Seitenabrufe der eigenen Seite: unter 20.

**Ergebnis: Punkt 1 ok, Punkt 2 ok, Punkt 3 ok.** Keine Fix-Vorschläge nötig. Zwei Randbeobachtungen unten.

## 1. JoJo Steel Ball Run / Yaiba — Reiter und Tooltip: ok

URL: `/t/17588/` (→ 307 auf `/t/17588/`). Screenshot: `bilder-netz/jojo-sbr.png`.

Reiterleiste (`[role=tab]`, gelesen aus dem DOM): `1, 2, 3, 4, 5, 6, 7.1, 7.2–3, 8`. Reiter `7.1` und `7.2–3` sind getrennte Buttons mit eigener Kennung:

| Reiter | Button-ID | AniList (`al` in titles.json) | titleDe im Datensatz |
|---|---|---|---|
| 7.1 | `reihe-17588-reiter-16796` | 190327 | „Steel Ball Run: Jojo’s Bizarre Adventure - Phase 1“ |
| 7.2–3 | `reihe-17588-reiter-17588` (ausgewählt) | 210482 | „Steel Ball Run: Jojo’s Bizarre Adventure - Phase 2-3“ |

AniList bestätigt die Ids: 190327 = „… 1st STAGE“ (ONA, 19.03.2026), 210482 = „… 2nd & 3rd STAGE“ (ONA, 25.09.2026).

Tooltip (`[role=tooltip]` nach Hover) und `aria-label` tragen den Namen aus dem Kopf des Reiter-Titels, nicht den Rohnamen der Reihe:

- 7.1: „JoJo’s Bizarre Adventure · Steel Ball Run: Jojo’s Bizarre Adventure - Phase 1“
- 7.2–3: „JoJo’s Bizarre Adventure · Steel Ball Run: Jojo’s Bizarre Adventure - Phase 2-3“ (deckt sich mit Kopf im Screenshot: Überschrift „JoJo’s Bizarre Adventure“, Unterzeile „Steel Ball Run: … Phase 2-3“)

Yaiba: `/t/15908/` (AniList 177476, Romaji „Shin Samurai-den YAIBA“, titleDe „Yaiba: Samurai Legend“). Reiter `1` (Kennung 15908) und `2` (Kennung 17067). Für 17067 gibt es **keinen** Titeleintrag in titles.json (nur Reihenmitglied, Zweig „ohne Titeleintrag“ in `kopfText`). Tooltip Staffel 2: „Yaiba: Samurai Legend · Staffel 2“ — nicht der Rohname „Shin Samurai-den YAIBA 2“. Staffel 1: „Yaiba: Samurai Legend · Staffel 1\n● = läuft, Folge 21 bei Joyn am 07.12.2026“. Screenshot: `bilder-netz/yaiba.png`.

Grenze der Prüfung: Den Rohnamen von Yaiba 2 (Reihenmitglied) habe ich nur aus dem Code-Kommentar (`reihen-reiter-liste.ts`, Zeile 55) übernommen, nicht aus den ausgelieferten Daten; belegt ist nur, dass der Tooltip NICHT „Shin Samurai-den …“ lautet.

## 2. JoJo Stone Ocean — Staffel 6 mit Umschalter: ok, Erwartung stimmt

URL: `/t/12870/`. Screenshot: `bilder-netz/stone-ocean-folge-1-12.png`, nach Klick `bilder-netz/stone-ocean-13-38.png`.

- Reiter: **ein** Reiter „6“ (kein „6.1/6.2“). Der Reiter-Tooltip lautet „JoJo’s Bizarre Adventure · Staffel 6 - Teil 1“.
- Das Panel zeigt unter dem Stream-Kasten den Umschalter **„Folge 1–12 | Folge 13–38“** (`role=tab`, „Folge 1–12“ ausgewählt).
- Panel bei 12870: „Auf Deutsch, ≈ 12 Folgen“, Netflix, ≈ 12 Fg., Liste „Folgen (12)“. `/data/folgen/12870.json`: 12 Folgen, Folge 1 „Meer aus Stein“.
- Klick auf „Folge 13–38“ wechselt die Adresse auf `/t/14084/` (Datensatz 146722, titleDe „… Stone Ocean – Teil 2“, episodes 26); Panel zeigt „Auf Deutsch, ≈ 26 Folgen“, der Reiter „6“ bleibt gewählt, der Umschalter bleibt sichtbar.
- Datensatz: 12870 → AniList 131942 (12 Folgen), 14084 → AniList 146722 (26 Folgen); 12 + 26 = 38. Passt zur Beschriftung „13–38“.

Der erste Lauf (12 Folgen / 26 Folgen, eigene Adresse) deckt sich damit; die Erwartung vom 28.11. ist erfüllt, der Umschalter ist da.

Randbeobachtung (kein Fehler, ungeprüft ob gewollt): Beide Teile zeigen „≈“ vor der Folgenzahl („≈ 12 Fg.“), obwohl Teil 1 erschienen ist und `episodes: 12` im Datensatz steht. Wo das „≈“ herkommt, habe ich nicht verfolgt.

## 3. Fool Night — Sprachhinweis: ok

URL: `/t/17705/` (Kennung 17705 → AniList 213457, bestätigt: ONA, Start 26.11.2026). Screenshot: `bilder-netz/fool-night.png`.

Im Panel: „Alle 12 Folgen auf Deutsch“, Netflix-Karte „✓ Deutsch“, Abo, 12 Fg.; Kasten „Neuigkeiten“: **26.11.2026 · Erstausgabe — „Erscheint erstmals in deutscher Sprachausgabe · Netflix, Inc.“**.

Deckung im Datensatz (`titles.json`, id 17705):
- `streams[0]`: `platform: netflix`, `url: https://www.netflix.com/title/81991076`, `dub: true`, `zugang: abo`, **`dubBeleg: "hand@2026-11-26"`**
- `deErstausgabe`: `von: 2026-11-26`, `publisher: "Netflix, Inc."`, `synchro: true`
- `dubConfidence: very-high`, `episodes: 12`; `/data/folgen/17705.json`: `de: [[1,12]]`

Hinweis, Datensatz und Anzeige stimmen überein. Der Beleg ist eine Handeintragung (`hand@`), keine automatische Quelle; ob sie inhaltlich stimmt, ist mit dieser Prüfung nicht gegengeprüft (keine Netflix-Abfrage).

## Nicht geprüft

- Netflix-Verfügbarkeit und Sprache selbst (kein Zugriff, keine Abfrage).
- Dunkles/helles Thema: Aufnahmen nur im dunklen Standardthema der Seite.
- Cover der Panels laden im Headless-Lauf nicht (graue Platzhalter); für diese Punkte unerheblich.
