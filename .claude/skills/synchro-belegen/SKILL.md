---
name: synchro-belegen
description: "Vor Recherche oder Auftrag, eine deutsche Synchro zu belegen."
---

# Synchro belegen

**Wann:** Deutsche Synchro eines Titels belegen: vor jeder Beleg-Recherche und jedem Beleg-Auftrag.

**Kern:**
- Synchronkartei-Eintrag (Firma + Sprecher; Titel, Staffel, Folgenbereich passen) = deutsche Tonspur belegt, `dubConfidence` high.
- Ohne Synchronkartei: TV-Programmdaten „Deutsche TV-Premiere“ = normal; fernsehserien.de und wunschliste.de nur als Hinweis.
- Suche über alle Typen (Serie, Film, Special, OVA) und alle Titelvarianten; kein Treffer ist kein „nein“.
- Bericht je Titel: Quellen mit URL, Zitat ≤ 12 Wörter, Abrufdatum, Gegenprobe, Liste der nicht erreichten Quellen.

**Harte Regeln:**
- Eine Titelangabe belegt keine Folge; Tonspurliste für den ganzen Titel gilt nur bei Filmen.
- Ein Lauf mit blockierten oder fehlgeschlagenen Aufrufen ist nicht verwertbar: Nichtauskunft ist kein Befund.
- Ein Beleg gilt nur für die genannte Staffel.
- Ankündigung mit Datum: ab diesem Tag ein Beleg, bis eine spätere Messung sie widerlegt. Ohne Datum („Synchro-Termin: noch offen“, Hell Mode, 30.12.2026) belegt sie nur, dass eine Synchro kommt. Termin und Hinweis im Artikel immer mitlesen; war eine Quelle falsch gelesen, alle Titel prüfen, die sie nennen.
- Erster Schritt jedes Laufs ist die Netzprobe (Stand 16.12.2026): WebFetch auf je eine Seite von `de.wikipedia.org`, `api.themoviedb.org` und `www.justwatch.com` oder ein Repo-Werkzeug, das wirklich abruft; Einzelheiten in Teil 2, vor dem Lauf lesen.
- curl ist für Bauer verboten (`.claude/agents/bauer.md:13`); die Synchronkartei ist laut Teil 2 untersagt (`docs/wissen/quellen.md`), dort nachlesen, bevor sie angesprochen wird.

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-stufen-und-suche.md](teil-1-stufen-und-suche.md) — Beleg-Stufen, Suche über alle Typen und Titelvarianten, Anime2You-Suche; lesen vor jeder Beleg-Recherche.
- [teil-2-lauf-und-folgestellen.md](teil-2-lauf-und-folgestellen.md) — Rest: wann ein Lauf zählt, Erster Schritt jedes Laufs (Netzprobe, Stand 16.12.2026), Eichfall Nezha, Folgestellen beim Umhängen von Belegen, Handbeleg-Block mit Lücken-Titel, Beleg gilt nur für die genannte Staffel; lesen vor jedem Lauf (Netzprobe) und beim Auswerten und Eintragen.
