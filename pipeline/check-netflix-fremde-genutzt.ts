/**
 * Fälle zu `findeGenutzteFremde` und zur Bestandsprüfung `check-netflix-fremde-genutzt-bestand.ts` (13.12.2026, Anlass Tougen Anki
 * 177474: Adresse 81969861 in der Sperrliste und trotzdem in Staffelliste und Handbeleg). Alles gegen eine Wegwerf-Wurzel (`AK_ROOT`),
 * ohne `public/data` der echten Wurzel. Je Rolle zwei Glieder: fremd und genutzt (Staffelliste; Beleg), fremd und ungenutzt, nicht fremd
 * und genutzt. Läuft in `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BEKANNT, EIGENE, findeGenutzteFremde, ladeGenutzteFremde, netflixAdresse, teileFunde } from './lib/netflix-fremde-genutzt.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  faelle++
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const N = (id: string) => `https://www.netflix.com/title/${id}`
// Erfundene Kennungen (nie echte Adressen): A nur Staffelliste, B nur Beleg, C beides, D fremd und ungenutzt, E fremd und ungenutzt, F, G nicht fremd und genutzt.
const A = '900100001'
const B = '900100002'
const C = '900100003'
const D = '900100004'
const E = '900100005'
const F = '900100006'
const G = '900100007'
const fremde = [C, A, E, B, D].map((id) => ({ url: N(id), richtig: N(`${id}9`), kennungen: ['1'], beleg: 'Probe' }))
const wurzelDatei = (wurzel: string, pfad: string, inhalt: string) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), inhalt)
}
const staffeln = Object.fromEntries([A, C, F, G].map((id) => [id, { staffeln: [{ seq: 1, name: 'St. 1', folgen: 12, erste: 1 }], gemeldetAm: '2026-09-28' }]))
const belegYaml = [
  [900001, B],
  [900002, C],
  [99, C],
  [900003, G],
  [900004, F],
]
  .map(([id, adr]) => `- anilistId: ${id}\n  platform: netflix\n  url: https://www.netflix.com/de/title/${adr}\n  dub: true\n`)
  .join('')
// Ein Prime-Beleg an einer Netflix-fremden Zahl zählt nicht (kein Netflix-Link).
const primeBeleg = `- anilistId: 900005\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/${D}\n  dub: true\n`

function baue(wurzel: string, mitStaffeln = true, mitBeleg = true): void {
  wurzelDatei(wurzel, 'data/netflix-fremde-meldungen.json', JSON.stringify(fremde))
  wurzelDatei(wurzel, 'data/anbieter-staffeln.json', JSON.stringify(mitStaffeln ? staffeln : {}))
  wurzelDatei(wurzel, 'data/dub-confirmed.yaml', (mitBeleg ? belegYaml : '') + primeBeleg || '[]\n')
}

const wurzel = mkdtempSync(join(tmpdir(), 'netflix-fremde-genutzt-'))
try {
  // Reine Funktion und Leser
  baue(wurzel)
  const funde = ladeGenutzteFremde(wurzel)
  pruefe('Funde: genau A, B, C (aufsteigend), D und E ungenutzt, F und G nicht fremd', funde.map((f) => f.adresse).join(',') === [A, B, C].join(','), funde)
  pruefe('A: nur Staffelliste, kein Beleg', funde[0]!.staffelliste === true && funde[0]!.belege.length === 0, funde[0])
  pruefe('B: nur Beleg 900001 (Adresse mit /de/), keine Staffelliste', funde[1]!.staffelliste === false && funde[1]!.belege.join() === '900001', funde[1])
  pruefe('C: Staffelliste und zwei Belege, numerisch sortiert (99 vor 900002)', funde[2]!.staffelliste === true && funde[2]!.belege.join() === '99,900002', funde[2])
  pruefe('Fund nennt die richtige Adresse', funde[0]!.richtig === N(`${A}9`), funde[0])
  pruefe('D: Prime-Beleg an gleicher Kennung zählt nicht', !funde.some((f) => f.adresse === D))
  pruefe('F und G: genutzt, aber nicht in der Sperrliste: kein Fund', !funde.some((f) => f.adresse === F || f.adresse === G))

  baue(wurzel, false, true)
  pruefe('ohne Staffelliste bleiben B und C über den Beleg', ladeGenutzteFremde(wurzel).map((f) => f.adresse).join() === [B, C].join())
  baue(wurzel, true, false)
  pruefe('ohne Belege bleiben A und C über die Staffelliste', ladeGenutzteFremde(wurzel).map((f) => f.adresse).join() === [A, C].join())
  wurzelDatei(wurzel, 'data/dub-confirmed.yaml', '# leer\n')
  pruefe('leere Belegdatei (nur Kommentar), Staffelliste da: nur A und C', ladeGenutzteFremde(wurzel).map((f) => f.adresse).join() === [A, C].join())
  rmSync(join(wurzel, 'data/dub-confirmed.yaml'))
  rmSync(join(wurzel, 'data/anbieter-staffeln.json'))
  pruefe('ohne beide Dateien: keine Funde, kein Absturz', ladeGenutzteFremde(wurzel).length === 0)
  pruefe('ohne Sperrliste (Kulisse): keine Funde', ladeGenutzteFremde(join(wurzel, 'leer')).length === 0)

  pruefe('netflixAdresse: mit Sprachteil, ohne, fremder Host, leer', netflixAdresse(`https://www.netflix.com/de/title/${A}`) === A && netflixAdresse(N(B)) === B && netflixAdresse(`https://www.amazon.de/dp/${A}`) === null && netflixAdresse(null) === null)
  pruefe(
    'findeGenutzteFremde: dieselbe Adresse zweimal in der Sperrliste ergibt einen Fund',
    findeGenutzteFremde([fremde[1]!, fremde[1]!], [A], []).length === 1,
  )
  const mitStaffeln = (dazu: object) => findeGenutzteFremde([{ url: N(A), richtig: N(B), staffeln: [3], ...dazu }], [A], []).length
  pruefe('nur Staffelnummern, die es auf der Seite nicht gibt: kein Fund; mit Kennung oder gti schon', [mitStaffeln({}), mitStaffeln({ kennungen: ['1'] }), mitStaffeln({ gti: ['1'] })].join() === '0,1,1')

  // Bekannt-Liste: neu = nicht in BEKANNT, veraltet = in BEKANNT ohne Fund
  const bekannt = { [A]: 'Grund', [D]: 'Grund' }
  const teil = teileFunde(funde, bekannt)
  pruefe('teileFunde: B und C sind neu', teil.neu.map((f) => f.adresse).join() === [B, C].join(), teil.neu)
  pruefe('teileFunde: D steht in BEKANNT ohne Fund, A nicht veraltet', teil.veraltet.join() === D, teil.veraltet)
  pruefe('teileFunde: alles bekannt, nichts neu', teileFunde(funde, { [A]: 'g', [B]: 'g', [C]: 'g' }).neu.length === 0)
  pruefe('BEKANNT: höchstens neun Altfälle (darf nur sinken), jeder mit Grund', Object.keys(BEKANNT).length <= 9 && Object.values(BEKANNT).every((g) => g.length > 30), Object.keys(BEKANNT).length)

  // Eigene Seite: frei ist nur der Besitzer
  const mitBesitzer = (titel: number) => teileFunde(funde, {}, { [B]: { titel, grund: 'g' } }).neu.map((f) => f.adresse).join()
  pruefe('eigene Seite: der Beleg des Besitzers ist kein Fund, andere Adressen bleiben', mitBesitzer(900001) === [A, C].join(), mitBesitzer(900001))
  pruefe('eigene Seite: der Beleg eines anderen Titels bleibt ein Fund', mitBesitzer(900002) === [A, B, C].join(), mitBesitzer(900002))
  const geteilt = teileFunde(funde, {}, { [C]: { titel: 99, grund: 'g' } }).neu.map((f) => f.adresse).join()
  pruefe('eigene Seite: Besitzer und ein zweiter Titel: bleibt ein Fund', geteilt === [A, B, C].join(), geteilt)
  const nurListe = teileFunde(funde, {}, { [A]: { titel: 1, grund: 'g' } }).neu.map((f) => f.adresse).join()
  pruefe('eigene Seite: nur die Staffelliste nutzt sie: kein Fund', nurListe === [B, C].join(), nurListe)
  const louds = (belege: number[]) => teileFunde([{ adresse: '81186971', richtig: N('81184735'), staffelliste: true, belege }]).neu.length
  pruefe('Louds 81186971: eigener Beleg frei, Barbie dort weiter rot', [louds([-68073]), louds([-211638]), louds([-211638, -68073])].join() === '0,1,1')
  pruefe('EIGENE: jede Seite mit Besitzer und Messung, keine zugleich in BEKANNT', Object.entries(EIGENE).every(([a, e]) => e.titel !== 0 && e.grund.length > 60 && !(a in BEKANNT)))

  // Prozess: die Bestandsprüfung gegen die Kulisse (cwd = Kulisse, AK_ROOT = Kulisse)
  const tsx = createRequire(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json')).resolve('tsx/cli')
  const skript = join(dirname(fileURLToPath(import.meta.url)), 'check-netflix-fremde-genutzt-bestand.ts')
  const lauf = (): { status: number | null; aus: string } => {
    const r = spawnSync(process.execPath, [tsx, skript], { cwd: wurzel, encoding: 'utf8', timeout: 120000, env: { ...process.env, AK_ROOT: wurzel } })
    return { status: r.status, aus: `${r.stdout}\n${r.stderr}` }
  }
  const titelDatei = (titel: unknown[]) => wurzelDatei(wurzel, 'public/data/titles.json', JSON.stringify(titel))
  baue(wurzel)
  titelDatei([{ id: 900001, streams: [] }, { id: 900002, streams: [{ url: N(C) }] }, { id: 900009, streams: [{ url: N(A) }] }, { id: 900010, streams: [{ url: N(F) }] }])
  const rot = lauf()
  pruefe('Prozess: neue Adressen A, B, C sind rot (Exit 1, VERSTÖSSE: 3)', rot.status === 1 && rot.aus.includes('VERSTÖSSE: 3'), rot)
  const marken = [...rot.aus.matchAll(/QUARANTAENE \{"titleId":(\d+)/g)].map((m) => Number(m[1])).sort((x, y) => x - y)
  pruefe('Prozess: Marken: 900001 nur über den Beleg (kein Weg), 900002 über Beleg und Weg, 900009 nur über den Weg; nicht für F', marken.join() === [900001, 900002, 900009].join(), marken)
  pruefe('Prozess: nennt Adresse und richtige Adresse', rot.aus.includes(`${A} (richtig ${N(`${A}9`)}`), rot)

  // alles bekannt: Sperrliste und Staffelliste nur mit Adressen aus BEKANNT
  const [k1, k2] = Object.keys(BEKANNT) as [string, string]
  wurzelDatei(wurzel, 'data/netflix-fremde-meldungen.json', JSON.stringify([k1, k2].map((id) => ({ url: N(id), richtig: N(`${id}9`), beleg: 'Probe' }))))
  wurzelDatei(wurzel, 'data/anbieter-staffeln.json', JSON.stringify(Object.fromEntries([k1, k2].map((id) => [id, { staffeln: [], gemeldetAm: '2026-09-28' }]))))
  wurzelDatei(wurzel, 'data/dub-confirmed.yaml', '[]\n')
  const gruen = lauf()
  pruefe('Prozess: bekannte Adressen sind grün (Exit 0, VERSTÖSSE: 0)', gruen.status === 0 && gruen.aus.includes('VERSTÖSSE: 0'), gruen)
  pruefe('Prozess: übrige BEKANNT-Einträge ohne Fund warnen', gruen.aus.includes('⚠ WARNUNG netflix-fremde-genutzt') && gruen.aus.split('⚠ WARNUNG').length - 1 === Object.keys(BEKANNT).length - 2, gruen.aus)
  pruefe('Prozess: ohne neuen Fund keine Marke', !gruen.aus.includes('QUARANTAENE'))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(fehler ? `\n${fehler} von ${faelle} Fällen verletzt.` : `check-netflix-fremde-genutzt: ${faelle} Fälle grün.`)
process.exit(fehler ? 1 : 0)
