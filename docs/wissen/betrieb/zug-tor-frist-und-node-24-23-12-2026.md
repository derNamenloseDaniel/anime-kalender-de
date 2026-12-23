## Zug-Tor: „Frist reicht nicht“ war meist eine Hängepartie (23.12.2026)

- `ps -o comm=` nennt den Haupt-Thread; unter Node 24 (Runner ubuntu-26.04, Nacht-Merger ohne `setup-node`) heißt er „MainThread“. `einzel-sperre.mjs` hielt das eigene Ticket für tot, `bau-vergleich-module.test.mjs` hing bis zur Frist (Läufe 51327914075, 51339417589). Linux liest jetzt `/proc/<pid>/cmdline`. Die PR-Kette läuft mit Node 22 und sah es nicht.
- Zeigt das Tor genau eine Prüfung als nicht geschafft, die sonst 1 s braucht: sie hängt. Nachstellen in der Kapsel mit derselben Node-Version wie der Merger.
- `abhaengigkeits-graph.mjs`: Nennungen anderer `*.test.*`-Dateien sind keine Kante. Beispielpfade in Testdaten, die es wirklich gibt, zusammensetzen (`['web', 'src', 'App.tsx'].join('/')`).
- Offen: `update-branch` mit HTTP 422 (Issue 7896, Kommentar).
