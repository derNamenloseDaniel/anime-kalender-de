# Zug-Probe: alter roter Lauf löste falschen Halt aus (18.12.2026)

## Befund

`probeFertig` (`tools/zug-fahrt.mjs`) nahm mit `.find(rot)` den neuesten ROTEN Kettenlauf unter den letzten 10 auf `zug-fahrt`, nicht den Lauf des aktuellen Fahrt-Kopfs. Fahrt-PR #7292 (Kopf c399a1339) war an Lighthouse rot (Lauf 50356458960), die Probe „main allein“ (#7294) lief grün. Der rote Lauf war inzwischen per `gh run rerun --failed` neu gestartet (Versuch 2, nicht mehr rot). `zug-fahrt` (Lauf 50361823344) fand deshalb einen alten roten Lauf vom Morgen (Kopf a48b2ed2f) und setzte einen falschen Halt („Schuldsuche ohne eindeutigen PR“). 7292 wurde im Versuch 2 grün; der Halt wurde von Hand gelöscht.

## Fix

Die Schuldsuche bewertet nur den neuesten Kettenlauf auf `zug-fahrt` (`ketteLaeufe(...).at(0)`). Ist er nicht rot (grün, läuft, neu gestartet), gibt es kein Urteil und keinen Halt, nur die Logzeile „Probe fertig, Fahrt-Kopf <sha> nicht rot (<Zustand>): nichts zu tun“. Test: `tools/zug-fahrt.test.mjs` (neuester Lauf `in_progress`/Versuch 2, älterer `failure` mit anderem Kopf); Mutationen in `tools/mutationen/zug-fahrt.json`.

Andere Stellen geprüft: `ketteLaeufe` hat nur noch `start` (`.some(status !== completed)`, ein Lauf unter den letzten 10, der noch läuft, hält die Fahrt an: die vorsichtige Richtung, keine Falle). `zugStandBeleg` filtert nach `--commit <Kopf>`, `urteil`/`urteilBeiHalt` arbeiten mit der Lauf-Nummer des Auslösers.

## Regel

Einen Fahrt-Kettenlauf nie von Hand neu starten (`gh run rerun`): die Fahrt wiederholt selbst (`wiederholeFahrtKette`, einmal je Fahrt-Kopf). Ein Handstart erzeugt Versuch 2 und verwirrt jede Stelle, die „den roten Lauf“ sucht.
