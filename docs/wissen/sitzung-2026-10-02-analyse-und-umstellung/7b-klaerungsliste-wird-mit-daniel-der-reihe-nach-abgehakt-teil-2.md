<!-- Fortsetzung von „7b. Klärungsliste — wird mit Daniel der Reihe nach abgehakt (Stand 02.10.2026, 23:30)“ (Teil 2 von 3), Teil 1: 7b-klaerungsliste-wird-mit-daniel-der-reihe-nach-abgehakt.md -->
### B1 entschieden (03.10.2026, 11:42): MyDubList fliegt **komplett** raus — nach Detailanalyse

Daniel: „Ich will, dass MyDubList komplett rausfliegt, und mir mit dir zusammen vorher alle Konsequenzen angucken, ganz genau im Detail, sodass nichts rausfliegt, was drin bleiben sollte, aber alles rausfliegt, was falsch ist."
**Befund der Bestandsaufnahme (03.10.2026, gemessen):**
- MyDubList bestimmt heute: (1) die **Mitgliedschaft im Hauptbestand** (`pipeline/fetch.ts`, `bau/01-quellen.ts`, `bau/02-titel.ts`: Liste ∪ `synchro-von-hand.yaml`/Kuratiertes); (2) das Feld `dubConfidence` (4 Stufen) mit Folgen in
  `shared/logic.ts:145-179` (Statusberechnung „erschienen" bei beendeter Serie, nicht bei `low`), dem Filter „Zuverlässigkeit" (`FilterDetails.tsx:658`, `filters.ts:191,398`, Adresse `conf`), der aniSearch-Reihenfolge (`fetch-anisearch.ts`);
  (3) Text `detail.dubProof` „Synchro belegt über MyDubList"; (4) Quellenseite/`meta.attribution` (CC BY 4.0); (5) `tools/bau-vergleich.mjs`, `check-logic.ts`.
- **Belegstufen des Hauptbestands (2.783):** A stark 1.655 (Stream/Termin/Handbeleg/Urteil/Netflix-Tonspur), B mittel 1.012 (aniSearch-Marke, Sprecher, Disc/Kino/Ankündigung, JustWatch; davon 70 allein durch Sprecher),
  **C schwach 39** (deutscher Block ohne Marke / nur Shop), **D nichts 77**. Kandidaten zum Verlassen: C + D = **116** — jeder einzeln zu belegen oder zu widerlegen, **bevor** etwas geändert wird.
- **Katalog (15.147, hinter dem Schalter):** für **keinen** gibt es heute Belege ausser einem Handbeleg (Our Last Crusade S2) — die Prüfdaten (JustWatch, Urteile, Tonspuren, aniSearch) existieren fast nur für den Hauptbestand. „Nichts fehlt, was rein sollte" ist deshalb erst mit der **aniSearch-API über alle Titel** prüfbar (Token).
**Vorgehen:** (1) Beleg-Hauptbuch je Titel (Spalten je Beleg) → (2) die 116 einzeln prüfen (Wikipedia, Videobuster, aniSearch, Daniels Sichtung), Blätter zur Freigabe → (3) neue Mitgliedsregel (ein Prädikat, getestet) → (4) Umbau hinter Gleichheitsbeweis: Vorher-nachher-Liste muss genau der freigegebenen entsprechen →
(5) Folgen im Code und auf der Seite (siehe oben) → (6) Doku, Quellenseite, Attribution. Regel-Entwurf „bleibt": mindestens ein Beleg aus Stream-dub/Termin/Handbeleg/aniSearch-Marke/Sprecher/Disc-Veröffentlichung/Ankündigung; „nur Shop" und „deutscher Block ohne Marke" zählen nicht, solange nichts sie bestätigt.

### Messung der aniSearch-Marke „Synchronisiert" als einziger Beleg (03.10.2026, 11:51)

224 von 2.783 Titeln haben die Marke als **einzigen** Beleg ([Liste](../../../daniel-zum-abarbeiten/archiv/listen/2026-10/marke-einziger-beleg.md)). Stichprobe 50 (zufällig, fester Startwert 20261003), Prüfweg: aniSearch-Sprecherseite `/anime/<id>/seiyuu` (deutsche Sprecher = Flagge `de`; geeicht an Eyeshield 21 mit 134, Cat's Eye 73, Yu-Gi-Oh! 1998 mit 0)
und deutsche Wikipedia (Artikeltitel muss passen). **Ergebnis: 34 bestätigt (68 %), 0 widerlegt, 16 offen (32 %).** Von den 34 tragen 29 deutsche Sprecher bei aniSearch, 5 nur ein Wikipedia-Abschnitt „Synchronisation" (Agent Aika, Mirai Nikki OVA 2, Bauzi, Gon, Haru o daiteita —
bei Specials/OVAs gilt der Abschnitt womöglich nur der Hauptserie). Die 16 offenen sind fast alle alt (1975–1989: Jakobus Nimmersatt, Chack der Biber, Pippo, Vier schöne Schwestern, Der gestiefelte Kater reist um die Welt — Verlag Ostalgica/Progress Film = DDR) oder neue Disc-Specials (Trinity Seven OVA, Joker Game, Aoharu×Machinegun, Infinite Stratos OVA, Sengoku Basara Special);
bei einem davon (One Piece Fan Letter) hat Daniel an Netflix „kein Deutsch" gemessen. **Lesart:** keine Gegenbeweise, aber ein Drittel nicht bestätigbar; ältere Titel sind in Deutschland praktisch immer synchronisiert, neue Specials oft nur untertitelt. Liste: [marke-pruefung-sample.md](../../../daniel-zum-abarbeiten/archiv/listen/2026-10/marke-pruefung-sample.md).

**Alle 224 geprüft (03.10.2026, 12:17):** **158 bestätigt (70,5 %)**, **0 widerlegt**, **66 offen**, 0 Abruffehler. Bestätigt durch deutsche aniSearch-Sprecher: 145; nur durch einen Wikipedia-Abschnitt „Synchronisation": 13.
Die 66 offenen: 23 aus der Zeit vor 1990 (in Deutschland praktisch immer synchronisiert), 30 ab 2010 (meist neue Specials/OVAs auf Disc oder Streaming — hier ist Untertitel-only möglich), 13 dazwischen. Nach Format: 22 Special, 21 Film, 11 OVA, 5 TV, 5 ONA, 2 TV-Short.
Liste zum Prüfen: [marke-pruefung-alle.md](../../../daniel-zum-abarbeiten/archiv/listen/2026-10/marke-pruefung-alle.md). Die Stichprobe (68 %) hat das Gesamtbild vorhergesagt.
