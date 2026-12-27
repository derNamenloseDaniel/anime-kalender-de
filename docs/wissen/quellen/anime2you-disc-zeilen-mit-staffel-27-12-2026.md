## Anime2You: Disc-Zeilen mit Staffel und Ausgabe (27.12.2026, N147)

Die Übernahme der Claude-Lesungen verwarf 65 Disc-Zeilen (40 davon künftig), obwohl Titel, Tag und Ausgabe richtig gelesen waren. Elf Termine von Februar bis April 2027 trug N143 von Hand nach. Drei Ursachen, jetzt gelöst in `pipeline/lib/anime2you-disc-zeile.ts`:

- **Die Staffel steht nur im Zitat** („Spy x Family“, Zitat „– Staffel 2 (Gesamtausgabe …) 19.02.“): `discZeile` liest das Produkt aus dem Zitat, in einer Liste nur die eigene Zeile.
- **Mehrere Staffeln tragen denselben deutschen Namen** (Mushoku Tensei, Tsukimichi): die Zahl in den übrigen Namen entscheidet, „Staffel 1“ ist der eine Titel ohne Zahl.
- **Kurzname** („BOFURI – Staffel 2“, „The 100 Girlfriends – Staffel 2“): nur ab Staffel 2 und nur, wenn alle Serien dieses Anfangs denselben Grundnamen tragen.

Bewusst weiter ohne Termin:

- Staffelbereiche („Pokémon – Staffel 17 bis 19“), Filmboxen („Dragon Ball Z – Movies Box“), Bundles, „inklusive Film“, „Part 2“.
- Kurzname mit Staffel 1: „Ascendance of a Bookworm – Staffel 1“ träfe den Titel von 2026, weil der Bestand die Serie von 2019 nicht führt (Gegenprobe über alle Titelnamen).
- „Spice and Wolf – Staffel 2“: zwei Reihen beginnen so (2008 und Neuauflage 2024).
- Titel, die nur in `public/data/ohne-synchro.json` stehen (Apothekerin-Film): Ein Termin bräche den Bau, der Titel muss erst über `data/curated-ids.json` in den Bestand.

**Kaufweg:** Die Bestandsprüfung `disc-ohne-produktseite` stellt bei einer neuen Disc ohne Produktseite den ganzen Titel zurück, ab vier Titeln steht der Bau. Darum:

- `pipeline/lib/anime2you-disc-kauf.ts` liest beim Abruf den Link jeder Tabellenzeile (AKIBA PASS, AniMoon, polyband, Amazon; ohne Partner-Kennung) und die eine Produktseite eines Einzelartikels. Er steht als `kauf` am Vorschlag und wird `buyUrl`. Probe an 17 Artikeln: 73 von 88 Disc-Lesungen, alle richtig.
- Ohne Link hält Phase 08 nur den neuen automatischen Disc-Termin zurück, nicht den Titel (`discsOhneKaufweg`): Warnung im Lauf, Eintrag `ohneKaufweg` in `data/proposals/nicht-zugeordnet.json`. Ein Handeintrag mit `buyUrl` macht daraus einen Termin.
- Lesungen von vor dem 27.12.2026 tragen keinen Link, ihre neuen Zuordnungen brauchen einen Handeintrag.
