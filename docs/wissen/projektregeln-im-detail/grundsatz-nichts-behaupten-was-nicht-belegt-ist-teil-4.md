<!-- Fortsetzung von „Grundsatz: nichts behaupten, was nicht belegt ist“ (Teil 4 von 4), Teil 1: grundsatz-nichts-behaupten-was-nicht-belegt-ist.md -->
  „the", „no", „to" weiterhin nicht. `bewerteTreffer` wertet je Titelschreibweise (geteilte Wörter
  doppelt, fremde einfach dagegen) und lässt den **japanischen** Titel außen vor: Sein
  lateinischer Rest verliert genau das unterscheidende Wort — „To LOVEる -とらぶる- ダークネス"
  schrumpft auf „love", und „Darkness" ist weg.
- **Ein Vorfilter verschiebt, er löscht nicht.** Wer aus dem Hauptbestand fällt, muss hinter dem
  Toggle ankommen, und zwar nachweislich: Sich darauf zu verlassen, dass der AniList-Katalog ihn
  von selbst wieder mitbringt, ging bei acht von neun Titeln gut — der neunte war über keinen Weg
  mehr erreichbar. Ein Titel, den man nirgends findet, ist stillschweigend gestrichen, und
  gestrichen wird nur, was eine Quelle aktiv widerlegt.
- **„Früheste Beobachtung" ist nicht „erste Folge".** `earliest` in `data/crunchyroll.json` ist
  der früheste Tag, den ein Abruf **gesehen** hat — der Kalender holt ein Fenster von acht bis
  zwölf Wochen, was davor lief, steht dort nie. Bei „Wistoria: Wand and Sword" Staffel 2 ist
  das der 31.05.2026 mit Folge 17; die Staffel begann am 03.05.2026 mit Folge 13 (Daniel,
  21.08.2026, bestätigt durch einen Artikel vom 04.05.2026). Wer die beiden verwechselt,
  verschiebt eine ganze Staffel — der Datensatz führte dafür zwölf Termine von Februar bis
  April, und keinen einzigen echten. Dieselbe Verwechslung ist mir am 21.08.2026 auch in der
  **Beschreibung** des Fehlers unterlaufen, nicht nur dem Code: „die Staffel lief vom 31.05.
  bis 19.07." stand in einem Auftrag, der genau diesen Fehler beheben sollte.

- **Der erste Eintrag einer Staffelliste ist nicht deren erste Folge.** Crunchyroll führt unter
  „Wistoria" Staffel 2 an erster Stelle ein Rückblick-Special **ohne** deutsche Synchro. Wer
  nach Position zählt statt nach Folgennummer, verschiebt die ganze Staffel um eins und nimmt
  einen untertitelten Eintrag in einen Synchro-Kalender auf (Daniel, 21.08.2026).

- **„Im Angebot seit" ist nicht „erschienen am".** Nimmt eine Plattform einen Katalogtitel auf,
  kennt sie nur das Datum ihrer eigenen Aufnahme. Für SAO war das der 11.06.2025 — die deutsche
  Fassung gibt es seit 2013, die von Alicization seit August 2019 auf Disc. Deshalb trägt jedes
  nicht-wöchentliche ADN-Release `dateMeaning: 'available-from'`, und die Oberfläche schreibt
  „Im Angebot seit" statt „Start".
- **Geteilte Staffelstarts über `schedule.firstEpisodeNumber` abbilden.** Netflix brachte Steel
  Ball Run als eine Folge im März und den Rest im September. Zwei Releases, aber eine
  durchlaufende Zählung: Ohne das Feld beginnt die Terminliste des zweiten Teils wieder bei „1."
  und liest sich wie der Termin der Auftaktfolge.
- Bei Fortsetzungen die **AniList-ID prüfen**, nicht der Suche vertrauen. `npx tsx
  pipeline/qa-resolve.ts` zeigt Verdachtsfälle; die Folgenzahl wird nur übernommen, wenn das
  japanische Ausstrahlungsjahr zum deutschen Termin passt.
- **Meldungen mit „erstmals im Stream/TV“ als `premiere` eintragen** (Daniel, 10.10.2026): Sagt eine Quelle
  ausdrücklich, dass ein Release erstmals auf Deutsch im Fernsehen oder Streaming erscheint, gehört am
  kuratierten Release `premiere: { weg, quelle, vorher?, vorherDatum? }` dazu (`vorher: disc|kino`, wenn die
  Fassung dort schon erschien — Anzeige „Premiere*“). Nie aus Abwesenheit oder „im Angebot seit“ ableiten;
  eine Neuzugangsmeldung ohne das Wort „erstmals“ reicht nicht. Einzelheiten: `datensatz.md`.
