<!-- Fortsetzung von „Crunchyroll-Simulcast-Kalender entfallen, Wochenprogramm ist die Quelle (27.10.2026)“ (Teil 3 von 3), Teil 1: crunchyroll-simulcast-kalender-entfallen-wochenprogramm-ist.md -->
  1 h zu früh). Seitdem setzt `lib/cr-zeit-katalog.ts` in Phase 09-4-4 die Zeit der Kalendertermine (`cr-…`) aus dem Stempel der jüngsten
  gepaarten Folge, frühere abweichende Folgen in `schedule.zeiten`; am ersten Tag bleibt die Psyren-Regel (`cr-zeit-woche.ts`). Handtermine
  folgen dem Stempel enger (`cr-zeit-hand.ts`, N169), geschätzte Zeiten bleiben. Wächter: `check-cr-zeit-katalog.ts`. Offen: ob die Psyren-Regel am ersten Tag selbst stimmt — das
  Wochenprogramm lag 28.10.–01.11. eine Stunde zu spät.
- **Foto-Belege (Folgepunkt, 27.10.2026):** `messbelege.ts` legt keine Kalenderfotos mehr an (`lib/messbeleg-auftraege.ts`, `KALENDER_ERREICHBAR = false`): das
  Bild von `kalenderTag(tag)` zeigte die Zielseite der Umleitung, nicht den Tag. Bereits abgelegte Fotos bleiben. Wächter: `check-messbelege-kalender.ts`.
- **Nicht gebaut:** News-Artikel unter `/de/news/latest` (`cr-news-api-service…`) als zweite Quelle. Kein Bedarf aus der Messung; Sprache
  und Uhrzeit stehen dort nicht verlässlich. Bleibt Option, falls das Wochenprogramm ausfällt.
