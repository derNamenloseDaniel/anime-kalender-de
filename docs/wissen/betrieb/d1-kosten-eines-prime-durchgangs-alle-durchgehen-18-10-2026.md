## D1-Kosten eines Prime-Durchgangs „Alle durchgehen“ (18.10.2026)

- Umfang (Meldungskopie, Stand 12:57 UTC): Durchgang 12:16–12:35 UTC, 29 Adressen, 139 Meldungszeilen, 426 Rohfolgen.
- Verbrauch (`d1-verbrauch.yml`, UTC-Tag seit 00:00): Lauf 39126558165 (12:15 UTC) 362.653 gelesen / 4.441 geschrieben, Lauf 39127790297 (12:33 UTC) 366.601 / 7.573. Der Durchgang kostete also rund 4.000 Lese- und 3.100 Schreibzeilen, je Adresse etwa 140 und 110.
- Hochrechnung gegen das Kontingent (5 Mio. Lesen, 100.000 Schreiben je Tag): Schreiben begrenzt, rund 900 Adressen pro Tag ohne andere Last; bei der heutigen Grundlast (~8.000 Schreibzeilen bis 13 UTC) bleibt Platz für mehrere volle Durchgänge.
- Ein zusätzlicher Meldungskopie-Lauf (`meldungskopie.yml`, 12:57 UTC) fiel in dasselbe Fenster: Lauf 39130682076 (13:16 UTC) zeigte 553.567 gelesen, also rund 187.000 mehr — fast alles der Export. Eine Kopie nur für eine einzelne Kennung zu ziehen ist deshalb teuer; der nächtliche Lauf reicht, wenn es nicht eilt.
