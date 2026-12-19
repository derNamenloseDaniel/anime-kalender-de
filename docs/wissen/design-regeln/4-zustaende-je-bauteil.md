## 4. Zustände je Bauteil

Zustände von links nach rechts stärker: Ruhe → Hover → Fokus → Gewählt/Aktiv → Deaktiviert. Hover ändert **eine** Stufe (Fläche eins höher
oder Rand von `rand` auf `leise`), nie Fläche und Rand und Text zugleich; der Übergang bleibt ≤ 150 ms.

| Bauteil | Ruhe | Hover | Fokus (Tastatur) | Gewählt / Aktiv | Deaktiviert |
|---|---|---|---|---|---|
| Primärknopf (Fertig, Filter am Handy, Abonnieren) | `bg-ak-akzent text-ak-auf-akzent` fett | `bg-ak-akzent-hover` | Ring `ak-fokus` | — (ein Primärknopf je Ansicht) | `opacity-45`, kein Zeiger, `aria-disabled` |
| Sekundärknopf (Merken, Teilen, Zurücksetzen) | `border-ak-rand bg-ak-flaeche text-ak-text` | `border-ak-leise bg-ak-flaeche-2` | Ring | gedrückt: `bg-ak-flaeche-3` | wie oben |
| Tertiär / Textknopf (✕, Pfeile, „weitere Schreibweisen“) | `text-ak-leise`, kein Rand | `text-ak-text bg-ak-flaeche-2` (rund) | Ring | — | wie oben |
| Reiter, Segment, Navigation (eins von n) | `text-ak-leise` | `text-ak-text` | Ring | `bg-ak-gewaehlt text-ak-auf-gewaehlt` fett + `aria-pressed`/`aria-current`; Navigation: Unterstrich 2 px `ak-gewaehlt` + `text-ak-text` | wie oben |
| Filter-Pille (mehrere von n, mit Gegenteil) | `border-ak-rand text-ak-text` | `border-ak-leise` | Ring | ja: Rand 2 px `ak-gut`, `bg-ak-gut-grund`, fett; nein: Rand 2 px `ak-fehler`, `text-ak-fehler-text`, durchgestrichen, ⊘ (`filter/pille-zustand.ts`) | wie oben |
| Link im Text | `text-ak-link` unterstrichen | `text-ak-text`, Unterstrich bleibt | Ring | `aria-current` wie Navigation | — |
| Kachel, Karte (Kalender, Datenbank, Saison) | `border-ak-rand bg-ak-flaeche` | `border-ak-leise`, Cover 100 % (Vergangenes) | Ring | geöffnet: Rand `ak-akzent` 2 px (`ring-ak-akzent`) | Vergangenes: Bild 50 %, Text `ak-leise` |
| Listeneintrag (TV-Kasten, Reihe, Suchtreffer, News) | ohne Rand, `text-ak-text` | `bg-ak-flaeche-2` | Ring **innen** (`-outline-offset-2`, sonst wird er abgeschnitten) | `aria-selected` + `bg-ak-flaeche-2` + Marke links 3 px `ak-akzent` | `opacity-45` |
| Schalter (Toggle) | Bahn `ak-rand`, Knauf `ak-flaeche` | Bahn `ak-leise` | Ring | Bahn `ak-akzent`, Knauf `ak-auf-akzent`, `aria-checked` | `opacity-45` |
| Eingabefeld | `border-ak-rand bg-ak-flaeche placeholder:text-ak-sehr-leise` | `border-ak-leise` | `border-ak-akzent` + Ring | — | `opacity-45` |

Fokus (umgesetzt 14.10.2026): **eine** Regel `:focus-visible { outline: 2px solid var(--ak-fokus); outline-offset: 2px }` in `web/src/styles.css` (Layer `base`),
Bauteile setzen nichts und schalten den Umriss nie ab (`tools/design-fokus.test.mjs` in `check:logic`; verboten `outline-none`, `outline-hidden`, `outline-0`, `outline-transparent`, auch mit Präfix); Einträge in Scrollflächen: `focus-visible:-outline-offset-2`,
Karten mit sr-only-Knopf: `has-[.ak-oeffnen:focus-visible]:outline-*`; Ausnahme `tabindex=-1` (nur Skript-Fokus). `ring-*` nicht für Fokus (box-shadow kollidiert mit Rändern und `ak-katalog-glanz`). Deaktiviert: `disabled:opacity-45 disabled:cursor-default`,
immer dieselbe Stufe. Der Klick-Modus entfiel am 04.11.2026 (ein Tipp wählt, zwei schließen aus, drei lösen): die Farbe des Zustands ist die Farbe der
Pille, ⊘ ist das zweite Merkmal.
