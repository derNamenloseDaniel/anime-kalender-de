/**
 * Kalenderprobe der Textparser (N-AJ, 09.12.2026): ein Datum aus Text („32. Jan 2016“, „30. Feb 2016“) darf nie zu einem ISO-Datum werden, das es im Kalender
 * nicht gibt. Geprüft werden die drei Parser, die den Tag nur mit `\d{1,2}` lesen: `alsIso` (aniSearch-Folgenseite), `crunchyrollDatum` samt `kopfzeilenDatum`
 * (Beleg-Lesung) und `wikiDatum` (Wikipedia-Folgen). Ein unmögliches Datum ist Nichtauskunft (`undefined`), kein falsches Datum.
 * Alle Soll-Werte stehen als Literale da; je Parser Grenzen von beiden Seiten (Tag 0 / 1, 31 / 32, Schaltjahr / kein Schaltjahr, Jahrhundertregel 1900 / 2000).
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

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler:\n${fehler.map((f) => `  - ${f}`).join('\n')}`)
  process.exit(1)
}
console.log('✔ Kalenderprobe der Textparser: alle Fälle bestanden')
