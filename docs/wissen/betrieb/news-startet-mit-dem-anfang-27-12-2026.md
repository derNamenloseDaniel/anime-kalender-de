## News startet mit dem Anfang: Kopfdatei und Paket geteilt (27.12.2026)

Befund: Nach dem Neubau der Seite lag News live bei 2,8 s (Lauf 52166250647: 2796, 2764, 2961 ms). Vor dem größten Bild kamen 24 KB Meldungen, von denen der erste Bildschirm ein Zehntel zeigt.

**Änderung**

- **Kopfdatei:** `news-kopf.json` trägt die großen Kacheln (für heute und morgen, mit und ohne Ecchi) und die neueste Ausgabe; Kino und übrige Tage stehen in `news-rest.json` (`pipeline/lib/news-kopf-teilen.ts`). 26 → 4 KB gzip. Die Zahlen an den Filtern stehen je Tag in der Kopfdatei (`shared/news-teil.ts`) und stimmen von Anfang an.
- **Nachladen:** Zwei Bilder des Browsers nach dem großen Bild (`use-bild-gezeichnet.ts`), also vor den vollen Dateien. Mit der 200-ms-Prüfung der Bildfreigabe stritt der Rest mit ihnen um die Leitung, und die älteren Tage kamen eine Sekunde später als vorher.
- **Kein Sprung:** Das Kino hält seinen Platz (`KinoPlatz`). Mit Favoriten (Kasten über der Liste) oder später als am Tag nach dem Bau wartet die Seite auf beide Dateien; das Skript im Kopf holt sie dann zusammen.
- **Paket:** Kino und aufgeklappte Meldungen samt Beleg-Fenster kommen mit dem Rest (`news-spaet.tsx`), nicht erst beim Klick: Ein alter Tab fände sie sonst nach einem Deploy nicht. Der Patch-Notes-Dialog bleibt im Paket (Daniel, 16.12.2026), kennt aber nur noch die ausgelieferten Kennungen (410 statt 956).

**Messung** (derselbe Rechner, alt und neu im Wechsel, Median; Aufbau wie in [das größte Bild zuerst](news-und-entdecken-das-groesste-bild-zuerst-27-12-2026.md)):

| Stand | Lighthouse LCP | gedrosselter Browser LCP | ältere Tage da |
|---|---|---|---|
| alt | 2629 | 2112 | 2570 |
| nur Kopfdatei | 2476 | 1964 | 2437 |
| nur Paket | 2639 | 2040 | 2502 |
| beides | 2473 | 1908 | 2397 |

Fertig geladen ist die Seite bei 360 und 1280 px pixelgleich, auch aufgeklappt und mit Filter; CLS 0.

**Geprüft und verworfen:** Das Vorlade-Skript vor das Stylesheet ziehen (ein Inline-Skript wartet auf ein Stylesheet davor). Die Abrufe starten 90 ms früher, der LCP blieb in Lighthouse und im gedrosselten Browser gleich, die Leitung ist mit dem Start-Bündel voll.

**Offen: die nächste Stufe.** Lighthouse rechnet in Stufen von 150 ms. An den aufgezeichneten Artefakten nachgerechnet, fällt die nächste erst, wenn vor dem Bild weitere 26 KB fehlen. So viel steckt nur noch im Start-Bündel (140 KB): zuerst der Kalender darin (rund 19 KB). Ein vorgerendertes erstes Bild hilft nach der Messung vom selben Tag nicht, weil die Skripte weiter mitzählen.
