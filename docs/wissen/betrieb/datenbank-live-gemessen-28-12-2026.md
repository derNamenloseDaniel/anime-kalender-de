## Datenbank: warum live 2,8 s gemessen wurde statt 1,8 s (28.12.2026)

Befund: PR 8546 stellt die ersten Karten ins HTML, im Labor sank das größte Bild (LCP) auf 1,8 s. Der Live-Lauf 52350910942 zeigte danach weiter 2,78 s.

**Ursache: die Adresse der Messung.** Die Zeile „Datenbank“ ruft `/#/datenbank` auf. Alles hinter der Raute sieht der Server nicht, er liefert die Startseite. Die fertigen Karten stehen nur in `/datenbank/`; das Labor hatte diese Adresse gemessen. Lauf 1 traf zudem noch den Stand vor dem Deploy, Lauf 3 den neuen.

| Lighthouse mobil, LCP ms (Median, in Klammern die Läufe) | `/#/datenbank` | `/datenbank/` |
|---|---|---|
| Bau, AniList-Cover vorn (sechs) | 2469 (2467–2481) | 1763 (1762–1764) |
| Bau, TMDB-Cover vorn (sechs) | 2619 (2617–2629) | 1912 (1909–1919) |
| Live-Seite am 28.12., 18:30 UTC (fünf) | 2973 (2783–3102) | 1964 (1914–2237) |

CLS überall 0. Cloud-Container; AniList war dort gesperrt, sein Cover ein Platzhalter (230 × 325, 33 KB; das echte wiegt 32 KB).

**Was es nicht war:** Datenstand und Tag des Baus stimmten, die Karten standen im ausgelieferten HTML. Die Größe des TMDB-Covers kostet 150 ms. Dass React die Karten ersetzt, zählt nicht als neues größtes Bild.

**Lauf 2 mit doppelten Abrufen** fiel in den Deploy (Worker ausgeliefert um 17:50:33 UTC, Lauf 2 endete 17:50:43): Vermutlich fehlte das alte Bündel und die Seite lud sich einmal selbst neu.

**Änderung**

- `ladezeiten.yml` misst zusätzlich `Datenbankseite` (`datenbank/`), LCP-Grenze 2500 ms. Die Raute bleibt als „Datenbank“: Ihre Grenzen gelten weiter, und sie zeigt, was alte Links erleben. Umbenannt hätte die SEO-Grenze sinken müssen (100 → 69, die Seite trägt absichtlich `noindex`).
- Der Kurzbefehl „Datenbank“ der installierten App (`public/manifest.webmanifest`) öffnet `/datenbank/` statt der Raute. Ohne Netz fällt der Service Worker wie bisher auf die Startseite zurück.

**Grenze:** Braucht das erste Cover über 600 ms (`BUENDEL_FRIST_MS`), startet das Bündel vor ihm, dann sind es auch unter `/datenbank/` 2,74 s (gemessen mit 700 ms Verzögerung). Live kam es nach 150 bis 300 ms.

**Offen:** `/#/datenbank` selbst bleibt langsam. Eine Weiterleitung im Kopf der Startseite kostet einen zweiten Seitenabruf und trifft jede Browser-Prüfung, die diese Adresse öffnet.

**Lehre:** Vor dem Vergleich Labor gegen live zuerst die Adresse beider Messungen nebeneinanderlegen.
