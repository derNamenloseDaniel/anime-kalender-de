/**
 * Rückzug in den News (`lib/news-verlauf.ts`): „zurückgezogen“ nur, wenn die Aussage (Titel, Anbieter, Tag) wirklich nicht mehr dasteht.
 * Am 23.12.2026 trugen 16 von 49 durchgestrichenen Meldungen den Vermerk, obwohl derselbe Termin unter neuer Kennung danebenstand (Heidi, RTL+).
 */
import { pflegeTerminverlauf, type DatiertNews, type TerminVerlauf } from './lib/news-verlauf.ts'
import type { NewsArt, PlatformId, Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number) => ({ id, titleDe: `T${id}` }) as unknown as Title
const alt = (titelId: number, platform: PlatformId | undefined, art: NewsArt, datum: string): TerminVerlauf => ({
  datum,
  art,
  titelId,
  name: `T${titelId}`,
  wurzel: titelId,
  platform,
  am: '2026-12-10',
})
const neu = (release: string, titelId: number, platform: PlatformId | undefined, art: NewsArt, datum: string): DatiertNews =>
  ({ release, art, platform, datum, am: '2026-12-14', titel: titel(titelId), schluessel: release }) as DatiertNews

/** Verlauf: `vorher` stand unter alten Kennungen da, `jetzt` steht heute da. Ergebnis: je alte Kennung, was der Verlauf über sie ausliefert. */
function lauf(vorher: Record<string, TerminVerlauf>, jetzt: DatiertNews[]): Map<string, 'zurueckgezogen' | 'ersetzt'> {
  const raus = pflegeTerminverlauf({
    datiert: jetzt,
    nachId: new Map(),
    historie: { termine: Object.fromEntries(Object.entries(vorher).map(([r, v]) => [r, [v]])) },
    vorherige: [],
    name: (t) => t.titleDe!,
    wurzel: (t) => t.id,
    grenze: '2026-11-01',
    heute: '2026-12-23',
    nurOriginalton: new Set(),
  })
  return new Map(raus.map((m) => [m.release!, m.zurueckgezogen ? 'zurueckgezogen' : 'ersetzt']))
}

const steht = lauf(
  {
    'auto-a2y-rtl': alt(900001, 'rtlplus', 'angekuendigt', '2026-12-15'),
    'auto-a2y-disc': alt(900002, 'disc', 'disc', '2027-03-25'),
    'auto-art-wechsel': alt(900003, 'disc', 'angekuendigt', '2027-02-19'),
    'auto-nachgetragen': alt(900004, 'netflix', 'angekuendigt', '2026-12-01'),
    'auto-uhrzeit': alt(900005, 'adn', 'angekuendigt', '2026-12-20T18:00'),
  },
  [
    neu('rtl-neu', 900001, 'rtlplus', 'angekuendigt', '2026-12-15'),
    neu('disc-neu', 900002, 'disc', 'disc', '2027-03-25'),
    neu('art-neu', 900003, 'disc', 'disc', '2027-02-19'),
    neu('nach-neu', 900004, 'netflix', 'nachgetragen', '2026-12-01'),
    neu('uhr-neu', 900005, 'adn', 'angekuendigt', '2026-12-20'),
  ],
)
pruefe('Neue Kennung, gleicher Tag und Anbieter: kein Vermerk (Stream, Disc, Artwechsel, nachgetragen, Uhrzeit)', steht.size === 0, [...steht])

const weg = lauf(
  {
    'auto-anderer-tag': alt(900011, 'rtlplus', 'angekuendigt', '2026-12-15'),
    'auto-anderer-anbieter': alt(900012, 'netflix', 'angekuendigt', '2026-12-15'),
    'auto-anderer-titel': alt(900013, 'rtlplus', 'angekuendigt', '2026-12-18'),
    'auto-ganz-weg': alt(900014, 'joyn', 'angekuendigt', '2026-11-08'),
    'auto-verspaetet': alt(900015, 'crunchyroll', 'verspaetet', '2026-11-14'),
    'auto-ohne-anbieter': alt(900016, undefined, 'angekuendigt', '2026-12-16'),
  },
  [
    neu('a', 900011, 'rtlplus', 'angekuendigt', '2026-12-22'),
    neu('b', 900012, 'primevideo', 'angekuendigt', '2026-12-15'),
    neu('c', 900099, 'rtlplus', 'angekuendigt', '2026-12-18'),
    neu('d', 900015, 'crunchyroll', 'angekuendigt', '2026-11-14'),
    neu('e', 900016, undefined, 'angekuendigt', '2026-12-16'),
  ],
)
for (const r of ['auto-anderer-tag', 'auto-anderer-anbieter', 'auto-anderer-titel', 'auto-ganz-weg', 'auto-verspaetet', 'auto-ohne-anbieter'])
  pruefe(`bleibt zurückgezogen: ${r}`, weg.get(r) === 'zurueckgezogen', weg.get(r))

/* Die alte Kennung selbst ist verschoben, eine andere steht am alten Tag: „verschoben auf“ bleibt. */
const verschoben = lauf(
  { 'disc-vol1': alt(900021, 'disc', 'disc', '2026-12-04') },
  [neu('disc-vol1', 900021, 'disc', 'disc', '2026-12-18'), neu('disc-vol2', 900021, 'disc', 'disc', '2026-12-04')],
)
pruefe('verschoben bleibt „ersetzt“, auch wenn der alte Tag anderswo steht', verschoben.get('disc-vol1') === 'ersetzt', [...verschoben])

if (fehler) process.exit(1)
