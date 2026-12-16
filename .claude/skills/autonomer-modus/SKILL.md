---
name: autonomer-modus
description: "Wenn Daniel selbstständiges Arbeiten über einen Zeitraum aufträgt („autonomer modus bis 20 uhr“), auch bei „start“ allein: Wecker, Ablauf je Wachphase, Arbeitsquellen, Rückfragegrenzen."
---

# Autonomer Modus: der erste Handgriff ist der Wecker

## Warum es diesen Skill gibt

Am 06.09.2026 um 08:02 Uhr lautete der Auftrag: *„autonomer modus bis 20 uhr, entscheide
selbst was dem projekt am meisten hilft, und arbeite dann dran."* Gearbeitet wurde bis
**10:30 Uhr**. Daniels nächste Nachricht kam um **19:16 Uhr**: *„du hast vor 9h aufgehört zu
arbeiten."*

Dazwischen lagen **acht Stunden und sechsundvierzig Minuten**, in denen nichts geschah — nicht
weil die Arbeit ausging (der Footer führte weiter offene Punkte, Läufe warteten auf
Auswertung), sondern weil **niemand mich wieder angestoßen hat**.

Das ist der ganze Fehler, und er ist mechanischer Natur: Ein Turn endet, wenn die Antwort
steht. Ohne einen Wecker gibt es keinen nächsten. Ein Vorsatz („ich arbeite dann weiter")
ersetzt ihn nicht — er ist genau das „als nächstes mache ich X", das die Arbeitsregeln als
Abbruch benennen.

**Also: Der Wecker wird gestellt, bevor die erste Aufgabe angefasst wird.**

## Wann

Wenn Daniel selbstständiges Arbeiten über einen Zeitraum aufträgt („autonomer modus bis 20 uhr“), auch bei „start“ allein. Der erste Handgriff ist der Wecker, vor jeder Recherche.

## Schritte

1. **Wecker stellen, sofort:** Endzeit bestimmen (Systemzeit aus dem Vermerk am Prompt), Wecker setzen (`autonomer-schritt-1-wecker-stellen.md`).
2. **Wachphase:** Zeit prüfen; Stand einsammeln ohne zu raten, beginnend mit dem Lesestapel (`.claude/dirigent/lage.md` ganz, erste 30 Zeilen `.claude/dirigent/protokoll.md`, `daniel-zum-abarbeiten/stand.md` bis Ende „In Arbeit“; Markdown über 5 KB nie ganz lesen); Arbeit verteilen und delegieren, Regeln aktuell halten (`autonomer-schritt-2-*.md`).
3. **Nächsten Weckruf setzen**, nach jedem Turn neu; die Antwort an Daniel steht nach dem Wecker (`autonomer-schritt-3-weckruf.md`).
4. **Arbeit finden,** wenn die Liste leer ist; Rückfragegrenzen, Melden und Beenden (`autonomer-schritt-4-arbeit-grenzen-ende.md`).

## Harte Regeln

- Der Modus erweitert den Handlungsspielraum, nicht die Erlaubnisse: was sonst vorher gefragt wird, wird auch hier gefragt.
- Eine leere Liste ist kein Grund aufzuhören.
- Während der Arbeit still melden, am Ende belegt; ohne gesetzten Wecker nie den Turn beenden.

## Teile

- [autonomer-schritt-1-wecker-stellen.md](autonomer-schritt-1-wecker-stellen.md) — Endzeit bestimmen, Wecker setzen, Übernahme vom Orchester
- [autonomer-schritt-2-stand-einsammeln.md](autonomer-schritt-2-stand-einsammeln.md) — Zeit prüfen, Stand einsammeln (Lage, status.md, Läufe, Kennzahlen, rote Statusanzeigen)
- [autonomer-schritt-2-cloud-ticket-regeln.md](autonomer-schritt-2-cloud-ticket-regeln.md) — Cloud-Aufträge, Ticket-Board angleichen, Regeln aktuell, delegieren
- [autonomer-schritt-3-weckruf.md](autonomer-schritt-3-weckruf.md) — dynamischer Wecker nach jedem Turn, Minutentakt, Wahl der Frist
- [autonomer-schritt-4-arbeit-grenzen-ende.md](autonomer-schritt-4-arbeit-grenzen-ende.md) — woher die Arbeit kommt, was nie ohne Rückfrage geht, Melden, Beenden, die zwei Fehler
