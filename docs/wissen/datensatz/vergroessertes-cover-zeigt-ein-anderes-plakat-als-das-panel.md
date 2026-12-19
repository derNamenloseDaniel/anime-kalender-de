## Vergrößertes Cover zeigt ein anderes Plakat als das Panel (Ishura, 08.10.2026)

Daniel (18:20): Ishura (`/t/14933/`), Klick aufs Cover im Panel — ein anderes Bild als im Panel. Ursache: Das Panel zeigt das
AniList-Cover (`large`, 460 px, hier das Gruppenbild); die Vergrößerung blendet das TMDB-Plakat aus `synopses/<n>.json` (`cg`) darüber,
und `fetch-tmdb-poster.ts` wählt je Titel das **größte Hochformat** (japanisch vor schriftlos vor deutsch vor englisch) — bei Ishura
das Key Visual mit Totenschädel und Schriftzug 異修羅, ein anderes Motiv derselben Serie (TMDB 220286, Zuordnung stimmt). Keine Verwechslung
über MAL/aniSearch; die 1.833 Titel mit TMDB-Plakat sind alle so gewählt, wie oft das Motiv abweicht, war nicht gezählt.
Stichprobe (15 Titel, dHash 9 × 8 zwischen AniList `small` und TMDB `w92`): 6 gleiche Motive mit Abstand 4–16, 9 andere mit 23–38.

Behoben in der Seite (`detail/cover-gleich.ts`): Vor dem Überblenden werden beide Kleinstbilder (zusammen unter 10 KB, nur beim Öffnen)
per dHash verglichen; erst ab Abstand ≤ 18 kommt das große Plakat, sonst bleibt das AniList-Cover — unschärfer, aber dasselbe Bild.
Beide CDNs erlauben `crossOrigin` (geprüft mit `Origin`-Kopf). Besser und noch offen: im Bau unter allen TMDB-Plakaten das dem
AniList-Cover ähnlichste wählen (statt des größten) und `cg` nur dann schreiben — dann gibt es für mehr Titel ein scharfes gleiches Bild
und die Prüfung im Browser entfällt.
