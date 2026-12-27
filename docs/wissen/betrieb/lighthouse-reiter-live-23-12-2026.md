## Lighthouse: Saison, Entdecken, News, Abo, Verpasst täglich live (23.12.2026, A33)

`SEITEN_NUR_LIVE` in `tools/lighthouse-grenzen.mjs`: nur Profil `live` (`ladezeiten.yml`, Job `live`, je 3 Läufe). Die PR-Kette bleibt bei vier Seiten. Gemessen wird die echte Adresse (`saison/` usw.), die `pipeline/build-share-pages.ts` schreibt.

**Grenzen VORLÄUFIG**, noch keine Messung auf dem Runner. Aus 3 lokalen Läufen gegen den eigenen Bau (Cloud-Container, benchmark 2007–2366, Cover fremder Hosts gesperrt):

| Seite | LCP Median ms | Bytes Minimum | Grenze LCP | Grenze Bytes |
|---|---|---|---|---|
| Saison | 5528 | 810 206 | 11 500 | 1 700 000 |
| Entdecken | 6116 | 1 008 326 | 12 500 | 2 100 000 |
| News | 5830, live am 27.12.: 2796 | 970 406 | 3 300 | 2 000 000 |
| Abo | 2697 | 246 707 | 5 500 | 1 000 000 |
| Verpasst | 5399 | 722 024 | 11 000 | 1 500 000 |

Sie fangen nur eine Verdopplung. SEO-Grenze 69: die Reiter tragen absichtlich `noindex` (`pipeline/lib/ansicht-seiten.ts`). TBT und Performance: Bänder der Datenbank.

**Nachschärfen nach 7 Tagesläufen** (offen; die Reiter sind seit dem 26.12.2026 rund doppelt so schnell, [Teildatei](reiter-starten-aus-kopfdateien-26-12-2026.md), also erst Läufe danach zählen):

1. Die 7 jüngsten erfolgreichen oder roten Läufe von `ladezeiten.yml`: Tabelle „Lighthouse mobil“ in der Zusammenfassung bzw. im Protokoll des Jobs `live`, oder das Artefakt `leistung-live` (`lighthouse-live.json`, 90 Tage).
2. Je Seite in `BASIS_REITER`: LCP = höchster Lauf-Median × 1,15, Bytes = kleinstes Minimum × 1,1, beides aufgerundet. Den Boden von 1 000 000 Bytes dabei fallen lassen.
3. Zahlen im Test `tools/lighthouse-urteil.test.mjs` und in `tools/mutationen/lighthouse-reiter.json` mitziehen. Strenger lässt die Ratsche immer durch; lockerer braucht einen Eintrag in `LOCKERUNGEN`.

**Bei Überschreitung** ist der Job `live` rot. Die Wochen-Wache meldet `ladezeiten.yml` erst, wenn seit 36 h kein Lauf erfolgreich war (`tools/wache-fristen.mjs`).
