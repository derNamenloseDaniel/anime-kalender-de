/**
 * **Anbieter-Filter gegen Titelansicht am gebauten Bestand** (28.12.2026: YouTube, WOW und Pluto TV hatten keine Pille, Paramount+ fand 1 von 68
 * Titeln, Prime Video ließ 212 aus). Je Streaming-Anbieter müssen drei Angaben übereinstimmen: die Titel, deren Titelansicht ihn als Weg oder Termin
 * zeigt, die Treffer des Filters und die Zahl an der Pille. Gerechnet mit den Funktionen der Seite: Ansicht `sortiereNachZugang` → `sichtbareWege` /
 * `sichtbareTermine` aus `titles.json`, Filter `filterTitles` aus der Kachel-Datei, wie der Besucher sie lädt. Durchgestrichene Ausgaben ohne Deutsch
 * (`ausgabenOhneDe`) nennt die Ansicht als „nicht hier“, sie zählen nicht. Disc, Kino und TV sind Arten mit eigener Zählung (`check-filter-zaehlung-bestand.ts`).
 * Dazu: Jede Pille des Kalenderfilters (`meta.platforms`) hat einen Termin im Kalender. Liest `public/data`, deshalb `check:bestand`.
 */
import { fuelleAuf, type DuenneListe } from '../shared/titel-rest.ts'
import { readFileSync } from 'node:fs'
import { fuerBesucher, istNurUntertitel } from '../shared/nur-deutsch.ts'
import { toIsoDate } from '../shared/time.ts'
import { PLATFORMS, type DataMeta, type PlatformId, type Release, type ReleaseEvent, type Title } from '../shared/types.ts'
import { sichtbareTermine, sichtbareWege } from '../web/src/components/detail/wege-sichtbar.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { anbieterDesShops } from '../web/src/lib/anbieter-des-wegs.ts'
import { anbieterDerDatenbank } from '../web/src/lib/filter-liste.ts'
import { zaehleFilterGen } from '../web/src/lib/filter-zaehlung.ts'
import { EMPTY_FILTERS, filterTitles } from '../web/src/lib/filters.ts'
import { titelQuelle } from '../web/src/lib/titel-quelle.ts'
import { melde } from './lib/quarantaene.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(new URL(`../public/data/${datei}`, import.meta.url), 'utf8')) as T
const meta = lies<DataMeta>('meta.json')
const heute = toIsoDate(new Date(meta.generatedAt))
const westlich = [...lies<Title[]>('cartoons.json'), ...lies<Title[]>('animationsfilme.json')]
const voll = titelQuelle([], lies<Title[]>('titles.json'), undefined, false, westlich)
const kachelZeilen = fuelleAuf(lies<DuenneListe>('datenbank-kacheln.json'), lies<Title[]>('titles-core.json')) ?? []
const kacheln = titelQuelle([], kachelZeilen, undefined, false, westlich)

const jeTitel = (liste: Release[]): Map<number, Release[]> => {
  const karte = new Map<number, Release[]>()
  for (const r of liste) karte.set(r.titleId, [...(karte.get(r.titleId) ?? []), r])
  return karte
}
/* Dieselbe Aufteilung wie `data.ts`: Termine mit Untertiteln allein stehen getrennt. */
const releases = lies<Release[]>('releases.json')
const releasesByTitle = jeTitel(fuerBesucher(releases))
const nurUntertitelByTitle = jeTitel(releases.filter(istNurUntertitel))

const ARTEN = new Set<PlatformId>(['disc', 'kino', 'tv', 'unbekannt'])
const ANBIETER = (Object.keys(PLATFORMS) as PlatformId[]).filter((p) => !ARTEN.has(p))

/** Die Anbieter, die die Titelansicht als Pille zeigt. */
function anbieterDerAnsicht(t: Title): Set<string> {
  const [termine, omu] = [releasesByTitle.get(t.id) ?? [], nurUntertitelByTitle.get(t.id) ?? []]
  const wege = sichtbareWege(sortiereNachZugang({ title: t }), t, [...termine, ...omu])
  return new Set([
    ...wege.flatMap((g) => [...g.plattformen.map((s) => s.platform), ...g.streamWege.map((w) => anbieterDesShops(w.shop).id)]),
    ...sichtbareTermine(termine.filter((r) => r.releaseType !== 'disc'), wege).map((r) => r.platform),
  ])
}

const ansicht = new Map<PlatformId, Set<number>>(ANBIETER.map((p) => [p, new Set()]))
for (const t of voll) for (const p of anbieterDerAnsicht(t)) ansicht.get(p as PlatformId)?.add(t.id)

function pillenZahlen(): ReadonlyMap<PlatformId, number> {
  const gen = zaehleFilterGen(kacheln, releasesByTitle, heute, false, 'relevanz', '', nurUntertitelByTitle)
  for (;;) {
    const r = gen.next()
    if (r.done) return r.value.platforms
  }
}
const zahlen = pillenZahlen()
const pillen = anbieterDerDatenbank(meta.platforms, [], zahlen)

let verletzt = 0
const fehler = (text: string): void => {
  verletzt++
  console.error(`  ✖ ${text}`)
}

console.log(`Anbieter-Filter gegen Titelansicht, ${voll.length} Titel:`)
for (const p of ANBIETER) {
  const soll = ansicht.get(p)!
  const treffer = new Set(filterTitles(kacheln, { releasesByTitle, nurUntertitelByTitle } as never, { ...EMPTY_FILTERS, platforms: [p] }, heute, new Set()).map((t) => t.id))
  const fehlt = [...soll].filter((id) => !treffer.has(id))
  const zuViel = [...treffer].filter((id) => !soll.has(id))
  for (const id of fehlt) melde(id, 'anbieter-filter', `Titelansicht nennt ${PLATFORMS[p].name}, der Filter lässt den Titel aus`)
  for (const id of zuViel) melde(id, 'anbieter-filter', `Filter ${PLATFORMS[p].name} zeigt den Titel, die Titelansicht nennt den Anbieter nicht`)
  const zeile = `${PLATFORMS[p].name}: Ansicht ${soll.size}, Filter ${treffer.size}, Pille ${pillen.includes(p) ? zahlen.get(p) : 'fehlt'}`
  if (fehlt.length || zuViel.length) fehler(`${zeile}; fehlt ${JSON.stringify(fehlt.slice(0, 5))}, zu viel ${JSON.stringify(zuViel.slice(0, 5))}`)
  else if (pillen.includes(p) !== soll.size > 0 || (zahlen.get(p) ?? 0) !== soll.size) fehler(`${zeile}; die Pille stimmt nicht`)
  else console.log(`  ✓ ${zeile}`)
}

const mitTermin = new Set(lies<ReleaseEvent[]>('events.json').map((e) => e.platform))
const ohneTermin = meta.platforms.filter((p) => !mitTermin.has(p))
if (ohneTermin.length) fehler(`Kalenderfilter: Pille ohne Termin: ${ohneTermin.join(', ')}`)
else console.log(`  ✓ Kalenderfilter: alle ${meta.platforms.length} Anbieter haben Termine`)

/* Untergrenze, sonst ist ein Wächter ohne Fälle grün: 5.820 Nennungen am 28.12.2026. */
const nennungen = [...ansicht.values()].reduce((n, s) => n + s.size, 0)
if (nennungen < 2000) fehler(`nur ${nennungen} Anbieter-Nennungen in der Titelansicht, der Wächter misst nichts`)

console.log(verletzt ? `\ncheck-anbieter-filter-bestand: ${verletzt} Abweichung(en)` : '\ncheck-anbieter-filter-bestand: Filter, Pille und Titelansicht stimmen überein')
console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
