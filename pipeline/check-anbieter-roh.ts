/**
 * `pipeline/lib/anbieter-roh.ts`: Rohbestand je Anbieter 1:1 (Black-Clover-Fall, 20.12.2026).
 * Nichts wird umgerechnet: Netflix' Nummer 104 bleibt 104, die fehlende 103 bleibt fehlend, die Staffelliste bleibt wie gemeldet.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ausNotiz, ordneRoh, schreibeRohText, seitenKennung, tonStand, uebernimmRoh, type RohBestand, type RohMeldung } from './lib/anbieter-roh.ts'
import { ladeRoh, schreibeRoh } from './lib/anbieter-roh-datei.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean | undefined, gefunden?: unknown) => {
  if (!ok) fehler.push(`${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const STAFFELN = JSON.stringify([
  { seq: 1, name: 'St. 1', folgen: 51, erste: 1 },
  { seq: 2, name: 'St. 2', folgen: 51, erste: 52 },
  { seq: 3, name: 'St. 3', folgen: 52, erste: 104 },
])
const meldung = (nr: number | null, extra: Partial<RohMeldung> = {}): RohMeldung => ({
  plattform: 'netflix',
  url: 'https://www.netflix.com/title/80238012',
  befund: 'dub',
  sprachen: 'de|Deutsch',
  folge_nr: nr,
  staffel: null,
  staffeln: STAFFELN,
  notiz: `Gemessen im vollen Lauf — Folge ${nr}: Titel ${nr} — Netflix: St. 3`,
  gemeldet_am: '2026-08-31T10:00:00Z',
  ...extra,
})
const T104 = 'Gemessen im vollen Lauf — Folge 104: Befreiung aus dem Unglück — Netflix: St. 3'

const b: RohBestand = {}
pruefe('Meldung ohne Nummer trägt nur die Staffelliste ein', uebernimmRoh(b, meldung(null)) && Object.keys(b.netflix!['80238012']!.folgen).length === 0)
pruefe('Folge 104 neu', uebernimmRoh(b, meldung(104, { notiz: T104 })))
const s = b.netflix!['80238012']!
pruefe('Netflix-Nummer 104 bleibt 104', s.folgen['104']?.t === 'Befreiung aus dem Unglück', s.folgen)
pruefe('103 wird nicht erfunden', !('103' in s.folgen))
pruefe('Staffelliste wie gemeldet: St. 3 beginnt bei 104', s.staffeln?.find((x) => x.seq === 3)?.erste === 104, s.staffeln)
pruefe('Staffelbeschriftung des Anbieters bleibt', s.folgen['104']?.sl === 'St. 3')
pruefe('gleiche Meldung nochmal: keine Änderung', !uebernimmRoh(b, meldung(104, { notiz: T104 })))
pruefe('ältere Meldung überschreibt nicht', !uebernimmRoh(b, meldung(104, { gemeldet_am: '2026-08-01T00:00:00Z', notiz: ' — Folge 104: Alt' })) && s.folgen['104']?.t === 'Befreiung aus dem Unglück')
pruefe('jüngere Meldung ersetzt', uebernimmRoh(b, meldung(104, { gemeldet_am: '2026-09-01T00:00:00Z', notiz: ' — Folge 104: Neu' })) && s.folgen['104']?.t === 'Neu')
pruefe(
  'Annahme verdrängt Messung desselben Tages nicht',
  (() => {
    const x: RohBestand = {}
    uebernimmRoh(x, meldung(5, { notiz: 'Gemessen in der Randprobe — gemessen: Folge 1 und 9 — Folge 5: A' }))
    uebernimmRoh(x, meldung(5, { notiz: 'ANGENOMMEN aus Randprobe — gemessen: Folge 1 und 9 — Folge 5: A' }))
    return x.netflix!['80238012']!.folgen['5']?.ton === 'gemessen'
  })(),
)
pruefe('ANGENOMMEN → angenommen', tonStand('ANGENOMMEN aus Randprobe — …') === 'angenommen' && tonStand('Gemessen im vollen Lauf') === 'gemessen')
pruefe('Notiz ohne Titel', ausNotiz('Gemessen im vollen Lauf').titel === null)
pruefe('Notiz: Titel mit Gedankenstrich', ausNotiz('x — Folge 3: A — B — Netflix: St. 1').titel === 'A — B', ausNotiz('x — Folge 3: A — B — Netflix: St. 1'))
pruefe('Abspieladresse wird Titelkennung', seitenKennung({ plattform: 'netflix', url: 'https://www.netflix.com/watch/80238012?x=1', seiten_kennung: null }) === '80238012')
pruefe('Prime: Seitenkennung', seitenKennung({ plattform: 'prime', url: 'https://amazon.de/s?k=x', seiten_kennung: 'B0X' }) === 'B0X')
pruefe('Prime ohne Kennung: nichts', seitenKennung({ plattform: 'prime', url: 'https://amazon.de/s?k=x', seiten_kennung: null }) === null)
pruefe(
  'Disney+: Titel aus `folge`, Netflix: `folge` ist die videoId und kein Titel',
  (() => {
    const x: RohBestand = {}
    uebernimmRoh(x, meldung(3, { plattform: 'disneyplus', url: 'x', seiten_kennung: 'D1', notiz: null, folge: 'Der Anfang' }))
    uebernimmRoh(x, meldung(3, { notiz: null, folge: '81234567' }))
    return x.disneyplus?.['D1']?.folgen['3']?.t === 'Der Anfang' && x.netflix?.['80238012']?.folgen['3']?.t === null
  })(),
)
pruefe(
  'ordneRoh sortiert Folgen nach Nummer, nicht nach Text',
  (() => {
    const x: RohBestand = {}
    for (const n of [10, 9, 100]) uebernimmRoh(x, meldung(n))
    return Object.keys(ordneRoh(x).netflix!['80238012']!.folgen).join() === '9,10,100'
  })(),
)
pruefe(
  'schreibeRoh und ladeRoh: Rundlauf, zweites Schreiben ändert nichts',
  (() => {
    const wurzel = mkdtempSync(join(tmpdir(), 'roh-'))
    try {
      mkdirSync(join(wurzel, 'data'))
      const erst = schreibeRoh(b, wurzel)
      const zurueck = ladeRoh(wurzel)
      return erst && !schreibeRoh(zurueck, wurzel) && zurueck.netflix?.['80238012']?.folgen['104']?.t === 'Neu' && Object.keys(ladeRoh(join(wurzel, 'leer'))).length === 0
    } finally {
      rmSync(wurzel, { recursive: true, force: true })
    }
  })(),
)
pruefe(
  '?alle=1-Zeile ohne sprachen, folge und ext_version verschlechtert den Eintrag nicht',
  (() => {
    const x: RohBestand = {}
    uebernimmRoh(x, meldung(7, { notiz: 'Gemessen im vollen Lauf — Folge 7: Sieben — Netflix: St. 1', sprachen: 'de|Deutsch,ja|Japanisch', ext_version: '4.32.282' }))
    const ohne = meldung(7, { notiz: 'Gemessen im vollen Lauf', gemeldet_am: '2026-08-31T12:00:00Z' })
    delete ohne.sprachen
    uebernimmRoh(x, ohne)
    const f = x.netflix!['80238012']!.folgen['7']
    return f?.sp === 'de|Deutsch,ja|Japanisch' && f.v === '4.32.282' && f.t === 'Sieben' && f.sl === 'St. 1'
  })(),
)
pruefe(
  'sprachen null ist eine Aussage und ersetzt',
  (() => {
    const x: RohBestand = {}
    uebernimmRoh(x, meldung(7, { sprachen: 'de|Deutsch' }))
    uebernimmRoh(x, meldung(7, { sprachen: null, gemeldet_am: '2026-09-01T00:00:00Z' }))
    return x.netflix!['80238012']!.folgen['7']?.sp === null
  })(),
)
const text = schreibeRohText(b)
pruefe('Ausgabe ist gültiges JSON und stabil', text === schreibeRohText(JSON.parse(text) as RohBestand))

console.log(`Rohbestand: ${fehler.length ? fehler.length + ' Fehler' : 'ok'}`)
for (const f of fehler) console.error(`FEHLER: ${f}`)
process.exit(fehler.length ? 1 : 0)
