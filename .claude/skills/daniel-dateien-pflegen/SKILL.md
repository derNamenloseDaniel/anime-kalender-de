---
name: daniel-dateien-pflegen
description: "stand.md und mockups/index.html bei jedem Merge, Agentenbericht, jeder Entscheidung und jedem erledigten Auftrag nachführen; Hook-Meldung „Daniel-Dateien veraltet?“."
---

# Daniel-Dateien pflegen (Daniel, 09.10.2026; eine Quelle seit 10.10.2026)

Anlass: Daniel sah mehrfach veraltete Einträge. Seit 10.10.2026 gibt es **eine** Pflegestelle: `daniel-zum-abarbeiten/stand.md`. Die Mod `arbeitsliste` liest sie alle 30 s und zeigt daraus Leiste und Pane. `auftraege.md` gibt es nicht mehr. Im Chat steht kein „Daniel-Todo“; dort höchstens ein, zwei Sätze.

Ort: `daniel-zum-abarbeiten/` im Hauptordner des Projekts. `stand.md` ist unversioniert (in `.git/info/exclude`), also direkt dort pflegen, kein PR; `mockups/index.html` ist ebenfalls unversioniert (geprüft 10.10.2026, `git check-ignore`). **Online (seit 10.10.2026):** nach jedem neuen Mockup `node C:/code/ai/ticket-board/bin/ticket.mjs online --wirklich` (baut Board `/board/`, Navigator, Functions und die Mockup-Ordner der registrierten Projekte; Cloudflare Pages hinter Access, bricht ohne Schutz ab; `--trocken` listet nur) bzw. in einem Zug `ticket epic-neu … --online`; eine Entscheidungsdatei mit Mockups verlinkt deshalb immer auch die Online-Adresse (12.10.2026: drei Varianten lagen nur lokal, Daniel sah online den alten Stand). `ticket online` allein lädt nur Dateien hoch; in der Navigator-Leiste steht ein Mockup erst mit einem Board-Epic (`epic-neu --mockup`). Geht das Board nicht, die direkten Adressen `https://daniel-mockups.pages.dev/mockups/<projekt>/<datei>` nennen; Daniels Wahl/Freigabe/Kommentare stehen dann als Kommentare am Epic im Board. Der Board-Deploy ist live; `hochladen.mjs` ist abgelöst (19.10.2026). Einzelheiten in `ai_agent_tools.md`, Abschnitt „Mockups online“.

## Wann

Bei jedem Merge, Agentenbericht, jeder Entscheidung und jedem erledigten Auftrag; bei der Hook-Meldung „Daniel-Dateien veraltet?“; vor jeder Änderung an `stand.md`.

## Schritte

1. Ereignis in der Tabelle „Auslöser → Handgriff“ nachschlagen und im selben Zug nachführen.
2. Nur `stand.md` und `mockups/index.html` pflegen (unversioniert, direkt im Hauptordner, kein PR); Stempel „Aktualisiert“ erneuern.
3. Vor einer Frage an Daniel erst selbst abgleichen; was nur er tun kann, kommt als `F<n>`/`E<n>` unter „Jetzt“ mit eigener Datei.
4. Patchen nie per Zeilennummer aus einem früheren Aufruf.

## Harte Regeln

- Überschriften nie umformulieren: der Mod `arbeitsliste` liest Abschnitte per Präfix.
- „Fertig“ heißt erst live gemessen; „In Arbeit“ enthält nur, woran gerade ein Agent arbeitet oder was auf Prüfung/Merge wartet.
- Kurztitel höchstens 45 Zeichen; jeder Befund trägt seine Herkunft (Lauf, Commit, PR); Rest-Vermerke zu Code nennen die Fundstelle.

## Teile

- [stand-aufbau-regelmaessig-und-links.md](stand-aufbau-regelmaessig-und-links.md) — `## Regelmäßig`, Übersicht und Herkunftsmarke, Linkform
- [stand-aufbau-neu-pipeline-titel.md](stand-aufbau-neu-pipeline-titel.md) — Abschnitte „Neu und live testbar“, „In Pipeline“, „Titel unterwegs“, „Kalender heute“
- [stand-aufbau-kennzeichen-ziele-todo.md](stand-aufbau-kennzeichen-ziele-todo.md) — Kennzeichen und Rang, Ziele, Format von Daniel-Todo
- [stand-jetzt-zeile.md](stand-jetzt-zeile.md) — was unter „Jetzt“ steht, Dringlichkeits-Icons, Form der Jetzt-Zeile, Datei je Zeile
- [stand-jetzt-dateien-und-spaeter.md](stand-jetzt-dateien-und-spaeter.md) — Aufbau jeder Jetzt-Datei, F-/E-Kürzel, Grund mit Verb, „Später“-Icons
- [stand-zeilen-regeln.md](stand-zeilen-regeln.md) — Laufstand, „In Arbeit“-Inhalt, Kurztitel, Größenmarke, Stempel, Herkunft, Restvermerke
- [ausloeser-handgriff-und-mockups.md](ausloeser-handgriff-und-mockups.md) — Tabelle Ereignis → was in stand.md und mockups/index.html zu tun ist
- [hook-und-selbst-abgleichen.md](hook-und-selbst-abgleichen.md) — Hook `daniel-dateien.mjs`, Überschriften nie umformulieren, Testlinks, Mockup-Links, erst selbst abgleichen
- [patchen-per-zeilennummer.md](patchen-per-zeilennummer.md) — keine Zeilennummern aus früheren Aufrufen, Ersetzungsmuster mit festem Ende, Uhrzeiten in Stand-Skripten
