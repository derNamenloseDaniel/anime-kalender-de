# Was Daniel prüfen soll, wird vorher selbst geprüft — Grenze, reale Fälle, Verwandtes

Teil 2 von 3 des Skills `selbst-testen-vor-der-bitte`; Einstieg: [SKILL.md](SKILL.md).

## Wo die Grenze liegt

Diese Regel verlangt **nicht**, das Unmögliche zu testen. Was Daniels Konto, sein Bildschirm
oder sein Urteil braucht, kann nur er beantworten — genau dafür ist die Bitte da. Sie verlangt,
dass **der Weg dorthin** trägt.

Auch kein Grund zum Zögern: Lieber eine geprüfte Bitte zu viel als eine Aufgabe, die still
liegen bleibt. Die Regel senkt die Zahl der Bitten nicht, sie erhöht ihre Trefferquote.

## Die zwei realen Fälle (23.08.2026, beide am selben Tag)

**Drei erfundene Amazon-Adressen.** Zur Prüfung von 101 Zugangsarten sollte Daniel drei Titel
ansehen. Die Adressen waren nach dem Muster gebaut, nicht aus den Daten geholt. Ergebnis: zwei
404, eine führte zu Bremsscheiben. **Ein `curl` mit Statuscode hätte alle drei gezeigt** —
zehn Sekunden.

**`befund: 'ja'` statt `'dub'`.** Eine frisch gebaute Erweiterung meldete an einen Worker, der
`['dub', 'kein_dub', 'weg']` erwartet. Daniel lud die Erweiterung neu, öffnete Amazon, klickte —
HTTP 400. **Ein einziger eigener Testaufruf hätte es gezeigt**, und die gültige Liste stand zwei
Dateien weiter im selben Repo.

Beide Fehler haben dieselbe Form: Nicht die Sache war falsch, sondern der Weg zu ihr — und
beide wären an der Prüffrage oben gescheitert.

## Verwandt

- `pruefen-und-belegen` — dort geht es um **Aussagen**, hier um **Bitten**. Der Unterschied ist
  der Auslöser: Dieser Skill greift, sobald eine Antwort einen Link, einen Befehl, einen
  Testfall oder eine Frage an Daniel enthält.
- Blatt `system-und-sicherheit` — wie ein Befehl aussehen muss, damit er bei ihm läuft. Ob er läuft,
  klärt dieser Skill.

## Eine schnelle Rückmeldung ersetzt keinen Test — sie verdeckt, dass er fehlt

Daniel am 26.08.2026, nachdem ich in derselben Sitzung erst schlecht und dann gut gearbeitet
hatte: „woher der sinneswandel das du plötzlich sicher gehen willst? vorhin bei extension
erweiterung stumpf immer weiter gearbeitet statt durchzutesten."

Der Unterschied lag nicht an der Aufgabe, sondern **am Rückkanal**.

**Bei der Erweiterung** lief es so: Er meldet einen Fehler, ich baue einen Fix, ich rolle aus,
er meldet den nächsten. Neun Fassungen an einem Vormittag. Seine Rückmeldung war mein Test —
und weil sie zuverlässig kam, entstand nie Druck, selbst zu prüfen. Die Arbeit lag bei ihm,
und **genau das fällt nicht auf**, solange die Rückmeldungen weiterlaufen.

**Bei der Messung** gab es diesen Kanal nicht. Ich konnte nichts ausliefern und abwarten; jedes
Ergebnis musste ich selbst lesen, um den nächsten Schritt zu planen. Die Gegenprobe war dann
kein zusätzlicher Aufwand, sondern der einzige Weg voran — und sie hat sofort getragen
(`getVideoMetadataByVideoId` sah nach einer Lösung aus und war ein Zwischenspeicher).

**Prüffrage, sobald jemand nach jedem Schritt zurückmeldet:** *Teste ich hier noch selbst, oder
lasse ich testen?* Ein Mensch, der nach jeder Fassung Bescheid gibt, ist kein Testlauf — er ist
jemand, dessen Zeit gerade verbraucht wird.

**Zwei Verstärker, beide am selben Tag belegt:**

- **Wer das Ergebnis kennt, sieht es auch dann, wenn es nicht da ist.** Bei der Erweiterung
  wusste ich, welche Zahl am Knopf stehen soll. Bei der Messung wusste ich gar nichts — also
  musste gemessen werden.
- **Je kleiner die Änderung, desto stärker die Einladung, den Gegentest zu lassen.** Ein
  Einzeiler, der offensichtlich stimmt, ist genau der Fall, in dem er am nötigsten ist.
