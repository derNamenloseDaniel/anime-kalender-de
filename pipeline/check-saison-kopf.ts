/**
 * Zusicherungen zur Kopfdatei der Saison (`shared/saison-kopf.ts`, Datei `saison-kopf.json`, Bau-Phase `13-14-2-saison-kopf.ts`, N-750):
 * 1. Schnitt: Die Kopfdatei trägt die Serien (TV, ONA) der Saison des Bautags in der Reihenfolge des Kerns, dazu alle ihre Releases, nichts Fremdes.
 * 2. Gleiche Zeilen: Der Reiter „Jetzt“ rechnet aus der Kopfdatei allein dieselben Zeilen wie aus dem vollen Kern (`zeilenDerSaison`).
 * 3. Prüfung und Gültigkeit: Widersprüche fallen auf; die Datei gilt am Tag des Baus und am Tag danach, nur in derselben Saison.
 * 4. Start: nur der Reiter „Jetzt“ ohne Titel, mit vorgeladener Kopfdatei; Laden nur Kopfdatei und meta.json, `data.teil` markiert den Ausschnitt.
 * 5. Vorladen: das Skript im Kopf der Seite läuft in einer Kulisse (Adresse, Datum, Speicher fest) und wählt die Saison-Dateien nur dort, wo die App sie nutzt.
 * 6. Verdrahtung: Bau, Übersetzung der Kennungen, Start der App, Ansicht.
 * Aufruf: `npm run check:logic` (steckt darin) oder `npx tsx pipeline/check-saison-kopf.ts`.
 */
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import type { Release, Title } from '../shared/types.ts'
import { SAISON_KOPF_DATEI, saisonKopfFenster, saisonKopfGiltHeute } from '../shared/saison-kopf.ts'
import { baueSaisonKopf, pruefeSaisonKopf, titelDerSaison } from '../shared/saison-kopf-bau.ts'
import { uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'
import { vorladeSkript } from '../tools/vite-vorladen.ts'

const g = globalThis as Record<string, unknown>
const speicher = new Map<string, string>()
g.localStorage = {
  getItem: (k: string) => speicher.get(k) ?? null,
  setItem: (k: string, v: string) => void speicher.set(k, v),
  removeItem: (k: string) => void speicher.delete(k),
}
g.window = { localStorage: g.localStorage, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true }

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-19'
const titel = (id: number, extra: object = {}): Title => ({ id, slug: `t-${id}`, titleRomaji: `Titel ${id}`, format: 'TV', jpYear: 2026, jpSeason: 'FALL', genres: ['Action'], streams: [], coverImage: 'https://example.invalid/c.jpg', ...extra }) as unknown as Title
const release = (titleId: number, extra: object = {}): Release => ({ slug: `r-${titleId}`, titleId, name: `R ${titleId}`, platform: 'netflix', releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2026-10-05', episodeCount: 12 }, ...extra }) as unknown as Release
const DEUTSCH = { deErstausgabe: { von: '2026-10-05', synchro: true } }
/* Kern in der Reihenfolge der Datei: 5 Sommer, 1 Herbst (deutsch), 4 Film, 2 ONA Herbst, 6 Vorjahr, 3 Herbst (angekündigt), 7 Herbst Ecchi. */
const KERN = [
  titel(5, { jpSeason: 'SUMMER' }),
  titel(1, DEUTSCH),
  titel(4, { format: 'MOVIE' }),
  titel(2, { format: 'ONA' }),
  titel(6, { jpYear: 2025 }),
  titel(3, { ankuendigung: { synchro: 'angekuendigt' } }),
  titel(7, { genres: ['Ecchi'] }),
]
const RELEASES = [release(5), release(1), release(1, { slug: 'r-1-omu', sprache: 'omu' }), release(4), release(2, { schedule: { firstEpisodeDate: '2027-01-10', episodeCount: 12 } }), release(3, { schedule: { firstEpisodeDate: '2027-02-01', estimated: true } })]
const ids = (l: { id: number }[]) => l.map((t) => t.id).join()

const { zeilenDerSaison } = await import('../web/src/lib/saison.ts')
const { loadSaisonKopfStart } = await import('../web/src/lib/data.ts')
const { saisonLage, saisonStartMoeglich } = await import('../web/src/lib/saison-start.ts')
const { holeKopf } = await import('../web/src/lib/start-daten.ts')

const kopf = baueSaisonKopf(KERN, RELEASES, HEUTE)

console.log('\nSchnitt: die Serien der Saison')
pruefe('die Kopfdatei trägt genau die Serien (TV, ONA) der Herbst-Saison 2026 in der Reihenfolge des Kerns; Film, Sommer und Vorjahr fehlen', ids(kopf.titles) === '1,2,3,7', ids(kopf.titles))
pruefe('titelDerSaison nimmt die Serien einer Saison, auch einer anderen', ids(titelDerSaison(KERN, { jahr: 2026, saison: 'FALL' }, RELEASES, {}, HEUTE)) === '1,2,3,7' && ids(titelDerSaison(KERN, { jahr: 2026, saison: 'SUMMER' }, RELEASES, {}, HEUTE)) === '5' && ids(titelDerSaison(KERN, { jahr: 2025, saison: 'FALL' }, RELEASES, {}, HEUTE)) === '6')
pruefe('Stand und Saison stehen in der Datei', kopf.stand === HEUTE && kopf.saison.jahr === 2026 && kopf.saison.saison === 'FALL', [kopf.stand, kopf.saison])
pruefe('ihre Releases stehen dabei (auch die nur mit Untertiteln), die der anderen Titel nicht', kopf.releases.map((r) => r.slug).join() === 'r-1,r-1-omu,r-2,r-3', kopf.releases.map((r) => r.slug))
pruefe('die Titel sind die Objekte des Kerns (kein Feld verloren)', kopf.titles.every((t) => JSON.stringify(t) === JSON.stringify(KERN.find((k) => k.id === t.id))))
pruefe('der Januar zählt zu Winter: andere Saison, andere Titel', ids(baueSaisonKopf([titel(8, { jpYear: 2027, jpSeason: 'WINTER' }), ...KERN], RELEASES, '2027-01-02').titles) === '8')

console.log('\nGleiche Zeilen: Kopfdatei und voller Kern')
function zeilen(titles: Title[], releases: Release[]): string {
  const byTitle = new Map<number, Release[]>()
  for (const r of releases.filter((x) => (x as { sprache?: string }).sprache !== 'omu')) byTitle.set(r.titleId, [...(byTitle.get(r.titleId) ?? []), r])
  return JSON.stringify(zeilenDerSaison(titles, byTitle, { jahr: 2026, saison: 'FALL' }, undefined, HEUTE))
}
const ausKopf = zeilen(kopf.titles, kopf.releases)
const ausKern = zeilen(KERN, RELEASES)
pruefe('der Reiter „Jetzt“ rechnet aus der Kopfdatei allein dieselben Zeilen wie aus dem vollen Kern', ausKopf === ausKern)
pruefe('die Zeilen sind vier: erschienen (1) vor den kommenden (2 mit Termin, 3, 7)', (JSON.parse(ausKopf) as { id: number }[]).map((z) => z.id).join() === '1,2,3,7', ausKopf.slice(0, 80))
pruefe('ohne die Releases änderte sich die Liste (Termin, Stufe): Die Releases gehören in die Kopfdatei', zeilen(kopf.titles, []) !== ausKern)

console.log('\nPrüfung: Widersprüche fallen auf')
const gut = () => pruefeSaisonKopf(JSON.parse(JSON.stringify(kopf)) as typeof kopf, KERN, RELEASES, HEUTE)
pruefe('die gebaute Kopfdatei besteht die Prüfung', gut().length === 0, gut())
const mit = (f: (k: typeof kopf) => void): string[] => {
  const k = JSON.parse(JSON.stringify(kopf)) as typeof kopf
  f(k)
  return pruefeSaisonKopf(k, KERN, RELEASES, HEUTE)
}
pruefe('ein fehlender Titel fällt auf', mit((k) => void k.titles.pop()).length > 0)
pruefe('ein fremder Titel fällt auf', mit((k) => void k.titles.push(KERN[0]!)).length > 0)
pruefe('vertauschte Reihenfolge fällt auf', mit((k) => void k.titles.reverse()).length > 0)
pruefe('ein geänderter Wert fällt auf', mit((k) => void (k.titles[0]!.score = 1)).some((f) => f.includes('weicht')))
pruefe('ein fehlendes Release fällt auf', mit((k) => void k.releases.pop()).length > 0)
pruefe('ein fremdes Release fällt auf', mit((k) => void k.releases.push(release(4))).length > 0)
pruefe('ein anderer Stand fällt auf', mit((k) => void (k.stand = '2026-12-18')).some((f) => f.includes('Stand')))
pruefe('eine andere Saison fällt auf', mit((k) => void (k.saison = { jahr: 2026, saison: 'SUMMER' })).some((f) => f.includes('Saison')))

console.log('\nGültigkeit: Tag des Baus und Tag danach, nur dieselbe Saison')
pruefe('das Fenster: Tag des Baus und der Tag danach', JSON.stringify(saisonKopfFenster('2026-12-18')) === '{"von":"2026-12-18","bis":"2026-12-19"}', saisonKopfFenster('2026-12-18'))
pruefe('am letzten Tag der Saison (31.12.) gilt sie nur an diesem Tag: am Tag danach ist Winter', JSON.stringify(saisonKopfFenster('2026-12-31')) === '{"von":"2026-12-31","bis":"2026-12-31"}', saisonKopfFenster('2026-12-31'))
pruefe('auch am 30.09., 31.03. und 30.06. endet das Fenster mit dem Tag', saisonKopfFenster('2026-09-30').bis === '2026-09-30' && saisonKopfFenster('2027-03-31').bis === '2027-03-31' && saisonKopfFenster('2027-06-30').bis === '2027-06-30')
pruefe('mitten in der Saison reicht das Fenster einen Tag weiter', saisonKopfFenster('2026-11-30').bis === '2026-12-01')
const k18 = { stand: '2026-12-18', saison: { jahr: 2026, saison: 'FALL' } } as const
pruefe('am Tag des Baus und am Tag danach gilt sie', saisonKopfGiltHeute(k18, '2026-12-18') && saisonKopfGiltHeute(k18, '2026-12-19'))
pruefe('zwei Tage danach und einen Tag davor nicht', !saisonKopfGiltHeute(k18, '2026-12-20') && !saisonKopfGiltHeute(k18, '2026-12-17'))
pruefe('über den Jahreswechsel nicht (am 01.01. ist Winter 2027, die Datei trägt Herbst 2026)', !saisonKopfGiltHeute({ stand: '2026-12-31', saison: { jahr: 2026, saison: 'FALL' } }, '2027-01-01'))
pruefe('eine Datei mit anderer Saison gilt auch am Tag des Baus nicht', !saisonKopfGiltHeute({ stand: '2026-12-18', saison: { jahr: 2026, saison: 'SUMMER' } }, '2026-12-18'))

console.log('\nStart: nur der Reiter „Jetzt“ ohne Titel, mit vorgeladener Kopfdatei')
{
  const fenster = g.window as { __akSaison?: boolean }
  const route = (teil: object = {}) => ({ view: 'saison', title: undefined, ...teil }) as never
  pruefe('die Saison ohne Reiterangabe startet aus der Kopfdatei', saisonStartMoeglich(route()) === true)
  pruefe('der Reiter „jetzt“ ausdrücklich auch', saisonStartMoeglich(route({ saison: 'jetzt' })) === true)
  pruefe('„zuletzt“ und „ausblick“ brauchen die vollen Dateien', saisonStartMoeglich(route({ saison: 'zuletzt' })) === false && saisonStartMoeglich(route({ saison: 'ausblick' })) === false)
  pruefe('ein Titel im Link braucht die vollen Daten (das Panel wartet auf sie)', saisonStartMoeglich(route({ title: 21 })) === false)
  pruefe('eine andere Ansicht startet nicht aus der Saison-Kopfdatei', saisonStartMoeglich(route({ view: 'woche' })) === false && saisonStartMoeglich(route({ view: 'verpasst' })) === false)
  fenster.__akSaison = false
  pruefe('hat das Skript im Kopf der Seite die vollen Dateien vorgeladen (__akSaison false), bleibt es dabei', saisonStartMoeglich(route()) === false)
  fenster.__akSaison = true
  pruefe('hat es die Kopfdatei vorgeladen, gilt sie', saisonStartMoeglich(route()) === true)
  delete fenster.__akSaison
}

console.log('\nLage: was die Kopfdatei der Ansicht gibt')
{
  const route = (teil: object = {}) => ({ view: 'saison', title: undefined, ...teil }) as never
  const teil = { data: { titles: [] }, stand: HEUTE, saison: { jahr: 2026, saison: 'FALL' } } as never
  const lage = (t: unknown, r: never, heute = HEUTE) => saisonLage(t as never, r, heute)
  pruefe('ohne Kopfdatei: kein Datensatz, nichts gilt', lage(undefined, route()).data === undefined && lage(undefined, route()).gueltig === false)
  pruefe('Saison, Reiter „Jetzt“, kein Titel: der Datensatz der Kopfdatei, und er reicht', lage(teil, route()).data === (teil as { data: unknown }).data && lage(teil, route()).gueltig === true)
  pruefe('ein offenes Panel: der Datensatz bleibt (das Panel wartet auf den vollen), die Kopfdatei reicht nicht', lage(teil, route({ title: 7 })).data !== undefined && lage(teil, route({ title: 7 })).gueltig === false)
  pruefe('Reiter „Zuletzt“ und „Ausblick“: der Datensatz bleibt (Ladeanzeige statt Gerüst), die Kopfdatei reicht nicht', lage(teil, route({ saison: 'zuletzt' })).data !== undefined && lage(teil, route({ saison: 'zuletzt' })).gueltig === false && lage(teil, route({ saison: 'ausblick' })).gueltig === false)
  pruefe('eine andere Ansicht: kein Datensatz (die Seite wartet auf die vollen Dateien), nichts gilt', lage(teil, route({ view: 'verpasst' })).data === undefined && lage(teil, route({ view: 'verpasst' })).gueltig === false)
  pruefe('eine abgelaufene Kopfdatei (drei Tage alt) liefert nichts', lage(teil, route(), '2026-12-22').data === undefined && lage(teil, route(), '2026-12-22').gueltig === false)
}

console.log('\nHolen: Kopfdatei mit Frist und Saison-Prüfung')
{
  const fenster = g.window as Record<string, unknown>
  const zeitgeber: { f: () => void; ms: number; weg: boolean }[] = []
  fenster.setTimeout = (f: () => void, ms: number) => zeitgeber.push({ f, ms, weg: false }) - 1
  fenster.clearTimeout = (id: number) => void (zeitgeber[id]!.weg = true)
  const warte = () => new Promise((fertig) => setTimeout(fertig, 5))
  const start = (stand: string, saison = { jahr: 2026, saison: 'FALL' }) => ({ data: {}, stand, saison }) as never
  const lauf = async (lade: () => Promise<never>) => {
    zeitgeber.length = 0
    const ereignis: string[] = []
    holeKopf(HEUTE, () => void ereignis.push('setze'), () => void ereignis.push('voll'), lade, saisonKopfGiltHeute)
    await warte()
    return ereignis
  }
  pruefe('eine heutige Kopfdatei der Saison wird gesetzt', (await lauf(async () => start(HEUTE))).join() === 'setze')
  pruefe('eine Kopfdatei vom Vortag gilt noch', (await lauf(async () => start('2026-12-18'))).join() === 'setze')
  pruefe('eine alte Kopfdatei wird nicht gesetzt, der volle Weg startet', (await lauf(async () => start('2026-12-10'))).join() === 'voll')
  pruefe('eine heutige Kopfdatei einer anderen Saison wird nicht gesetzt, der volle Weg startet', (await lauf(async () => start(HEUTE, { jahr: 2026, saison: 'SUMMER' }))).join() === 'voll')
  pruefe('ein Fehler startet den vollen Weg', (await lauf(async () => Promise.reject(new Error('404')))).join() === 'voll')
}

console.log('\nLaden: nur die Kopfdatei und meta.json')
{
  const dateien: Record<string, unknown> = { [`${SAISON_KOPF_DATEI}.json`]: kopf, 'meta.json': { genres: ['Action'], titleCount: 7 } }
  const gefragt: string[] = []
  g.fetch = async (url: string) => {
    const datei = String(url).split('?')[0]!.split('/').pop() ?? ''
    gefragt.push(datei)
    const inhalt = dateien[datei]
    return { ok: inhalt !== undefined, status: inhalt === undefined ? 404 : 200, json: async () => inhalt }
  }
  const s = await loadSaisonKopfStart()
  pruefe('gefragt werden nur die Kopfdatei und meta.json', [...gefragt].sort().join() === 'meta.json,saison-kopf.json', gefragt)
  pruefe('der Datensatz trägt die Serien in der Reihenfolge der Datei ohne den Ecchi-Titel (Ecchi ist aus), ihre Releases (ohne die mit Untertiteln allein) und keine Termine', ids(s.data.titles) === '1,2,3' && s.data.releases.length === 3 && s.data.events.length === 0, [ids(s.data.titles), s.data.releases.length])
  pruefe('der Ecchi-Titel steht trotzdem im Index (Nachschlagen kennt alle)', s.data.titleById.has(7))
  pruefe('der Datensatz ist als Ausschnitt markiert (`teil`): Reiter „Zuletzt“ und „Ausblick“ warten auf die vollen Dateien', s.data.teil === true)
  pruefe('Stand und Saison reisen mit', s.stand === HEUTE && s.saison.saison === 'FALL' && s.saison.jahr === 2026)
  gefragt.length = 0
  await loadSaisonKopfStart()
  pruefe('ein zweiter Aufruf fragt nicht noch einmal', gefragt.length === 0, gefragt)
}

console.log('\nVorladen: das Skript im Kopf der Seite')
{
  const KENNUNGEN = { 'meta.json': 'mmmmmmmm', 'titles-core.json': 'tttttttt', 'releases.json': 'rrrrrrrr', 'events.json': 'eeeeeeee', 'woche-start.json': 'kkkkkkkk', 'saison-kopf.json': 'ssssssss', 'saison.json': 'jjjjjjjj' }
  const FENSTER = { von: '2026-12-18', bis: '2026-12-19' }
  const VOLL = ['/data/meta.json?v=mmmmmmmm', '/data/titles-core.json?v=tttttttt', '/data/releases.json?v=rrrrrrrr', '/data/events.json?v=eeeeeeee']
  const SAISON = ['/data/meta.json?v=mmmmmmmm', '/data/saison-kopf.json?v=ssssssss', '/data/saison.json?v=jjjjjjjj']
  const lauf = (opt: object, hash: string, heute: string, pfad = '/', fenster: Record<string, unknown> = {}) => {
    const skript = vorladeSkript({ base: '/', kennungen: KENNUNGEN, ersatz: 'ersatz', ...opt }).replace(/^<script>/, '').replace(/<\/script>$/, '')
    const links: { href: string }[] = []
    vm.runInNewContext(skript, {
      location: { pathname: pfad, hash },
      document: { createElement: () => ({}), head: { appendChild: (l: { href: string }) => links.push(l) } },
      window: fenster,
      localStorage: { getItem: () => null },
      URLSearchParams,
      Date: class { toLocaleDateString() { return heute } },
    })
    return links.map((l) => l.href)
  }
  const mit = { saison: FENSTER }
  const w = (fenster: Record<string, unknown> = {}) => fenster
  const f1 = w()
  pruefe('#/saison am Tag des Baus: Kopfdatei, meta.json und saison.json', JSON.stringify(lauf(mit, '#/saison', '2026-12-18', '/', f1)) === JSON.stringify(SAISON) && f1.__akSaison === true, lauf(mit, '#/saison', '2026-12-18'))
  pruefe('… am Tag danach auch, am dritten Tag nicht mehr (volle Dateien)', JSON.stringify(lauf(mit, '#/saison', '2026-12-19')) === JSON.stringify(SAISON) && JSON.stringify(lauf(mit, '#/saison', '2026-12-20')) === JSON.stringify(VOLL))
  const f2 = w()
  pruefe('… und die App erfährt es: __akSaison ist false, wenn die vollen Dateien geholt werden', (lauf(mit, '#/saison', '2026-12-20', '/', f2), f2.__akSaison === false))
  pruefe('#/saison?s=jetzt ist der Reiter „Jetzt“', JSON.stringify(lauf(mit, '#/saison?s=jetzt', '2026-12-18')) === JSON.stringify(SAISON))
  pruefe('#/saison?s=zuletzt und ?s=ausblick laden die vollen Dateien', JSON.stringify(lauf(mit, '#/saison?s=zuletzt', '2026-12-18')) === JSON.stringify(VOLL) && JSON.stringify(lauf(mit, '#/saison?s=ausblick', '2026-12-18')) === JSON.stringify(VOLL))
  pruefe('ein Titel im Link (Hash oder Pfad) lädt die vollen Dateien', JSON.stringify(lauf(mit, '#/saison?t=21', '2026-12-18')).includes('titles-core') && JSON.stringify(lauf(mit, '#/saison', '2026-12-18', '/t/21/')).includes('titles-core'))
  pruefe('andere Adressen laden die vollen Dateien (Monat, Newsletter; ohne ihre Kopfdatei auch Entdecken und News)', ['#/monat', '#/newsletter', '#/entdecken', '#/news'].every((h) => JSON.stringify(lauf(mit, h, '2026-12-18')) === JSON.stringify(VOLL)))
  pruefe('ohne Kopfdatei im Bau (kein Fenster) bleibt es bei den vollen Dateien', JSON.stringify(lauf({}, '#/saison', '2026-12-18')) === JSON.stringify(VOLL))
  pruefe('am Tag vor dem Fenster ebenso', JSON.stringify(lauf(mit, '#/saison', '2026-12-17')) === JSON.stringify(VOLL))
  /* PR 7442: Die Kopfdatei ist nicht eingecheckt; ohne sie im Bau darf kein Link mit Ersatz-Kennung im HTML stehen (daten-adressen-pruefen meldet ihn). */
  const ohne = vorladeSkript({ base: '/', kennungen: { ...KENNUNGEN, 'saison-kopf.json': undefined as unknown as string }, ersatz: 'ersatz' })
  pruefe('ohne Kopfdatei im Bau steht kein Link auf sie im HTML (kein Ersatz-Stempel)', !ohne.includes('"saison-kopf":') && !ohne.includes('saison-kopf.json'), ohne.match(/[^"]*saison-kopf[^"]*/)?.[0])
  const mitK = vorladeSkript({ base: '/', kennungen: KENNUNGEN, ersatz: 'ersatz', saison: FENSTER })
  pruefe('mit Kopfdatei trägt der Link ihre Kennung, nicht den Ersatz', mitK.includes('/data/saison-kopf.json?v=ssssssss') && !mitK.includes('saison-kopf.json?v=ersatz'))
  pruefe('`var S = {…};` steht als eigene Anweisung neben W und K', /var S = \{[^}]*\};/.test(vorladeSkript({ base: '/', kennungen: KENNUNGEN, ersatz: 'ersatz', saison: FENSTER })))
}

console.log('\nVerdrahtung')
{
  const quelltext = readFileSync(new URL('./build.ts', import.meta.url), 'utf8')
  const aufrufe = unbedingteAufrufe(quelltext, 'liefereAus').map((a) => a.name)
  pruefe('liefereAus() ruft schreibeSaisonKopf unbedingt auf, nach den Kern-Dateien (Datenbank-Kopf)', aufrufe.indexOf('schreibeSaisonKopf') > aufrufe.indexOf('schreibeDatenbankKopf') && aufrufe.indexOf('schreibeDatenbankKopf') >= 0, aufrufe)
  const schritt = readFileSync(new URL('./bau/13-14-2-saison-kopf.ts', import.meta.url), 'utf8')
  const inner = unbedingteAufrufe(schritt, 'schreibeSaisonKopf')
  const namen = inner.map((a) => a.name)
  pruefe('der Schritt prüft vor dem Schreiben und bricht bei Widerspruch ab', namen.indexOf('brichAbBeiWiderspruch') >= 0 && namen.indexOf('brichAbBeiWiderspruch') < namen.indexOf('writeJson'), namen)
  pruefe('der Abbruch hängt an der Prüfung der Kopfdatei gegen den Kern', inner.find((a) => a.name === 'brichAbBeiWiderspruch')?.args[0] === 'pruefeSaisonKopf(kopf, kern, releases, heute, jp)')
  pruefe('geschrieben wird die Kopfdatei', inner.find((a) => a.name === 'writeJson')?.args[1] === 'kopf')
  pruefe('der Schritt liest Kern und Releases und schreibt die Kopfdatei', ['${OUT}/titles-core.json', '${OUT}/releases.json', '${OUT}/${SAISON_KOPF_DATEI}.json'].every((p) => schritt.includes(p)))
  pruefe('der Bau rechnet mit dem Tag aus shared/time.ts (Berliner Tag)', schritt.includes('const heute = todayIso()'))
  const ak = (n: number) => n + 1000
  const aus = uebersetzeDatei(`${SAISON_KOPF_DATEI}.json`, kopf, ak) as typeof kopf
  pruefe('Kennungen: Titel und Releases laufen auf ak, Stand und Saison bleiben', aus.titles[0]!.id === 1001 && aus.titles[0]!.slug === '1001' && aus.releases[0]!.titleId === 1001 && aus.stand === HEUTE && aus.saison.saison === 'FALL', [aus.titles[0]?.id, aus.releases[0]?.titleId])

  const { interneAngaben } = await import('./lib/interne-angaben.ts')
  const datei = `${SAISON_KOPF_DATEI}.json`
  pruefe('interne Angaben: ein Notizfeld im Release der Kopfdatei wird gemeldet (wie in releases.json)', interneAngaben(datei, { releases: [{ note: 'x' }] }).length === 1)
  pruefe('interne Angaben: ein Titelname mit „Daniel“ in den Namensfeldern der Kopfdatei nicht (wie im Kern), in einem anderen Feld schon', interneAngaben(datei, { titles: [{ titleEn: 'Daniel X' }] }).length === 0 && interneAngaben(datei, { titles: [{ synopsis: 'Daniel' }] }).length === 1)

  const start = readFileSync(new URL('../web/src/lib/start-daten.ts', import.meta.url), 'utf8')
  pruefe('start-daten: der Reiter „Jetzt“ startet über holeKopf mit der Saison-Prüfung (Kopfdatei mit Frist)', start.includes("return holeKopf(heute, setSaisonTeil, starteVoll, mitPaket<SaisonStart>(loadSaisonKopfStart, 'saison'), saisonKopfGiltHeute)"))
  pruefe('start-daten: die Lage der Saison kommt aus saisonLage, ein Panel, ein anderer Reiter oder eine andere Ansicht verlangen sofort die vollen Dateien', start.includes('const saison = saisonLage(saisonTeil, route, heute)') && start.includes('(saisonTeil !== undefined && !saison.gueltig)'))
  pruefe('start-daten: bis der volle Datensatz da ist, ist die Kopfdatei der Datensatz der Ansicht', start.includes('?? saison.data'))
  pruefe('start-daten: das Nachladen der vollen Dateien wartet auf die Bilder der Karten', start.includes("saisonTeil && !voll ? planeNachladen(starteVoll, 'main img') : undefined"))
  const ansicht = readFileSync(new URL('../web/src/components/SaisonView.tsx', import.meta.url), 'utf8')
  pruefe('Ansicht: „Zuletzt“ und „Ausblick“ zeigen mit dem Ausschnitt die Ladeanzeige, nie Karten aus unvollständigen Daten', ansicht.includes("const wartetAufVoll = data.teil === true && reiter !== 'jetzt'") && ansicht.includes('geladen === undefined || wartetAufVoll ? (') && ansicht.includes("reiter === 'ausblick' || wartetAufVoll ? []"))
  const daten = readFileSync(new URL('../web/src/lib/data.ts', import.meta.url), 'utf8')
  pruefe('data: nur der Datensatz der Saison-Kopfdatei trägt `teil`', daten.includes('teil: true as const') && (daten.match(/teil: true/g) ?? []).length === 1)
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-saison-kopf: ok (Schnitt, gleiche Zeilen, Prüfung, Gültigkeit, Start, Laden, Vorladen, Verdrahtung)')
