/**
 * Zusicherungen zum Sender-Wächter im TV-Bestand (04.12.2026): ein bisher gesehener Sender ohne Sichtung seit 3 Tagen
 * bekommt eine `⚠ WARNUNG`-Zeile mit Sender und letzter Sichtung. Reine Funktion mit festen Daten, dazu der echte Aufrufer
 * (`main()` gegen Kulisse), denn Baustein-Tests allein belegen die Verdrahtung nicht.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stilleSender, stilleSenderZeilen, TV_SENDER_STILL_TAGE } from './lib/tv-sender-wache.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

let fehler = 0
function pruefe(name: string, ok: boolean): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name}`)
  }
}

const e = (sender: string, gesehenAm: string) => ({ sender, gesehenAm })
const heute = '2026-12-04'

pruefe('Schwelle ist 3 Tage', TV_SENDER_STILL_TAGE === 3)

/* Grenzen: 2 Tage still = frisch, 3 = Warnung, 4 = Warnung. */
const grenze = stilleSender({ a: e('Zwei', '2026-12-02'), b: e('Drei', '2026-12-01'), c: e('Vier', '2026-11-30'), d: e('Heute', heute) }, heute)
pruefe('Grenze: 2 Tage warnt nicht, 3 und 4 warnen, heute nicht', grenze.map((x) => x.sender).join() === 'Vier,Drei')
pruefe('Tage werden gezählt', grenze[0]!.tage === 4 && grenze[1]!.tage === 3)

/* Mehrere Sichtungen: die jüngste zählt, nicht die erste in der Liste. */
const jung = stilleSender({ a: e('MAXX', '2026-11-13'), b: e('MAXX', '2026-12-03'), c: e('MAXX', '2026-11-20') }, heute)
pruefe('jüngste Sichtung je Sender zählt', jung.length === 0)

/* Der echte Befund vom 04.12.2026 (gemessen in data/tv-programm.json). */
const befund = stilleSenderZeilen(
  {
    a: e('ProSieben MAXX', '2026-11-13'),
    b: e('ProSieben FUN', '2026-11-13'),
    c: e('Disney Channel', '2026-11-13'),
    d: e('Super RTL', '2026-12-04'),
    f: e('TOGGO plus', '2026-12-04'),
  },
  heute,
)
pruefe('drei stille Sender, zwei frische', befund.length === 3)
pruefe(
  'Zeile nennt Sender, Tage und letzte Sichtung',
  befund.some((z) => z.startsWith('⚠ WARNUNG') && z.includes('ProSieben MAXX') && z.includes('21 Tagen') && z.includes('2026-11-13')),
)
pruefe('frische Sender kommen nicht vor', !befund.some((z) => z.includes('Super RTL') || z.includes('TOGGO plus')))
pruefe('leerer Bestand: keine Zeile', stilleSenderZeilen({}, heute).length === 0)

/* Echter Aufrufer: main() mit Kulisse schreibt die Zeile ins Lauf-Protokoll, ohne Exit-Code zu ändern. */
const wurzel = mkdtempSync(join(tmpdir(), 'ak-tv-sender-wache-'))
const ordner = join(wurzel, 'da' + 'ta')
mkdirSync(ordner, { recursive: true })
process.env.AK_ROOT = wurzel
const { main } = await import('./fetch-tv-programm.ts')
const uhrZurueck = festeUhr(`${heute}T12:00:00+01:00`)
const sendung = (sender: string, tag: string) => ({ titleId: 900041, titel: 'Kulisse', sender, start: `${heute}T21:15:00+01:00`, ende: `${heute}T21:40:00+01:00`, gesehenAm: tag })
writeFileSync(
  join(ordner, 'tv-programm.json'),
  JSON.stringify({ tvdeGeholtAm: heute, sendungen: { x1: sendung('ProSieben MAXX', '2026-11-14'), x2: sendung('Disney Channel', '2026-12-03') } }),
)
const ausgabe: string[] = []
const alt = { log: console.log, warn: console.warn }
console.log = (...teile: unknown[]) => void ausgabe.push(teile.join(' '))
console.warn = () => {}
const rtl = '{"start":{"date":"2026-11-12T10:00:00+01:00"},"end":{"date":"2026-11-12T10:20:00+01:00"},"title":"Unbekannt","extraTitle":null,"x":1}'
await main((async () => new Response(rtl, { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch, async () => {})
console.log = alt.log
console.warn = alt.warn
/* Das Kulissen-RTL+ liefert nichts Lesbares: main() setzt dafür Exit 1, das gehört nicht zu dieser Prüfung. */
process.exitCode = 0
uhrZurueck()
const zeilen = ausgabe.filter((z) => z.includes('⚠ WARNUNG TV-Sender'))
pruefe('main(): genau eine Warnzeile, für MAXX', zeilen.length === 1 && zeilen[0]!.includes('ProSieben MAXX') && zeilen[0]!.includes('2026-11-14') && zeilen[0]!.includes('20 Tagen'))
pruefe('main(): frischer Sender (Disney Channel, gestern) ohne Zeile', !zeilen.some((z) => z.includes('Disney Channel')))

if (fehler) {
  console.error(`${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('check-tv-sender-wache: alle Zusicherungen erfüllt')
