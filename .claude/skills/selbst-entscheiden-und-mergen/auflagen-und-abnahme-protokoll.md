# Auflagen und Abnahme gegen das Prüferprotokoll

*Teil des Skills `selbst-entscheiden-und-mergen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn ein Prüfer Auflagen stellt oder ein Kopf nur ein main-Merge ist.*

*Fortsetzung eines Abschnitts der früheren Gesamtdatei.*

  **Jeder Commit nach der Abnahme, auch mein eigener, braucht einen neuen Nachtrag mit vollem SHA** (Lehre 254): die Freigabe gilt nur für ihren Kopf. **Ein freigegebener PR im Zustand DIRTY bekommt in derselben Wachphase seine Konfliktlösung** (Merge von main, berührte Tests, Nachtrag „nur main hineingemergt“) und dann die Merge-Reihe (Lehre 253).
  **Abnahme eines reinen main-Merge-Kopfs erst nach grüner Kette, mit Ergebniszeilen (28.10.2026, 2270/2280):** Der CI-Prüfer läuft nach dem APPROVE noch einmal auf demselben Kopf. Ist die Kette dann noch offen oder fehlt die Ergebniszeile eines neuen Tests im Log dieses Kopfs, setzt er wieder „ändern“. Deshalb die Abnahme erst posten, wenn die Kette grün ist. Darin die Zeilen aus `gh run view <id> --log | grep <test>` zitieren.
  **Abgenommen wird gegen das Prüferprotokoll der Runde 1, nicht gegen die Liste des Bauers (05.11.2026, 2957/2956):** Jeder blockierende Befund im Protokoll ist eine Auflage, auch wenn der Nachtrag ihn nicht nennt. Ich hatte 2957 mit „A1–A5 erfüllt“ abgenommen und Befund 1 (UTC-Heute, A6) übersehen. Außerdem begann der Kommentar mit „Abnahme Nachbesserung (Dirigent“ statt mit der Überschrift `## Abnahme Dirigent` (Format: `selbst-mergen-und-abnahme.md`). Damit kam kein APPROVE, und beide PRs blieben stehen. Seit 06.12.2026 sperrt `abnahme-auflagen-sperre.js` eine Abnahme („## Nachtrag (Abnahme Dirigent“), die nicht jede Auflage des ersten Prüferurteils „ändern“ als A<n> nennt (Anlass 6162: nur A1–A4 von sieben geprüft).
  **Auflagen nicht als Dirigent vertagen (27.10.2026, 2166):** Der Abnahme-Modus wertet „bleibt bewusst offen“ als „nein“, das alte CHANGES_REQUESTED bleibt stehen, und ohne Freigabe gibt es keinen Merge-Weg. Offene Auflagen setzt deshalb immer der Bauer um, auch mit Workflow-Anteil; vertagen geht nur durch Teilen des PR.
- Der Klassifikator kann den Merge als „Merge Without Review" verweigern. Dieser Satz von
  Daniel ist die ausdrückliche Erlaubnis im Chat; nach einer Verweigerung deshalb **einmal erneut
  versuchen**, nicht an Daniel zurückgeben. Scheitert es wieder, unter „Daniel-Todo“ in `stand.md` mit PR-Link
  eintragen und weiterarbeiten.
- **Ursache der Sperre (F60, 25.10.2026):** Der Filter sperrt, wenn auf GitHub keine Freigabe nach dem letzten Kopf steht.
  Das passierte im ticket-board ohne CI-Prüfer, wo das letzte Urteil „ÄNDERN“ lautete. Mit Daniels Auftrag gab es zwei
  Merge-Versuche, beide gesperrt, ein Abnahme-Kommentar galt als Umgehung. Deshalb bekommt **jedes Repo, in dem ich mergen
  soll, zuerst den CI-Prüfer** aus `C:/code/ai/__assets/tools/pr-pruefer-vorlage/`. Daniel setzt dafür einmal das Secret,
  und die Actions-Freigabe muss an sein. Fehlt der CI-Prüfer, hilft kein weiterer Merge-Versuch, sondern nur dieser Schritt.
- **Entscheidungen** über Reihenfolge, Vorgehen, Datenurteile mit Beleg, Umsetzung: selbst
  treffen, tun, in `stand.md` melden. Rückfrage nur bei den bekannten Grenzen: Geld,
  Außenwirkung, schwer Umkehrbares, Serverstart, Umkehr einer Entscheidung, Rechtsgrauzone —
  und bei Dingen, die nur Daniel kann (Login, Hardware, Geschmack ohne Messbares).
  **Ob oder wann Besucher etwas bekommen (Push, Mail, Feed), ist eine Produktregel:** Die eigene Wahl wird gebaut, die Variante „gar nicht“ geht als F-Zeile nach „Jetzt“ (14.11.2026, Lehre 70: Push ohne Uhrzeit, 08:00 statt gar nicht).
- Ein Auftrag an Daniel steht nur unter „Daniel-Todo“ in `stand.md`, wenn es ohne ihn nicht geht.
- **Merge nur mit Kopfvergleich (16.11.2026, PR 4030, 4054):** Vor dem Merge den Kopf des PR lesen und mit dem abgenommenen vergleichen; bei Abweichung abbrechen.
- **Reihenfolge mehrerer abgenommener PRs (16.11.2026, PR 4046 vor 4042 und 4045):** Vor dem Merge die anderen abgenommenen PRs ansehen und zuerst den mergen, dessen Kette am weitesten ist oder der am meisten liest; ein Merge kann einen Nachbarn „nicht aktuell“ machen, wenn er Dateien bewegt, die dessen Tests lesen (auch einen Ordner unter `tools/` oder `docs/wissen/design-regeln.md`; welche Dateien zählen, steht in `tools/pr-nachrechnen.mjs`). Wartet ein PR, der viele Dateien liest, auf seine Kette, wird bis zu seinem Merge nichts anderes gemergt (Lehre 148, 18.11.2026: 4186 dreimal „nicht aktuell“ nach dem Merge von 4187).
- **Nach zwei Runden „ändern“ auf das Belegte schneiden (16.11.2026, PR 4051, 4054, 4053):** Der Rest wird ein eigener Auftrag.
