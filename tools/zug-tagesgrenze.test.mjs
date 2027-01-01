/**
 * Tagesgrenze der Fahrten und Start von Hand (28.12.2026): die reinen Funktionen aus tools/zug-abfahrt.mjs mit festen Uhrzeiten, git und gh als Attrappe.
 * Den Ablauf in `start` prüft zug-abfahrt.test.mjs mit echtem git. Aufruf: node tools/zug-tagesgrenze.test.mjs
 */
import { TAGES_GRENZE, ausstehendeFahrten, erweiterungsZeile, fahrtenHeute, handstartSperre } from './zug-abfahrt.mjs'

let fehler = 0
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler += 1
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}

console.log('Tagesgrenze: Zählung auf origin/main seit Berliner Mitternacht')
{
  const aufrufe = []
  const git = (a) => {
    aufrufe.push(a)
    if (a[0] === 'diff') return a.at(-1) === 'e1' ? 'extension/amazon.js\0extension/box.js\0' : a.at(-1) === 'l1' ? '' : 'extension/amazon.js\0web/src/x.ts\0'
    const M = "Merge branch 'main' into zug"
    return [`w1\t${M}`, 'n1\tNachzug: main in den Zug', `x1\t${M} (alt)`, `e1\t${M}`, `l1\t${M}`, ''].join('\n')
  }
  const n = fahrtenHeute(git, new Date('2026-12-01T23:30:00Z'))
  pruefe('nur der exakte Fahrt-Betreff zählt; Fracht nur Erweiterung (e1) zählt nicht, leere Fracht (l1) zählt', n.gezaehlt === 2 && n.nurErweiterung === 1, n)
  pruefe('Fracht = Fahrt gegen ihren zweiten Elternteil (main davor), ohne Umbenennungserkennung', JSON.stringify(aufrufe[1]) === JSON.stringify(['diff', '--name-only', '--no-renames', '-z', 'w1^2', 'w1']), aufrufe[1])
  pruefe('Winter: Berliner Tag 02.12. beginnt 01.12. 23:00 UTC, gezählt auf origin/main mit Kennung des Zugs', JSON.stringify(aufrufe[0]) === JSON.stringify(['log', 'origin/main', '--since=2026-12-02T00:00:00+01:00', '--committer=anime-kalender-zug', '--format=%H%x09%s']), aufrufe[0])
}
console.log('Start von Hand: nimmt keiner geplanten Fahrt den Platz')
{
  const uhr = (z) => new Date(`2026-12-28T${z}Z`)
  const zeiten = (z) => ausstehendeFahrten(new Date(z)).map((t) => t.toISOString().slice(11, 16)).join(' ')
  pruefe('Tagesgrenze bleibt 12', TAGES_GRENZE === 12)
  pruefe('Winter, 13:38 UTC: 14 bis 22 Uhr UTC stehen aus (Mitternacht = 23:00 UTC)', zeiten('2026-12-28T13:38:24Z') === '14:00 16:00 18:00 20:00 22:00', zeiten('2026-12-28T13:38:24Z'))
  pruefe('Sommer: Der Tag endet 22:00 UTC, die Fahrt um 22:00 gehört zum nächsten', zeiten('2026-07-01T19:00:00Z') === '20:00' && ausstehendeFahrten(new Date('2026-07-01T22:00:00Z')).length === 12, zeiten('2026-07-01T19:00:00Z'))
  pruefe('Umstelltage: 25 Stunden 13 Fahrten, 23 Stunden 11', ausstehendeFahrten(new Date('2026-10-24T22:00:00Z')).length === 13 && ausstehendeFahrten(new Date('2026-03-28T23:00:00Z')).length === 11, [ausstehendeFahrten(new Date('2026-10-24T22:00:00Z')).length, ausstehendeFahrten(new Date('2026-03-28T23:00:00Z')).length])
  pruefe('10 min Nachlauf: 14:09:59 zählt die 14-Uhr-Fahrt noch, 14:10:00 nicht mehr', zeiten('2026-12-28T14:09:59Z').startsWith('14:00') && zeiten('2026-12-28T14:10:00Z').startsWith('16:00'))
  const meldung = handstartSperre(7, uhr('13:38:24'))
  pruefe('28.12., 13:38, 7 Fahrten: abgewiesen, Meldung nennt Zahlen und nächste Fahrt', meldung === 'Von Hand gestartete Fahrt abgewiesen: 7 von 12 Fahrten heute, 5 geplante stehen noch aus, diese nähme einer den Platz; nächste geplante Fahrt 15:00 Uhr (Berlin)', meldung)
  pruefe('genau 14:00 UTC: Als nächste nennt die Meldung 16 Uhr UTC', handstartSperre(7, uhr('14:00:00'))?.endsWith('nächste geplante Fahrt 17:00 Uhr (Berlin)'))
  pruefe('eine weniger gefahren: Platz da', handstartSperre(6, uhr('13:38:24')) === null)
  pruefe('nach der letzten geplanten zählt nur die Tagesgrenze', handstartSperre(11, uhr('22:30:00')) === null)
  pruefe('22:05 UTC, 11 Fahrten: die 22-Uhr-Fahrt startet gerade', /die letzte geplante Fahrt des Tages startet gerade$/.test(handstartSperre(11, uhr('22:05:00')) ?? ''))
  // Der 28.12.2026 mit der Regel nachgespielt: Handstarts nie an der Grenze vorbei, jede geplante Fahrt kommt durch
  let heute = 0
  const abgewiesen = []
  for (const z of ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '13:38', '14:00', '15:34', '16:00', '16:32', '17:17', '18:00', '18:18', '20:00', '22:00']) {
    if (z.endsWith(':00') ? heute < TAGES_GRENZE : handstartSperre(heute, uhr(`${z}:00`)) === null) heute += 1
    else abgewiesen.push(z)
  }
  pruefe('28.12. nachgespielt: 12 Fahrten, abgewiesen nur die fünf von Hand', heute === 12 && abgewiesen.join() === '13:38,15:34,16:32,17:17,18:18', { heute, abgewiesen })
}
console.log('Was nicht zählt, steht getrennt im Log')
{
  const aufrufe = []
  const gh = (a) => {
    aufrufe.push(a)
    return JSON.stringify([{ number: 900041, mergeCommit: { oid: 'e1' } }, { number: 900042, mergeCommit: { oid: 'w1' } }, { number: 900043, mergeCommit: null }])
  }
  const git = (a) => (a.at(-1) === 'e1' && a.at(-2) === 'e1^' ? 'extension/amazon.js\0' : 'web/src/x.ts\0')
  const z = erweiterungsZeile({ gh, git }, new Date('2026-12-01T23:30:00Z'), 'ausnahme', 3)
  pruefe('Erweiterungs-Merges auf main: nach Dateien geprüft, getrennt von den Fahrten', z === 'Nicht gezählt heute: Fahrten nur mit Erweiterung: 3; Erweiterungs-PRs direkt auf main: 1 (#900041)', z)
  const merges = (n) => erweiterungsZeile({ gh: () => JSON.stringify(Array.from({ length: n }, (_, i) => ({ number: 900051 + i, mergeCommit: { oid: 'e1' } }))), git }, new Date('2026-12-01T10:00:00Z'), 'ausnahme', 0).split('auf main: ')[1]
  pruefe('kein Merge: 0 ohne Klammer, zwei: beide Nummern', merges(0) === '0' && merges(2) === '2 (#900051, #900052)', [merges(0), merges(2)])
  pruefe('Abfrage ohne Daten-Bot, Fahrt und Label ausnahme, seit Berliner Mitternacht', aufrufe[0][aufrufe[0].indexOf('--search') + 1] === 'merged:>=2026-12-02T00:00:00+01:00 -author:app/anime-kalender-daten -head:zug-fahrt -label:ausnahme', aufrufe[0])
  const kaputt = erweiterungsZeile({ gh: () => { throw new Error('HTTP 502\nmehr') }, git }, new Date('2026-12-01T10:00:00Z'), 'ausnahme', 0)
  pruefe('Lesefehler: Zeile nennt ihn, kein Abbruch', kaputt === 'Nicht gezählt heute: Fahrten nur mit Erweiterung: 0; Erweiterungs-PRs direkt auf main: nicht lesbar: HTTP 502', kaputt)
}

if (fehler > 0) process.exit(1)
console.log('zug-tagesgrenze.test: alle Fälle grün')
