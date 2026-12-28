## Handwege an Titeln nur bei aniSearch (28.12.2026, N206)

- **Ursache (gemessen am Probebau, Spur je Handadresse):** `schliesseWegeAb` begrenzt Titel nur bei aniSearch (Kennung ab 10000000) und eigene Titel auf belegte Wege, damit kein vom Namen erratener Weg bleibt. Belegt hieß nur: Handbeleg in `data/dub-confirmed.yaml`. Der YouTube-Weg zu 10019036 (Infamomo) überstand alles davor und fiel erst dort.
- **Regel jetzt:** Ein Stream aus `data/watch-links.yaml` oder `data/verweise-von-hand.yaml` gilt dort als belegt (`handwegSchluessel` in `pipeline/lib/handwege.ts`), mit `herkunft: 'handbeleg'`. Ein Nein-Handbeleg geht vor. Über den Ton sagt der Eintrag nichts.
- **Meldung am Bauende:** „Handwege: N von M Einträgen stehen am Titel“ mit Gründen; ohne bekannten Grund als WARNUNG mit Kennung und Adresse (`pipeline/bau/13-16-handwege.ts`).
- **Zählung (Bau auf `ef1c01eecf`):** 124 Einträge, 12 ohne Wirkung. Nur 10019036 fiel still. Absicht: 123074 (5 Einträge, kein Anime), 169579 und 181951 (noch ohne Synchro), 6702, 21175 und 21698 (Seite tot oder gesperrt), 20954 (Nein-Handbeleg).
- **Synchro-Belege:** `erstausgabe-von-hand.yaml` 363 von 363 am Titel; `synchro-von-hand.yaml` 6 von 7 (123074, Absicht). Ein Ja in `dub-confirmed.yaml` ganz ohne Weg meldet `check-ja-hat-weg-bestand.ts`.
- **Offen:** 10021059 (Star Wars: Visionen, Die Reise zum dunklen Kopf) hat keinen Eintrag: Der Artikel zum Start bei Disney+ nennt keine Sprache. aniSearch führt deutsche Sprecher, aber keinen Anbieter.
