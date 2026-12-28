/**
 * Zusicherungen zu `worker/src/pruefung-stand-anbieter.ts` (`rechneAnbieter`, ohne Datenbank): was als erledigt zählt (seit dem
 * Prüfstand gemeldet oder wartend; Wiedervorlage nur nach Prüfstand), Staffeln, gedeckte Ziele, Suchadressen als Ziele.
 * Den Weg über den Briefkasten prüft `tools/worker-pruefstand.test.ts`. Läuft in `check:logic`.
 */
import { rechneAnbieter, type Gemeldet } from '../worker/src/pruefung-stand-anbieter.ts'

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  const a = JSON.stringify(ist)
  const b = JSON.stringify(soll)
  if (a !== b) {
    fehler++
    console.error(`FEHLER ${text}:\n  ist  ${a}\n  soll ${b}`)
  }
}

const P = 'disney'
const gemeldet = (teil: Partial<Record<keyof Gemeldet, Map<string, Set<string>> | Map<string, Set<number>> | Set<string>>> = {}): Gemeldet => ({
  unterwegs: new Map(),
  seitPruefstand: new Map(),
  staffeln: new Map(),
  wartendeStaffeln: new Map(),
  ...(teil as Partial<Gemeldet>),
})
const anbieter = (extra: Record<string, unknown> = {}) => ({ name: 'Disney+', plattform: P, offen: 5, gesamt: 9, gemeldet: 0, ...extra })
const ziel = (url: string, extra: Record<string, unknown> = {}) => ({ url, titel: url.toUpperCase(), ...extra })

pruefe('ohne Ziele und Meldungen', rechneAnbieter(anbieter(), gemeldet()), {
  name: 'Disney+',
  plattform: P,
  gesamt: 9,
  offen: 5,
  titel: 0,
  karten: 0,
  unterwegs: 0,
  ohneSeite: 0,
  ziel: null,
  ziele: [],
})
pruefe('ohneSeite ohne Suchadressen aus der Zahl', rechneAnbieter(anbieter({ ohneSeite: 7 }), gemeldet()).ohneSeite, 7)

{
  const r = rechneAnbieter(
    anbieter({ ziele: [ziel('a'), ziel('b'), ziel('c'), ziel('d', { seit: '2026-10-01' }), ziel('e', { seit: '2026-10-01' })] }),
    gemeldet({ seitPruefstand: new Map([[P, new Set(['a', 'e'])], ['netflix', new Set(['b'])]]), unterwegs: new Map([[P, new Set(['c', 'd', 'x'])]]) }),
  )
  pruefe('erledigt: seit Prüfstand (a, e) oder wartend ohne Wiedervorlage (c); andere Plattform zählt nicht (b); Wiedervorlage wartend bleibt offen (d)', r.ziele.map((z) => z.url), ['b', 'd'])
  pruefe('offen abzüglich erledigter Adressen, Titel, unterwegs', [r.offen, r.titel, r.unterwegs, r.ziel], [2, 2, 3, 'b'])
}

/* Dieselbe Amazon-Seite als `/dp/` gemeldet und als `/gp/video/detail/` in der Liste (27.12.2026: zehn gemeldete Seiten blieben offen). */
{
  const PV = 'primevideo'
  const detail = (asin: string) => `https://www.amazon.de/gp/video/detail/${asin}`
  const dp = (asin: string) => `https://www.amazon.de/dp/${asin}`
  const [A, B, C, D, E, F] = ['B0CM989NDP', 'B0CGYKQHZ6', 'B0DCJ6MTPZ', 'B0CHMJKDF7', 'B0H261QMBD', 'B0DNCJGMDN'] as const
  const r = rechneAnbieter(
    anbieter({ plattform: PV, suchAdressen: [], ziele: [ziel(detail(A)), ziel(detail(B)), ziel(dp(C)), ziel(detail(D), { seit: '2026-12-11' }), ziel(detail(E), { staffeln: [1, 2] }), ziel(detail(F))] }),
    gemeldet({
      seitPruefstand: new Map([[PV, new Set([dp(A), detail(C), dp(E)])]]),
      unterwegs: new Map([[PV, new Set([dp(B), dp(D)])]]),
      wartendeZeiten: new Map([[dp(D), '2026-12-26T15:35:33Z']]) as never,
      staffeln: new Map([[dp(E), new Set([1])]]),
    }),
  )
  pruefe('Amazon: gemeldet (A, C), wartend (B) und Wiedervorlage beantwortet (D) unter der anderen Schreibweise; Staffel 2 fehlt (E), F nie gemeldet', r.ziele.map((z) => z.url), [detail(E), detail(F)])
  pruefe('… die Zahl folgt', [r.offen, r.titel], [2, 2])
  const beide = rechneAnbieter(anbieter({ plattform: PV, suchAdressen: [], ziele: [ziel(detail(E), { staffeln: [1, 2] })] }), gemeldet({ seitPruefstand: new Map([[PV, new Set([dp(E)])]]), staffeln: new Map([[dp(E), new Set([1])]]), wartendeStaffeln: new Map([[detail(E), new Set([2])]]) }))
  pruefe('… Staffeln beider Schreibweisen zählen zusammen', beide.ziele, [])
}

pruefe('offen nie unter 0', rechneAnbieter(anbieter({ offen: 1, ziele: [ziel('a'), ziel('b')] }), gemeldet({ seitPruefstand: new Map([[P, new Set(['a', 'b'])]]) })).offen, 0)

{
  const g = gemeldet({
    seitPruefstand: new Map([[P, new Set(['s1', 's2', 's3'])]]),
    staffeln: new Map([['s1', new Set([1])], ['s2', new Set([1])]]),
    wartendeStaffeln: new Map([['s2', new Set([2])]]),
  })
  const r = rechneAnbieter(anbieter({ ziele: [ziel('s1', { staffeln: [1, 2] }), ziel('s2', { staffeln: [1, 2] }), ziel('s3', { staffeln: [] })] }), g)
  pruefe('Staffeln: offen, bis jede gemeldet oder wartend ist; leere Staffelliste wie ohne', r.ziele.map((z) => z.url), ['s1'])
  pruefe('Staffeln: Adresse zählt trotzdem als erledigt in „offen“', r.offen, 2)
}

pruefe(
  'gedeckte Ziele fallen weg, zählen aber nicht als erledigt',
  (({ offen, ziele }) => [offen, ziele.map((z) => z.url)])(rechneAnbieter(anbieter({ ziele: [ziel('a'), ziel('b')] }), gemeldet({ gedeckt: new Set(['a']) }))),
  [5, ['b']],
)

{
  const r = rechneAnbieter(
    anbieter({ ohneSeite: 99, ziele: [ziel('t')], suchAdressen: ['q1', 'q2', 'q3'] }),
    gemeldet({ seitPruefstand: new Map([[P, new Set(['q1'])]]), unterwegs: new Map([[P, new Set(['q2'])]]) }),
  )
  pruefe('Suchadressen: hinter den Titelseiten, ohne Titel, erledigte fallen weg', r.ziele, [ziel('t'), { url: 'q3', titel: '' }])
  pruefe('Suchadressen: ohneSeite gezählt statt übernommen, nicht in „titel“, offen = Titel + Suchen', [r.ohneSeite, r.titel, r.offen, r.ziel], [1, 1, 2, 't'])
}

pruefe('nur Suchadressen: erstes Ziel ist die erste offene Suche', rechneAnbieter(anbieter({ suchAdressen: ['q1', 'q2'] }), gemeldet({ seitPruefstand: new Map([[P, new Set(['q1'])]]) })).ziel, 'q2')

{
  const viele = Array.from({ length: 40 }, (_, i) => ziel(`z${i}`))
  pruefe('alle Ziele, nicht die ersten 25', rechneAnbieter(anbieter({ ziele: viele }), gemeldet()).ziele.length, 40)
}

{
  const g = gemeldet({ seitPruefstand: new Map([[P, new Set(['t1'])]]), erwartet: new Set(['q2']) })
  const r = rechneAnbieter(anbieter({ offen: 40, ziele: [ziel('t1'), ziel('t2'), ziel('t3')], suchAdressen: ['q1', 'q2', 'q3', 'q4'] }), g)
  pruefe('Suche mit bestätigter Auswahl zählt nicht (wie suchOffen() der Erweiterung), auch nicht als Ziel', [r.ohneSeite, r.ziele.map((z) => z.url)], [3, ['t2', 't3', 'q1', 'q3', 'q4']])
  pruefe('mit Suchliste ist offen die Summe der Teile, unabhängig von der Staffelzahl des Prüfstands (40)', [r.offen, r.titel + r.ohneSeite], [5, 5])
}
pruefe('Summe der Teile auch ohne Meldungen', ((r) => r.offen === r.titel + r.ohneSeite)(rechneAnbieter(anbieter({ offen: 9, ziele: [ziel('a')], suchAdressen: ['q1', 'q2'] }), gemeldet())), true)
pruefe('ohne Suchliste (Disney, Netflix) bleibt offen = Staffeln abzüglich erledigter Adressen', rechneAnbieter(anbieter({ offen: 9, ziele: [ziel('a')] }), gemeldet({ seitPruefstand: new Map([[P, new Set(['a'])]]) })).offen, 8)

if (fehler) process.exit(1)
console.log('check-pruefung-stand-anbieter: ok')
