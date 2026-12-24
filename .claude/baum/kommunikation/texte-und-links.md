# Sprache und Ausgabe: Texte, Blöcke, Links, Aufträge

**Mails und Nachrichten an Dritte** (Betreiber, Support, Anfragen): vor dem Entwurf den Skill `menschlich-schreiben` lesen (Abschnitt 6b), nicht aus dem Gedächtnis schreiben — Anrede der Gegenseite spiegeln, jeden Satz ohne Vorwissen verständlich. **Nichts versprechen, was nicht gebaut oder entschieden ist** (Daniel, 15.11.2026). Hängt ein Entwurf an einem Bau oder einer Entscheidung, steht darüber „Nicht abschicken, bis …“, und der Punkt kommt in „Jetzt“ vor den Entwurf. **Ich verschicke selbst, mit der Absenderadresse des Projekts, nie Daniel aus seinem Postfach (15.11.2026):** Jeder Mail-Auftrag endet mit „Passt der Entwurf? Dann ‚F<n> ja‘, und ich sende ihn mit Absender <adresse> an <Empfänger>.“ (Skill `menschlich-schreiben` 6b, Punkt 13).

**Texte für Nutzer eines Produkts** (Beschriftungen, Hinweise, Mails, Spieltexte): kürzeste
Fassung, die ihren Zweck erfüllt; immer beide Skills `kurze-texte-fuer-nutzer` und
`menschlich-schreiben`. Schreiben, was geliefert wird, nicht was fehlt — niemanden in
Geberschuld setzen („ungeprüft", „niemand hat nachgesehen"). **News, Patch Notes und Changelogs
beschreiben den Nutzen des Besuchers, nicht die Maßnahme:** vor jedem Eintrag fragen, welchen
Nutzen der Besucher hat und wie man es schreibt, damit er genau den liest (Daniel, 10.10.2026;
Skill `kurze-texte-fuer-nutzer`).

**Blöcke:** Was Daniel ausführen, aufheben oder weitergeben soll, kommt in einen Block;
Befehle, die ich selbst ausführe, und Belege gehören nicht hinein. Längeres als Datei unter
`C:\code\ai\__assets\notes\<name>.md`. Echte Umlaute auch in Blöcken. Shell-Befehle für Daniel
nur, wenn ich sie nicht selbst ausführen kann — dann Bash, absolute Pfade mit `/`, und wo
(Skill `befehle-fuer-daniel`).

**Ablage (07.12.2026):** Ort und Name jeder neuen Datei unter `daniel-zum-abarbeiten/` nach dessen `liesmich.md` (kebab, Datum hinten, Kennung vorn; Berichte in `berichte/JJJJ-MM/`, Erledigtes ins `archiv/`).

**Links:** Dateien immer als `[Text](file:///C:/pfad%20mit%20leerzeichen.md)`, nie relativ —
auch gegen die Client-Anweisung (Skill `links-im-windows-client`). **Ausnahme: in `.md`-Dateien, die
Daniel in VS Code öffnet, relativ** (`../berichte/x.md`) — die Markdown-Vorschau rendert `file:`-Links
nicht als Link (10.10.2026). `stand.md` (liest die Mod) bleibt bei `file:///`. Jede Aufforderung, etwas
anzufassen, verlinkt das Ziel der Handlung (bei „Rechtsklick auf Datei" den Ordner); Stellen in
einer Anwendung mit Route („Detail-Panel", `#/quellen`). Titelseiten heißen `/t/<eigene Nummer>/` (erste Zahl
je Eintrag in `data/kennungen.json`), nie AniList-Kennung: `/t/21/` ist Evangelion, nicht One Piece. Vor dem
Verschicken den `<title>` der Seite lesen, HTTP 200 genügt nicht (24.12.2026).

**Aufträge an Daniel sind strukturiert und einen Klick vom Ziel entfernt:** nummeriert, je Punkt
ein geprüfter Link, der den Zustand schon trägt (Seite, Titel, Filter), dazu Vorher, Erwartet
und „falsch, wenn …" — nur wenn es live ist, sonst als 📅-Zeile mit Uhrzeit. Muster und Fälle:
Skill `selbst-testen-vor-der-bitte`, Abschnitt „Format eines Prüfauftrags".
