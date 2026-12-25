/**
 * Rückzug in den News (`lib/news-verlauf.ts`): „zurückgezogen“ nur, wenn die Aussage (Titel, Anbieter, Tag) wirklich nicht mehr dasteht.
 * Am 23.12.2026 trugen 16 von 49 durchgestrichenen Meldungen den Vermerk, obwohl derselbe Termin unter neuer Kennung danebenstand (Heidi, RTL+).
 */
import { pflegeTerminverlauf, type DatiertNews, type TerminVerlauf } from './lib/news-verlauf.ts'
import { baueNews, type NewsHistorie } from './lib/news.ts'
import { GRUND_NUR_ORIGINALTON } from '../shared/news-typen.ts'
import type { NewsArt, PlatformId, Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

festeUhr('2026-12-23T12:00:00Z')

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

/* Was vor der Grenze gemeldet wurde, kommt nicht als Rückzug wieder; der Tag der Grenze zählt noch. */
const alte = lauf({ 'vor-grenze': { ...alt(900017, 'joyn', 'angekuendigt', '2026-11-08'), am: '2026-10-31' }, 'auf-grenze': { ...alt(900018, 'joyn', 'angekuendigt', '2026-11-09'), am: '2026-11-01' } }, [])
pruefe('nur ab der Grenze', [...alte.keys()].join() === 'auf-grenze', [...alte])

/* Die alte Kennung selbst ist verschoben, eine andere steht am alten Tag: „verschoben auf“ bleibt. */
const verschoben = lauf(
  { 'disc-vol1': alt(900021, 'disc', 'disc', '2026-12-04') },
  [neu('disc-vol1', 900021, 'disc', 'disc', '2026-12-18'), neu('disc-vol2', 900021, 'disc', 'disc', '2026-12-04')],
)
pruefe('verschoben bleibt „ersetzt“, auch wenn der alte Tag anderswo steht', verschoben.get('disc-vol1') === 'ersetzt', [...verschoben])

/* Termine nur mit Untertiteln (25.12.2026, Detektiv Conan): keine neue Meldung, die alten sichtbar zurückgenommen. Durch `baueNews`, mehrere Bauten. */
const omuTermin = (slug: string, titleId: number, datum: string, sprache?: 'omu') =>
  ({ slug, titleId, platform: 'crunchyroll', releaseType: 'weekly', sources: [`https://www.anime2you.de/news/${titleId}/`], schedule: { firstEpisodeDate: datum }, ...(sprache ? { sprache } : {}) }) as unknown as Release
const bestand = [900031, 900032, 900033].map((id) => ({ id, slug: `t-${id}`, titleDe: `T${id}`, streams: [], keywords: [], genres: [] }) as unknown as Title)
const termine = (omu?: 'omu') => [omuTermin('omu-a', 900031, '2026-11-12', omu), omuTermin('omu-b', 900032, '2026-12-09', omu), omuTermin('deutsch', 900033, '2026-12-09')]
const bau = (releases: Release[], historie: NewsHistorie, nurOriginalton: ReadonlySet<string> = new Set()) =>
  baueNews(bestand, releases, [], [], historie, [], [], nurOriginalton, [], []).flatMap((e) => e.meldungen.map((m) => ({ am: e.am, m })))
const ENTFALLEN = 'Der Termin wurde zurückgezogen.'
const vermerkVon = (liste: ReturnType<typeof bau>) => liste.map(({ am, m }) => `${m.release} ${am} ${m.zurueckgezogen?.grund ?? 'gilt'}`).sort()

const frisch = vermerkVon(bau(termine('omu'), { zuerst: {} }))
pruefe('OmU-Termine geben keine neue Meldung, der deutsche Termin schon', frisch.length === 1 && frisch[0] === 'deutsch 2026-12-09 gilt', frisch)
const gedaechtnis: NewsHistorie = { zuerst: {} }
pruefe('Ausgangslage: als deutsch geführt stehen drei Ankündigungen', bau(termine(), gedaechtnis).length === 3)
const zurueck = vermerkVon(bau(termine('omu'), gedaechtnis))
pruefe(
  'alte OmU-Ankündigungen: zurückgezogen (nur Originalton), Tag der Meldung bleibt',
  JSON.stringify(zurueck) === JSON.stringify(['deutsch 2026-12-09 gilt', `omu-a 2026-11-12 ${GRUND_NUR_ORIGINALTON}`, `omu-b 2026-12-09 ${GRUND_NUR_ORIGINALTON}`]),
  zurueck,
)
pruefe('dritter Bau: dieselbe Ausgabe', JSON.stringify(vermerkVon(bau(termine('omu'), gedaechtnis))) === JSON.stringify(zurueck))
/* Ein widerlegter deutscher Termin behält seinen Grund, auch neben OmU-Terminen. */
const ohneDeutsch = vermerkVon(bau([...termine('omu').slice(0, 2), { ...termine()[2]!, widerlegt: { gemeldet: true } } as unknown as Release], gedaechtnis))
pruefe('widerlegter deutscher Termin: „zurückgezogen“, nicht „nur Originalton“', ohneDeutsch.includes(`deutsch 2026-12-09 ${ENTFALLEN}`), ohneDeutsch)


/* Die Quelle selbst nennt nur Originalton (Vorschlag aus dem Artikel): derselbe Grund auch ohne Sprachfeld am Termin. */
const widerlegtDeutsch = { ...termine()[2]!, widerlegt: { gemeldet: true } } as unknown as Release
const ausQuelle: NewsHistorie = { zuerst: {} }
bau([termine()[2]!], ausQuelle)
const grund = vermerkVon(bau([widerlegtDeutsch], ausQuelle, new Set(['https://www.anime2you.de/news/900033/'])))
pruefe('Quelle nennt nur Originalton: dieser Grund', grund.join() === `deutsch 2026-12-09 ${GRUND_NUR_ORIGINALTON}`, grund)

/* „Nachgereicht“ unter alter Kennung neben der gültigen Ankündigung desselben Tages (25.12.2026, Black Clover). Durch `baueNews`, zwei Bauten. */
const nachgereicht = (slug: string, titleId: number) =>
  ({ ...omuTermin(slug, titleId, '2026-10-03'), schedule: { firstEpisodeDate: '2026-10-03', verpasst: { 1: { erwartetAm: '2026-11-06T16:00:00.000Z', erschienenAm: '2026-11-07T16:00:00.000Z' } } } }) as unknown as Release
const alteTermine = [nachgereicht('alt-a', 900031), nachgereicht('alt-b', 900032), nachgereicht('bleibt', 900033)]
const spaet = (liste: ReturnType<typeof bau>) => liste.filter(({ m }) => m.art === 'nachgereicht').map(({ m }) => `${m.release} ${m.zurueckgezogen ? 'zurueck' : m.ersetzt ? 'ersetzt' : 'gilt'}`).sort()
const verlaufSpaet: NewsHistorie = { zuerst: {} }
pruefe('Ausgangslage: drei „nachgereicht“', spaet(bau(alteTermine, verlaufSpaet)).length === 3)
/* a und b stehen unter neuer Kennung am selben Tag da (b an anderem Tag: bleibt zurückgezogen); „bleibt“ verliert nur seinen Vermerk. */
const neueTermine = [omuTermin('neu-a', 900031, '2026-11-07'), omuTermin('neu-b', 900032, '2026-11-14'), omuTermin('bleibt', 900033, '2026-11-07')]
const nach = spaet(bau(neueTermine, verlaufSpaet))
pruefe('neue Kennung am selben Tag: kein Vermerk; anderer Tag oder dieselbe Kennung: zurückgezogen', JSON.stringify(nach) === JSON.stringify(['alt-b zurueck', 'bleibt zurueck']), nach)

if (fehler) process.exit(1)
