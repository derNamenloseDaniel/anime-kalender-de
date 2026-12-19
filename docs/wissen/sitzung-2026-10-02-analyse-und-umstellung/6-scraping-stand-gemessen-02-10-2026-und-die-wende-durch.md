## 6. Scraping-Stand (gemessen 02.10.2026) und die Wende durch die API

- **Heute:** 3.190 aniSearch-Seiten (Hauptbestand 2.631 von 2.632 mit Brücke; Katalog 559 von 11.597 mit Brücke; 3.550 Katalogtitel und 150 Hauptbestandstitel ohne Brücke). Abruf: 1 Seite je 6 s
  (aniSearchs eigenes API-Limit; 60/min führte am 09.08.2026 zur Sperre, am 19.09. wies aniSearch die nackte Projektkennung mit HTTP 423 ab), 120 Seiten im Tageslauf, 60 im Wochenlauf,
  **Wiedervorlage 30 Tage** (laufend, nicht einmalig: Lizenzen laufen aus); zusätzliche Seitentypen: Folgen (`anisearch-folgen`, 2.631 Dateien/37,5 MB), Titelabgleich (`anisearch-titel`).
- **Schätzung per Seitenlesen (6 s):** Sprecherseiten Hauptbestand 2.632 → 4,4 h (≈ 22 Tage bei 120/Tag); Katalog 11.038 → 18,4 h (≈ 92 Tage); alles (≈ 21.100) → ≈ 35 h (≈ 175 Tage).
- **Wende:** `api.anisearch.com` — **Database-API ohne Konto nutzbar**, Token optional per Mail; `/associated?source=myanimelist` (komplette Brücke, 1×/24 h), `/titles`, `/{id}/full` (Details, Folgen,
  Figuren, Sprecher je Sprache), Bereich/Liste bis 10 IDs mit Token; Limits 30 Anfragen/IP, +1/s; Pflicht-User-Agent; aniSearch als Quelle nennen, Synopse mit Link direkt daneben.
  Mit Token: ≈ 2.100 Anfragen für alle ≈ 21.000 Einträge (Schätzung aus den Limits, ungemessen).
- **Stand:** Daniel hat am 02.10.2026 (~22:55) die Token-Mail an `api@anisearch.com` abgeschickt. **Wir warten auf die Antwort.** Der Kopfkommentar in `fetch-anisearch.ts` (OAuth/Konto nötig) ist überholt, noch nicht korrigiert.
