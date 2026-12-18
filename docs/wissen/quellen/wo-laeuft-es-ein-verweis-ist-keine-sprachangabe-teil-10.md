<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 10 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
- **Betroffene** (Stand `dub-confirmed.yaml` 12.10.): 796 Belegzeilen mit Kanal-Warnung und Ja ohne `zweiteQuelle` = 524 Adressen = **355 Titel**. Davon aus der Zeit vor
  4.20.10 (`checkedAt` bis 14.09., die Datei nennt keine Version): 339 Zeilen = 180 Adressen = 161 Titel. Die 105 Titel aus der Liste von PR 991 liegen alle darunter.
- **Gegenprobe** ohne neue Messung (`data/prime-zugeordnet.json`, je Folge, Meldungen ab 28.09.): 176 Adressen mit Deutsch, **3 nie Deutsch** (Hell Mode 185262,
  There’s No Freaking Way I’ll Be Your Lover 184591, Akame ga Kill 20613), 345 ohne Meldung. 65 der 105 aus PR 991 sind nicht bestätigt, 40 schon.
- **Prüfliste:** Es gab schon eine Wiedervorlage, `data/erneut-melden.yaml` (`tools/erneut-melden.mjs`). Sie nahm Kanal-Titel aus (30.09.2026: ihr Nein erzeugt keinen Beleg,
  die Liste liefe endlos). Jetzt gilt `kanal: true`: **195 Titel** stehen mit `seit: 2026-10-13`, Vorrang 1 (145: Beleg von vor 4.20.10 oder Gegenprobe widerspricht) und
  2 (50). Weitere 9 Titel ohne Gegenprobe (darunter Hell Mode) haben keinen Prime-Weg im Bestand und lassen sich nicht öffnen. Der Prime-Durchgang sortierte alphabetisch; `akPrimeVergleich()` (`extension/prime-titelseite.js`, 4.30.4) stellt Einträge mit `vorrang` davor.
- **Löst eine neue Messung den alten Beleg ab?** Ein Ja ja: Es kommt als jüngerer Block derselben Adresse, `verschmelze()` nimmt den neueren. Ein Nein nein: Die Meldung
  einer bekannten Adresse ohne Folgenbefund wurde ausgelassen (`kanalOhneAussage()`), das alte Ja blieb unter der Sperre liegen. Seit jetzt schreibt `fetch-pruefungen.ts`
  auf einer Adresse mit altem Kanal-Ja auch das Nein, und jede Kanal-Meldung trägt `kanalMessung: ja|nein`. Das Feld zählt nicht als Urteil (kein `dub: false`, das
  `check:logic` für Kanal-Titel verbietet); wer die Regel später lockert, liest es statt des alten `dub: true`. Die Messung beendet auch die Wiedervorlage.
  Ein Nein löst das Ja ab (12.10.2026): `kanalJaAdressKerne()` zählt eine Adresse mit `kanalMessung: nein` nicht mehr, weitere Nein-Meldungen darauf schreiben keinen Block mehr, ein neues Ja schon (`check:logic`: `check-kanal-messung.ts`, Lauf über `tools/kanal-messung-mock.mjs`).
- **Auswertung:** `node tools/kanal-nachmessung-vergleich.mjs [--liste]` (Kern `tools/kanal-nachmessung.mjs`): je Adresse alt Ja, neu Ja/Nein/fehlt, Gegenprobe; die Zahl der
  Abweichungen (alt Ja, neu Nein) trägt Daniels Entscheidung. Messung frühestens am 13.10.2026 nach 02:00 (Leselimit).

**Und der Beleg nimmt die Seite, auf der gemeldet wurde.** Eine Meldung trägt zwei Adressen:
`url` ist der Eintrag der Prüfliste (bei einem Staffelwechsel die Seite von Staffel 1),
`seiten_kennung` die Seite, die wirklich angesehen wurde — **für neue Meldungen**. Im
**Altbestand** vor dem 17.09. gilt das nicht verlässlich, gemessen am 18.09.2026: Bei
Arifureta und Babylon war die „Seitenadresse" in der Notiz richtig und die `url` fremd, bei
Clannad genau umgekehrt (Seitenadresse = veraltete Startseite nach einem Staffelwechsel).
Eine Massenumstellung auf die Seitenadresse hätte Clannad und After Story von richtig auf
falsch gedreht. Welche Kennung stimmt, entscheidet dort nur der Titel im Kopfblock der
Seite (`tools/prime-geteilte-adressen.mjs`, misst und schreibt nichts). Bis zum 17.09.2026 schrieb der
Import `url`; weicht die Adresse von `seiten_kennung` ab, nimmt er jetzt diese, egal welche Staffel (ab 02.11.2026; zuvor nur ab Staffel 2, Higurashi Kai), und die Staffel bestimmt
`staffelNummern()` über die Namen der Reihe (auch „Golden Kamuy 4", „Final Season").
Die Erweiterung schickt `titelId` nach einem Staffelwechsel nicht mehr mit (4.20.24).
**Dasselbe galt für die Rohfolgen** (17.09.2026): Sie lagen im Worker nur unter `url`. Vinland
Saga Staffel 2 wurde so der Seite von Staffel 1 zugeordnet (`B0C55SJB1W`, nur Japanisch) und
stand mit „DE ✓" im Panel; das Aufräumen je Adresse löschte außerdem die offenen Folgen der
zuerst gemeldeten Staffel. Seit Migration 030 trägt `prime_folge` die `seiten_kennung`, der
Zuordner reicht sie als `seite` durch, und der Bau nimmt sie, wenn ein Handbeleg die Adresse
einem anderen Titel zuschreibt. Ohne Seitenkennung (Altbestand) wird eine solche Zuordnung
übersprungen.

Prime Video führt zweierlei unter derselben Oberfläche: eigene Inhalte („In Prime enthalten",
`benefitId: "Prime"`) und **Kanal-Abos** wie ADN, aniverse oder Crunchyroll, die man dort
dazubucht. Der Unterschied entscheidet, ob die Tonspur-Angabe etwas taugt.
