/**
 * Treffer des Leser-Wächters (`pr-nachrechnen-bot-pfade-leser.mjs`), die eine Bot-Datei nur nennen, aber im echten Repo nicht lesen
 * (Handdurchsicht 21.10.2026; Löschprobe des Prüfers: alle Bot-Dateien der Liste gelöscht, Kette unverändert grün). Form `Datei|Eintrag`.
 */
const WEGWERF_WURZEL = {
  'tools/akroot-schreibziel.test.mjs': ['daniel-zum-abarbeiten/listen/22-belege-ohne-fundstelle.md', 'daniel-zum-abarbeiten/listen/23-nur-originalton.md'],
  'tools/bestand-handbelege-schritt.test.mjs': ['data/meldungen-uebernahme.json', 'data/meldungen-zurueckgestellt.json'],
  'tools/briefkasten-wache.test.mjs': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md', 'data/meldungen-liegen.json', 'data/meldungen-uebernahme.json', 'data/meldungen-zurueckgestellt.json'],
  'tools/briefkasten-wache-lauf.test.mjs': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md', 'data/meldungen-zurueckgestellt.json'],
  'tools/disney-staffeln-eine-kennung.test.mjs': ['data/meldungen-liegen.json'],
  'tools/prime-bekannt.test.mjs': ['data/meldungen-liegen.json'],
  'tools/dringend-zuerst.test.ts': ['data/source-health.json'],
  'tools/fund-schonen.test.mjs': ['data/source-health.json'],
  'tools/link-check-ende.test.ts': ['data/source-health.json'],
  'tools/link-nie-abrufen.test.ts': ['data/source-health.json'],
  'tools/meldungen-eingrenzen.test.mjs': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md', 'data/meldungen-uebernahme.json', 'data/meldungs-auffaelligkeiten.json'],
  'tools/meldungen-stapel.test.mjs': ['data/meldungen-uebernahme.json'],
  'tools/nur-artikel.test.mjs': ['data/wiedervorlage.json'],
  'tools/quellen-aufsetzen.test.mjs': ['data/source-health.json'],
  'tools/quellen-gesundheit.test.ts': ['data/source-health.json'],
  'tools/quellen-pr.test.mjs': ['data/source-health.json'],
  'tools/sammler-einzeln.test.mjs': ['data/source-health.json'],
  'tools/wache-urteil.test.mjs': ['data/source-health.json', 'daniel-zum-abarbeiten/archiv/wache-auswertung'],
  'tools/wache-auswertung-dateien.test.mjs': ['daniel-zum-abarbeiten/archiv/wache-auswertung'],
  'tools/cr-suchwerkzeuge.test.mjs': ['data/anbieter-vorschlaege.json'],
  'tools/workflows-beleg.test.mjs': ['data/anbieter-vorschlaege.json', 'data/source-health.json'],
  'tools/worker-rohfolgen-rettung.test.ts': ['data/prime-kanal-aussortiert.json'],
  'pipeline/check-anisearch-marke-nachziehen.ts': ['data/source-health.json'],
  'pipeline/check-adn-kalender-lauf.ts': ['data/source-health.json'],
  'pipeline/check-cartoon-reihen-lauf.ts': ['data/source-health.json'],
  'pipeline/check-cover-liste.ts': ['daniel-zum-abarbeiten/listen/cover-ohne-tmdb.md'],
  'pipeline/check-meldungen-liste.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'],
  'pipeline/check-fetch-pruefungen-staffelseite.ts': ['data/meldungen-liegen.json'],
  'pipeline/check-meldungen-liegen.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md', 'data/meldungen-liegen.json'],
  'pipeline/check-titel-unter-mehreren-lauf.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md', 'data/meldungen-liegen.json'],
  'pipeline/check-staffel-abschnitt-lauf.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md', 'data/meldungen-liegen.json'],
  'pipeline/check-nur-originalton-liste.ts': ['daniel-zum-abarbeiten/listen/23-nur-originalton.md'],
  'pipeline/check-lib-direkt-p.ts': ['daniel-zum-abarbeiten/listen/22-belege-ohne-fundstelle.md'],
  'pipeline/check-og-schaetz.ts': ['public/og/fassung.txt', 'public/og/schaetz.txt'],
  'pipeline/check-og-kennung.ts': ['public/og/fassung.txt'],
  'pipeline/check-kanal-aussortieren.ts': ['data/prime-kanal-aussortiert.json'],
  'pipeline/check-folgen-fremde-adressen-lauf.ts': ['data/folgen-zuordnung.json'],
  'pipeline/check-netflix-ohne-staffel-lauf.ts': ['data/folgen-zuordnung.json', 'data/meldungen-liegen.json', 'data/meldungs-auffaelligkeiten.json'],
  'pipeline/check-stumme-quellen.ts': ['data/source-health.json'],
  'pipeline/check-prime-gti-lauf.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'],
  'pipeline/check-prime-seite-fremde-folgen.ts': ['data/folgen-zuordnung.json'],
  'tools/tmdb-folgen-laufend.test.ts': ['data/source-health.json'],
  'pipeline/check-sammelartikel.ts': ['data/sammelartikel-stand.json'],
  'tools/bestand-rot-alarm.test.mjs': ['data/sammelartikel-stand.json'],
  'tools/wache-lesestand.test.mjs': ['data/sammelartikel-stand.json'],
  'pipeline/check-vorfaelle-ablauf.ts': ['daniel-zum-abarbeiten/listen/17-vorfaelle.md'],
  'pipeline/check-fetch-pruefungen-bausteine.ts': ['data/anbieter-vorschlaege.json'],
  'pipeline/check-fetch-pruefungen-nahtstellen.ts': ['data/anbieter-vorschlaege.json'],
  'pipeline/check-fetch-pruefungen-fremde-adresse.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'],
  'pipeline/check-fetch-pruefungen-andere-staffel.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'],
  'pipeline/check-fetch-pruefungen-unbekannt.ts': ['daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'],
  'tools/bau-eingaben.test.mjs': ['data/bestand-historie.jsonl'],
  'tools/delta-wache-ausgleich.test.mjs': ['data/bestand-historie.jsonl'],
  'tools/delta-wache-betroffen.test.mjs': ['data/bestand-historie.jsonl'],
  'tools/delta-wache-historie.test.mjs': ['data/bestand-historie.jsonl'],
  'tools/delta-wache-pendel.test.mjs': ['data/bestand-historie.jsonl'],
  'tools/pruefliste-termin-ohne-weg.test.mjs': ['data/kanal-widerspruch.json'],
  'tools/pruefliste-asid.test.mjs': ['data/anbieter-vorschlaege.json', 'data/kanal-widerspruch.json'],
  'tools/prueflisten-antwort-ab.test.mjs': ['data/anbieter-vorschlaege.json', 'data/kanal-widerspruch.json', 'data/pillen-luecken.json'],
  'tools/pruefliste-url-ohne-weg.test.mjs': ['data/anbieter-vorschlaege.json', 'data/kanal-widerspruch.json', 'data/pillen-luecken.json'],
  // Fixtures für die Stempelregeln (Texte im Test, echte Dateien werden nie gelesen); Wegwerf-Repo im Prozesstest.
  'tools/stempel-nur.test.mjs': ['daniel-zum-abarbeiten/listen/12-verpasste-termine.md', 'daniel-zum-abarbeiten/listen/17-vorfaelle.md', 'data/abruf-stempel.json', 'data/bestand-historie.jsonl', 'data/source-health.json'],
  // Grenzdatei als Kulisse in einem Wegwerf-Repo bzw. nur als Name in der Liste der Wächter; die echte wird nie gelesen.
  'tools/zug-ratschen-alle.test.mjs': ['tools/kalender-plausibilitaet-grenzen.json'],
  'tools/zug-ratschen.test.mjs': ['tools/kalender-plausibilitaet-grenzen.json'],
}

// Wächter, die das Lesen verbieten oder prüfen, nennen den Namen als Muster.
const VERBOTSLISTE = {
  'tools/quittung-nach-commit-waechter.mjs': ['data/meldungen-uebernahme.json'],
  'tools/quittung-nach-commit-waechter.test.mjs': ['data/meldungen-uebernahme.json'],
  'tools/zug.test.mjs': ['daniel-zum-abarbeiten/archiv/wache-auswertung'],
}

// nebendateien.ts schreibt 18-suchadressen.md; lib/health.ts schreibt source-health.json und wird vom Bau nur über adn-news.ts erreicht.
// nur-originalton-liste.ts schreibt 23-nur-originalton.md und liest sie nur, um ein unverändertes Ergebnis nicht neu zu schreiben (27.10.2026).
// 13-2-auslieferung.ts nennt die Datei nur in einem Kommentar ohne Sternzeile.
const SCHREIBER = {
  'pipeline/bau/13-2-auslieferung.ts': ['data/bestand-historie.jsonl'],
  'pipeline/bau/nebendateien.ts': ['daniel-zum-abarbeiten/listen/18-suchadressen.md'],
  'pipeline/lib/health.ts': ['data/source-health.json'],
  'pipeline/lib/nur-originalton-liste.ts': ['daniel-zum-abarbeiten/listen/23-nur-originalton.md'],
}

export const BEKANNT_TREFFER = new Set(
  [WEGWERF_WURZEL, VERBOTSLISTE, SCHREIBER].flatMap((gruppe) => Object.entries(gruppe).flatMap(([datei, eintraege]) => eintraege.map((e) => `${datei}|${e}`))),
)
