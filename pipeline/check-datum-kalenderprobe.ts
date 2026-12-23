/**
 * Kalenderprobe der Textparser (N-AJ, 09.12.2026): ein Datum aus Text („32. Jan 2016“, „30. Feb 2016“) darf nie zu einem ISO-Datum werden, das es im Kalender
 * nicht gibt. Geprüft werden die drei Parser, die den Tag nur mit `\d{1,2}` lesen: `alsIso` (aniSearch-Folgenseite), `crunchyrollDatum` samt `kopfzeilenDatum`
 * (Beleg-Lesung) und `wikiDatum` (Wikipedia-Folgen). Ein unmögliches Datum ist Nichtauskunft (`undefined`), kein falsches Datum.
 * Alle Soll-Werte stehen als Literale da; je Parser Grenzen von beiden Seiten (Tag 0 / 1, 31 / 32, Schaltjahr / kein Schaltjahr, Jahrhundertregel 1900 / 2000).
 * Teil 2 (N-AL): dieselbe Probe für `leseDiscUebersicht`, `datumAus`, `leseSammelartikel` (Kopfzeile und „Start:“), `leseVerschiebungstabelle`, `baldImTv` und den
 * Kinotest des Bauschritts `ergaenzeDiscUndZugang` (11-1); ein Tag 0, 32, 30. Februar oder 29. Februar im Nicht-Schaltjahr ergibt kein Datum.
 * Kein Netz, kein `public/data`: nur reine Funktionen; `AK_ROOT` zeigt in eine Wegwerf-Wurzel unter `os.tmpdir()`.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const fehler: string[] = []
const gleich = (name: string, ist: unknown, soll: unknown) => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name} (${JSON.stringify({ ist, soll })})`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'datum-kalenderprobe-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { alsIso } = await import('./lib/anisearch-folgen-seite.ts')
const { crunchyrollDatum, kopfzeilenDatum } = await import('./lib/beleg-lesung.ts')
const { wikiDatum } = await import('./lib/wikipedia-folgen.ts')
const { istKalenderTag } = await import('./lib/kalender-tag.ts')

// ---------- kalender-tag: istKalenderTag (die gemeinsame Probe) ----------
gleich('istKalenderTag: 1. Januar', istKalenderTag(2026, 1, 1), true)
gleich('istKalenderTag: 31. Dezember', istKalenderTag(2026, 12, 31), true)
gleich('istKalenderTag: Tag 0', istKalenderTag(2026, 5, 0), false)
gleich('istKalenderTag: Tag 32', istKalenderTag(2026, 1, 32), false)
gleich('istKalenderTag: Monat 0', istKalenderTag(2026, 0, 10), false)
gleich('istKalenderTag: Monat 13', istKalenderTag(2026, 13, 10), false)
gleich('istKalenderTag: 31. April', istKalenderTag(2026, 4, 31), false)
gleich('istKalenderTag: 30. April', istKalenderTag(2026, 4, 30), true)
gleich('istKalenderTag: 29. Februar 2024', istKalenderTag(2024, 2, 29), true)
gleich('istKalenderTag: 29. Februar 2025', istKalenderTag(2025, 2, 29), false)
gleich('istKalenderTag: 29. Februar 2100 (Jahrhundert, kein Schaltjahr)', istKalenderTag(2100, 2, 29), false)
gleich('istKalenderTag: 29. Februar 2000', istKalenderTag(2000, 2, 29), true)
// `Date.UTC` bildet die Jahre 0–99 auf 1900–1999 ab; ein Jahr unter 100 ist kein Termin und darf nicht als 19xx durchgehen.
gleich('istKalenderTag: Jahr 50 (nicht auf 1950 abbilden)', istKalenderTag(50, 3, 15), false)

// ---------- anisearch-folgen-seite: alsIso ----------
gleich('alsIso: normaler Tag', alsIso('14. Jul 2016'), '2016-07-14')
gleich('alsIso: letzter Tag eines 31-Tage-Monats', alsIso('31. Jan 2016'), '2016-01-31')
gleich('alsIso: Tag 1 ist gültig', alsIso('1. Jan 2016'), '2016-01-01')
gleich('alsIso: Tag 0 gibt es nicht', alsIso('0. Jan 2016'), undefined)
gleich('alsIso: Tag 00 gibt es nicht', alsIso('00. Jan 2016'), undefined)
gleich('alsIso: Tag 32 gibt es nicht', alsIso('32. Jan 2016'), undefined)
gleich('alsIso: 30. Februar gibt es nicht', alsIso('30. Feb 2016'), undefined)
gleich('alsIso: 31. April gibt es nicht', alsIso('31. Apr 2016'), undefined)
gleich('alsIso: 30. April ist gültig', alsIso('30. Apr 2016'), '2016-04-30')
gleich('alsIso: 29. Februar im Schaltjahr 2016', alsIso('29. Feb 2016'), '2016-02-29')
gleich('alsIso: 29. Februar 2015 (kein Schaltjahr)', alsIso('29. Feb 2015'), undefined)
gleich('alsIso: 29. Februar 2000 (Jahrhundert, Schaltjahr)', alsIso('29. Feb 2000'), '2000-02-29')
gleich('alsIso: 29. Februar 1900 (Jahrhundert, kein Schaltjahr)', alsIso('29. Feb 1900'), undefined)

// ---------- beleg-lesung: crunchyrollDatum und kopfzeilenDatum ----------
gleich('crunchyrollDatum: normaler Tag', crunchyrollDatum('15. SEPT. 2026, 18:00 MESZ'), '2026-09-15')
gleich('crunchyrollDatum: letzter Tag eines 31-Tage-Monats', crunchyrollDatum('31. OKT. 2026, 18:00 MESZ'), '2026-10-31')
gleich('crunchyrollDatum: Tag 0 gibt es nicht', crunchyrollDatum('0. OKT. 2026, 18:00 MESZ'), undefined)
gleich('crunchyrollDatum: Tag 32 gibt es nicht', crunchyrollDatum('32. OKT. 2026, 18:00 MESZ'), undefined)
gleich('crunchyrollDatum: 30. Februar gibt es nicht', crunchyrollDatum('30. FEB. 2026, 18:00 MESZ'), undefined)
gleich('crunchyrollDatum: 31. September gibt es nicht', crunchyrollDatum('31. SEPT. 2026, 18:00 MESZ'), undefined)
gleich('crunchyrollDatum: 29. Februar im Schaltjahr 2028', crunchyrollDatum('29. FEB. 2028, 18:00 MESZ'), '2028-02-29')
gleich('crunchyrollDatum: 29. Februar 2026 (kein Schaltjahr)', crunchyrollDatum('29. FEB. 2026, 18:00 MESZ'), undefined)
gleich('kopfzeilenDatum: gültiges Datum mit Uhrzeit', kopfzeilenDatum('22. Juli 2026 um 19:20 Uhr'), '2026-07-22')
gleich('kopfzeilenDatum: 30. FEB. mit Uhrzeit', kopfzeilenDatum('30. FEB. 2026 um 19:20 Uhr'), undefined)

// ---------- wikipedia-folgen: wikiDatum ----------
gleich('wikiDatum: normaler Tag', wikiDatum('4. September 2017'), '2017-09-04')
gleich('wikiDatum: letzter Tag eines 31-Tage-Monats', wikiDatum('31. Dezember 2017'), '2017-12-31')
gleich('wikiDatum: Tag 0 gibt es nicht', wikiDatum('0. September 2017'), undefined)
gleich('wikiDatum: Tag 32 gibt es nicht', wikiDatum('32. Dezember 2017'), undefined)
gleich('wikiDatum: 30. Februar gibt es nicht', wikiDatum('30. Februar 2016'), undefined)
gleich('wikiDatum: 31. November gibt es nicht', wikiDatum('31. Nov. 2017'), undefined)
gleich('wikiDatum: 29. Februar im Schaltjahr 2016', wikiDatum('29. Februar 2016'), '2016-02-29')
gleich('wikiDatum: 29. Februar 2017 (kein Schaltjahr)', wikiDatum('29. Februar 2017'), undefined)

// ---------- Teil 2 (N-AL): die übrigen Text→Datum-Parser ----------
const { leseDiscUebersicht } = await import('./lib/disc-uebersicht.ts')
const { datumAus } = await import('./lib/aussagen.ts')
const { leseSammelartikel } = await import('./lib/sammelartikel.ts')
const { leseVerschiebungstabelle } = await import('./lib/disc-verschiebungen.ts')
const { baldImTv } = await import('./fetch-tv-programm.ts')
const { ergaenzeDiscUndZugang } = await import('./bau/11-1-disc-und-zugang.ts')

// disc-uebersicht: Karte mit „<Tag>. <Monat> <Jahr>“; eine ungültige Karte wird übersprungen, die gültige daneben bleibt.
const karte = (kopf: string, titel: string) =>
  `<article class="disc-day-card"><h3 class="disc-day-card__title">${kopf}</h3><ul><li class="disc-title-row" data-disc-label="L" data-disc-format="serie" data-disc-medium="Blu-ray" data-disc-edition=""><span class="disc-title-row__title">${titel}</span></li></ul></article>`
const uebersicht = (kopf: string) => leseDiscUebersicht(karte(kopf, 'Titel A') + karte('22. Oktober 2026', 'Titel B')).map((z) => `${z.datum} ${z.titel}`)
gleich('discUebersicht: gültige Karte', uebersicht('21. Oktober 2026'), ['2026-10-21 Titel A', '2026-10-22 Titel B'])
gleich('discUebersicht: Tag 0 gibt es nicht', uebersicht('0. Oktober 2026'), ['2026-10-22 Titel B'])
gleich('discUebersicht: Tag 32 gibt es nicht', uebersicht('32. Oktober 2026'), ['2026-10-22 Titel B'])
gleich('discUebersicht: 30. Februar gibt es nicht', uebersicht('30. Februar 2026'), ['2026-10-22 Titel B'])
gleich('discUebersicht: 29. Februar 2028 (Schaltjahr)', uebersicht('29. Februar 2028'), ['2028-02-29 Titel A', '2026-10-22 Titel B'])
gleich('discUebersicht: 29. Februar 2026 (kein Schaltjahr)', uebersicht('29. Februar 2026'), ['2026-10-22 Titel B'])

// aussagen: datumAus (Veröffentlichung 01.10.2026)
const aus = (t: string, pub = '2026-10-01') => datumAus(t, pub)
gleich('datumAus: normaler Tag', aus('7. Oktober'), '2026-10-07')
gleich('datumAus: Tag 0 gibt es nicht', aus('0. Oktober 2026'), undefined)
gleich('datumAus: Tag 32 gibt es nicht', aus('32. Oktober 2026'), undefined)
gleich('datumAus: 30. Februar gibt es nicht', aus('30. Februar 2026'), undefined)
gleich('datumAus: 31. April gibt es nicht', aus('31.04.2026'), undefined)
gleich('datumAus: 31. April ohne Jahr gibt es nicht', aus('31.04.'), undefined)
gleich('datumAus: 29. Februar 2028 (Schaltjahr)', aus('29. Februar 2028'), '2028-02-29')
gleich('datumAus: 29. Februar 2026 (kein Schaltjahr)', aus('29. Februar 2026'), undefined)
gleich('datumAus: 29.02. ohne Jahr im Folgejahr 2027 (kein Schaltjahr)', aus('29.02.', '2026-12-01'), undefined)

// sammelartikel: Kopfzeile „<Tag>. <Monat>: »Titel«“ und „Start: <Tag>. <Monat> <Jahr>“ (Veröffentlichung 01.10.2026)
const kopf = (k: string) => leseSammelartikel(`${k}: »Titel A« – Staffel 2 (Dub)\nStream: Netflix`, '2026-10-01')[0]?.datum
gleich('sammelartikel Kopf: normaler Tag', kopf('3. Oktober'), '2026-10-03')
gleich('sammelartikel Kopf: Tag 0 gibt es nicht', kopf('0. Oktober'), undefined)
gleich('sammelartikel Kopf: Tag 32 gibt es nicht', kopf('32. Oktober'), undefined)
gleich('sammelartikel Kopf: 30. Februar gibt es nicht', kopf('30. Februar'), undefined)
gleich('sammelartikel Kopf: 31. April gibt es nicht', kopf('31. April'), undefined)
gleich('sammelartikel Kopf: Monat 13 gibt es nicht', kopf('5.13.'), undefined)
gleich('sammelartikel Kopf: 29. Februar im Folgejahr 2027 gibt es nicht', leseSammelartikel('29. Februar: »Titel A« – Staffel 2 (Dub)\nStream: Netflix', '2026-12-01')[0]?.datum, undefined)
const startFeld = (s: string) => leseSammelartikel(`»Titel A« – Staffel 2 (Dub)\nStart: ${s}\nStream: Netflix`, '2026-10-01')[0]?.datum
gleich('sammelartikel Start: normaler Tag mit Jahr', startFeld('4. Oktober 2026'), '2026-10-04')
gleich('sammelartikel Start: 31. April 2026 gibt es nicht', startFeld('31. April 2026'), undefined)
gleich('sammelartikel Start: Tag 0 mit Jahr gibt es nicht', startFeld('0. Oktober 2026'), undefined)
gleich('sammelartikel Start: Tag 32 mit Jahr gibt es nicht', startFeld('32. Oktober 2026'), undefined)
gleich('sammelartikel Start: 29. Februar 2028 (Schaltjahr)', startFeld('29. Februar 2028'), '2028-02-29')
gleich('sammelartikel Start: 29. Februar 2026 (kein Schaltjahr)', startFeld('29. Februar 2026'), undefined)
gleich('sammelartikel Start: 30. Februar ohne Jahr gibt es nicht', startFeld('30. Februar'), undefined)

// disc-verschiebungen: Tabelle „Titel | alt dd.mm. | neu dd.mm.“, ohne Jahr (Artikel 01.10.2026)
const tabelle = (alt: string, neu: string, am = '2026-10-01') =>
  leseVerschiebungstabelle(`<table><tr><td>Titel A</td><td>${alt}</td><td>${neu}</td></tr><tr><td>Titel B</td><td>05.08.</td><td>05.11.</td></tr></table>`, am).map((v) => `${v.titel} ${v.alt} ${v.neu}`)
const zweite = 'Titel B 2026-08-05 2026-11-05'
gleich('verschiebungen: normale Zeile', tabelle('10.09.', '20.11.'), ['Titel A 2026-09-10 2026-11-20', zweite])
gleich('verschiebungen: Tag 00 gibt es nicht', tabelle('00.09.', '20.11.'), [zweite])
gleich('verschiebungen: neu 32.11. gibt es nicht', tabelle('10.09.', '32.11.'), [zweite])
gleich('verschiebungen: neu 30.02. gibt es nicht', tabelle('10.09.', '30.02.'), [zweite])
gleich('verschiebungen: alt 31.04. gibt es nicht', tabelle('31.04.', '20.11.'), [zweite])
gleich('verschiebungen: neu 29.02. landet 2027, kein Schaltjahr', tabelle('10.09.', '29.02.'), [zweite])
gleich('verschiebungen: neu 29.02. landet 2028, Schaltjahr', tabelle('10.09.', '29.02.', '2027-10-01').slice(0, 1), ['Titel A 2027-09-10 2028-02-29'])

// Alter Tag ohne Jahr: die Kalenderprobe gilt dem gewählten Jahr, nicht dem des Artikels.
gleich('verschiebungen: alt 29.02. rutscht ins Folgejahr 2028 (Artikel 2027)', tabelle('29.02.', '20.11.', '2027-10-01').slice(0, 1), ['Titel A 2028-02-29 2028-11-20'])
gleich('verschiebungen: alt 29.02. rutscht ins Folgejahr 2029, kein Schaltjahr (Artikel 2028)', tabelle('29.02.', '20.11.', '2028-10-01').map((z) => z.slice(0, 7)), ['Titel B'])

// tv-programm: „Bald im TV“, Zeile „TT.MM., HH:MM - HH:MM Uhr“ (heute 01.10.2026)
const bald = (zeit: string, heute = '2026-10-01'): string[] => {
  try {
    return baldImTv(`Bald im TV <img alt="Sender X" src="x"> <a href="/sendung/reihe,123/">Reihe: Folge</a> <span class="time">${zeit}</span>`, heute, 'Reihe').map((s) => s.start)
  } catch (e) {
    return [`wirft: ${(e as Error).message}`] // ein ungültiger Tag darf den Lauf nie abbrechen
  }
}
gleich('baldImTv: normaler Tag', bald('21.10., 20:15 - 20:45 Uhr'), ['2026-10-21T20:15:00+02:00'])
gleich('baldImTv: Tag 00 gibt es nicht', bald('00.10., 20:15 - 20:45 Uhr'), [])
gleich('baldImTv: Tag 32 gibt es nicht', bald('32.10., 20:15 - 20:45 Uhr'), [])
gleich('baldImTv: 30.02. gibt es nicht', bald('30.02., 20:15 - 20:45 Uhr'), [])
gleich('baldImTv: 31.11. gibt es nicht', bald('31.11., 20:15 - 20:45 Uhr'), [])
gleich('baldImTv: 29.02. im Jahr 2027 gibt es nicht', bald('29.02., 20:15 - 20:45 Uhr'), [])
gleich('baldImTv: 29.02. im Schaltjahr 2028', bald('29.02., 20:15 - 20:45 Uhr', '2027-10-01'), ['2028-02-29T20:15:00+01:00'])

// 11-1: aniSearch-Block „Ausgabe bei aniSearch“; ein Kinostart am selben Tag (±3) verhindert den Weg. Date.parse('2026-02-30') ist der 2. März — ein
// unmögliches Blockdatum darf deshalb nie als Kinotermin gelten.
const ausgabeWeg = (released: string, kino: string): number => {
  const titel = { id: 900901, streams: [], watchLinks: [] }
  const block = { language: 'Deutsch', publisher: ['Verlag'], dubbed: true, status: 'Laufend', released }
  const release = { titleId: 900901, platform: 'kino', releaseType: 'kino', schedule: { firstEpisodeDate: kino } }
  ergaenzeDiscUndZugang({ titles: new Map([[900901, titel]]) as never, anisearch: { 900901: { anisearchId: 4711, info: { languages: [block] } } } as never, releases: [release] as never, zugangJeAdresse: new Map() })
  return titel.watchLinks.length
}
gleich('11-1: Kinostart am selben Tag verhindert den Weg', ausgabeWeg('02.03.2026', '2026-03-02'), 0)
gleich('11-1: Kinostart 4 Tage daneben verhindert den Weg nicht', ausgabeWeg('06.03.2026', '2026-03-02'), 1)
gleich('11-1: 30.02.2026 (= 2. März) ist kein Kinotermin', ausgabeWeg('30.02.2026', '2026-03-02'), 1)
gleich('11-1: 31.04.2026 (= 1. Mai) ist kein Kinotermin', ausgabeWeg('31.04.2026', '2026-05-01'), 1)
gleich('11-1: 29.02.2028 (Schaltjahr) zählt als Kinotermin', ausgabeWeg('29.02.2028', '2028-02-29'), 0)

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler:\n${fehler.map((f) => `  - ${f}`).join('\n')}`)
  process.exit(1)
}
console.log('✔ Kalenderprobe der Textparser: alle Fälle bestanden')
