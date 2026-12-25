## Titel, die nur der Live-Stand kennt (25.12.2026)

Die gepackten Listen (`offene-*.js`) sind so alt wie das geladene Paket. Titel, die erst danach fällig werden, kommen beim Seitenaufbau nach: vom Worker (`?stand=1`) oder aus `prime-suche.json`. Zwei Stellen rechneten damit nicht:

- **Disney+:** Solche Titel lagen unter ihrer Adresse in der Liste, gesucht wird die Kennung. Außerdem suchte die Seite nur beim Aufbau, der Stand kommt später. Der Durchgang endete auf „Twisted-Wonderland: Episode of Savanaclaw“ nach zehn Sekunden mit „von Hand übernommen“ (Diagnosebericht: `eintrag: null`).
- **Amazon, Suchseite:** Der Hinweiskasten entsteht nur beim Aufbau, ein Takt läuft dort nicht (keine Titel-Kennung). Kam „Motto To Love-Ru: Trouble“ erst mit der frischen Liste, blieben nur Prüfliste und Ruhemodus stehen.

**Regel:** Wer eine Liste nachlädt, lässt die Seite danach noch einmal nach ihrem Eintrag suchen und benutzt denselben Schlüssel wie das Paket. Schon Gezeigtes oder Gelesenes bleibt stehen.

**Erkennungszeichen:** „Liste veraltet“ am Knopf und ein Kasten ohne Titel. Abhilfe ohne Fix: Erweiterung neu laden.

Tests: `extension/disney-stand-ziele.test.cjs`, `extension/amazon-suchseite.test.cjs` (letzter Abschnitt), `extension/disney-durchgang.test.cjs` (`zielOhneEintrag`); Mutanten: `tools/mutationen/extension-titel-nur-im-stand.json`.
