## Lücke in der Netflix-Melde-Zeile (4.24.20, 10.10.2026)

Nicht 4.24.19, sondern 4.24.17: `html.ak-icon-da .ak-durchlauf { margin-bottom: 52px }` (Freiraum über dem Icon) galt auch für die Knöpfe „↻ alle" und „▶ … prüfen" **im** Kasten und blähte die Melde-Zeile um 52 px auf (77 statt 29 px; Lücke zur „Anime-Kalender"-Pille). Fix: `html .ak-box .ak-durchlauf { margin-bottom: 0 }`; die Prime-Regeln aus 4.24.19 bleiben unberührt. Gemessen mit `check:netflix-kasten`-Kulisse.
