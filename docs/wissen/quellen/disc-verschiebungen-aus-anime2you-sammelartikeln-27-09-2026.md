## Disc-Verschiebungen aus Anime2You-Sammelartikeln (27.09.2026)

Anime2You fasst verschobene Blu-ray-Termine in Sammelartikeln zusammen („25 Blu-ray-Termine von
AniMoon, Crunchyroll und KSM verschoben", news/1052846, 22.09.2026; „30 …", news/1045437,
01.09.; „Sechs …", news/1042244, 18.08.). Die Termine stehen nur in einer Tabelle Titel | Alt |
Neu, die im Feed-Auszug fehlt — bis heute las sie niemand, und 22 unserer Disc-Termine standen
auf überholten Tagen (Sakamoto Days Vol. 1 auf dem 28.08. statt dem 23.10.).

- **Abruf:** `scrape-anime2you.ts` holt je Lauf bis zu sechs Sammelartikel ohne gespeicherte
  Tabelle (`SAMMELARTIKEL`, auch ältere) und legt die Zeilen als `verschiebungen` am Vorschlag ab.
  Solche Vorschläge fallen nie aus der Datei.
- **Anwendung:** Phase 08 (`verschiebungenAnwenden`, `lib/disc-verschiebungen.ts`) verkettet die
  Artikel nach Datum. Übernommen wird nur, wenn der **Name** gleich ist (ohne Ausgabe in Klammern,
  `discSchluessel`) **und** unser Termin in der Kette als alter oder neuer Tag vorkommt. Die
  Handeinträge stammen aus denselben Artikeln und tragen deren Namen; ein Termin außerhalb der Kette
  kommt aus einer anderen Quelle und bleibt. Belege: der letzte Artikel aktuell, alle übrigen
  `ueberholt` mit „Termin verschoben auf: …".
- **Abweichender Name, gleiche Staffel (13.10.2026):** Zeilen „<Reihe> – Staffel N" treffen auch einen
  Disc-Eintrag mit Eigennamen („Sailor Moon – Staffel 3" ↔ „Sailor Moon S"; `lib/disc-verschiebungen-staffel.ts`).
  Bedingungen: kein Eintrag gleichen Namens mit Kette; sein Name beginnt mit dem Reihennamen der Zeile
  (bei mehreren der längste); sein Titel ist die N-te Staffel der Reihe, und **beide** Zählweisen
  (Position der Fernsehstaffeln, `staffelnDesFranchise`; Panelzählung, `staffelStaende`) nennen N, ohne
  Teil. Sonst bleibt der Termin stehen (Reihen mit geteilter Staffel, Beiwerk, nur einer Staffel); ein
  Film hat keine Nummer. Der Termin muss wie sonst in der Kette stehen. Anlass: Sailor Moon Staffel 3–5
  standen auf den aniSearch-Tagen vor der Verschiebung (Anime2You 1045437), von Hand berichtigt.
  Geprüft von `check-disc-verschiebung-staffel.ts`.
- **Durchgezählte Bände (22.12.2026):** „Sakamoto Days – Vol. 3“ trifft auch „Sakamoto Days: Teil 2 – Vol. 3“
  (`teilKette`), solange keine Disc den Namen der Zeile selbst trägt und der Termin in der Kette steht. Nur
  Teil/Part/Cour: Eine Staffel zählt ihre Bände wieder ab 1.
- **Handdatei (03.12.2026):** Steht die Tabelle nicht in `data/proposals/anime2you.json` (Artikel 1052846) oder trägt
  die Zeile einen anderen Namen als unser Eintrag (1061001: „Afro Samurai (Komplettbox im limitierten Steelbook)“ gegen
  „Afro Samurai + Afro Samurai Resurrection“, daher blieb der Termin auf 05.03. statt 07.05.2027), steht die Zeile unter
  unserem Namen in `data/disc-verschiebungen-hand.json` (Form des Vorschlags, `lib/disc-verschiebungen-hand.ts`). Phase 08
  verkettet sie mit den abgerufenen Artikeln. Eine Ankündigung ohne Vorschlag gilt als alt über ihr `veroeffentlichtAm`;
  bei weiterziehender Kette sagt sie den alten Tag der Kette. Anlass: Nachprüfung PR 5660, B1.
- **Titelname (23.12.2026):** Finden Name, Staffel und Teil nichts, gilt der Titelname (de/en/romaji) mit genau einer
  Disc am alten Tag (`lib/disc-verschiebungen-titelname.ts`); Band, Box, Staffel passen, Mehrdeutiges wird gemeldet.
- **Jahr:** Die Tabelle nennt keins. Ein neuer Tag vor dem Artikel liegt im Folgejahr, ein alter bis
  ein halbes Jahr davor bleibt im Jahr.
- **Gemessen am 27.09.2026:** 61 Zeilen aus drei Artikeln, 22 treffen einen Termin, alle 22 mit
  unserem Datum in der Kette. Nicht getroffen: Titel, die wir nicht führen (Sailor Moon S2–5,
  Strike Witches Vol. 2–3 u. a.), und abweichende Namen — Takamine hieß bei uns „Please Put Them
  On" (auf den deutschen Namen umgestellt), Afro Samurai von Hand nachgetragen. Die damals
  offenen Einträge („Sakamoto Days: Teil 2 – Vol. 4", „Miss Kobayashi’s Dragon Maid S") sind erledigt.
- **Einzelmeldung mit Verschiebung** („nicht wie geplant am 2. Oktober, sondern erst am 20.
  November"): `terminDerMeldung` nimmt den späteren Tag. Vorher stand Gantz auf dem alten.
- **Beleg der Meldung (23.12.2026):** Bei Discs ist es die jüngste aktuelle Quelle, die den gezeigten Tag nennt
  (`lib/news-beleg-termin.ts`), sonst die bisherige Wahl. Passt der Tag schon, kommt der nennende Artikel der Kette
  zu den Quellen (`mitArtikelZumTag`).
