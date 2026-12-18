## de.wikipedia-Sprechertabellen: drei weitere Tabellenformen (16.12.2026, N-426)

Der Parser `pipeline/lib/wikipedia-sprecher.ts` liest zusätzlich (Fixtures `seven-deadly-sins`, `bleach`, `strike-witches` unter `pipeline/fixtures/wikipedia-sprecher/`, Abruf 16.12.2026):
- **Kopf „Synchronsprecher“** (auch `Synchronstimme`) zählt als deutsche Spalte, wenn die Tabelle eine japanische Spalte („Jap…“, „Seiyū“) führt oder im Abschnitt „Synchron…“ steht; „Japanische Synchronsprecher“ nie.
- **Zwei deutsche Spalten ohne Unterkopf:** die Klammer der Überschrift („Deutscher Sprecher (1. Synchro, 2008/2018)“) wird `zusatz`, aber nur, wenn die Klammern die Spalten unterscheiden; ein Unterkopf geht vor, eine Zelle über beide Spalten (Conan) bleibt ohne Zusatz.
- **rowspan in Datenzeilen** wird in die Folgezeilen übertragen (Strike Witches, Bullet/Bullet, Girls und Panzer u. a.); ist eine Datenzeile danach breiter als der Kopf, wird die Tabelle verworfen (`verworfeneTabellen`), der Sammler nennt die Seite (`tabellenVerworfen`, Warnung im Lauf) statt falsche Sprecher zu schreiben.
