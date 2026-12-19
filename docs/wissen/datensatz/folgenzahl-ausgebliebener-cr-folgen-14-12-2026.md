## Folgenzahl ausgebliebener CR-Folgen (14.12.2026)

`crunchyroll-dub.json` führt eine Serie oft unter mehreren Adressen (219 von 774 Serienkennungen; bei 75 steht der älteste Eintrag vorn). `folgenBeimAnbieter` nahm den ersten Treffer: Psyren F7 trug „2 Folgen verfügbar“ statt 6. Jetzt `pipeline/lib/folgen-beim-anbieter.ts`: frischester Dub-Eintrag, dazu DEDE-Folgen aus `crunchyroll-neu.json`, Maximum; Dub-Eintrag über 14 Tage ohne Katalogbeleg ergibt null. Offene Vermerke bekommen die Zahl bei jedem Lauf nachgeführt. Test: `pipeline/check-folgen-beim-anbieter.ts`.
