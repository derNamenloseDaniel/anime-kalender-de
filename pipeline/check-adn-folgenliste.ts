/**
 * Zusicherungen zu den ADN-Folgentiteln als letztem Rückfall für die Nummer einer TV-Sendung (`lib/adn-folgen-liste.ts`, Verdrahtung in
 * `folgenListen`, `bau/08-news-tv.ts`; Mängelart `tv-sichtung-ohne-folge`, Eyeshield 21: „Der Götterbote“ steht nur im ADN-Katalog, Folge 85).
 * Erfundene Titel ab 900000, keine echten Dateien; das Soll ist von Hand gerechnet.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-adn-folgenliste.ts`
 */
import type { Release, Title } from '../shared/types.ts'
import { folgenListen } from './bau/08-news-tv.ts'
import { loeseAdnTitelIds } from './bau/adn-show-titel.ts'
import { ANISEARCH_ID_BASIS } from './bau/anisearch-titel.ts'
import type { AdnShow } from './lib/adn.ts'
import { adnFolgenListe, mitAdnFolgen, zaehlBeleg } from './lib/adn-folgen-liste.ts'
import { einzelsendungenBeiSerien, releasesAusTvProgramm, sendungenAnhaengen, type WikiListen } from './lib/tv-termine.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const [A, B, C, D, E, F, F2, G, H, H2, I, J, K, F3, H3] = [900101, 900102, 900103, 900104, 900105, 900106, 900116, 900107, 900108, 900118, 900109, 900110, 900111, 900112, 900113]
const folge = (nr: number, dt: string) => ({ nr, dt })
const eps = (titel: string[], nummern = titel.map((_, i) => i + 1)) => titel.map((t, i) => ({ type: 'EPS', episode: nummern[i], title: t, date: '2026-01-01', time: '09:00', url: `https://adn.example/${i}` }))
const show = (showId: number, titleId: number | undefined, titel: string[], nummern?: number[]): AdnShow => ({ showId, title: `Show ${showId}`, titleId, url: `https://adn.example/${showId}`, episodes: eps(titel, nummern) }) as unknown as AdnShow

const titles = new Map(
  [[A, 6], [B, 4], [C, 3], [D, 3], [E, 3], [F, 3], [F2, 4], [G, 4], [H, 3], [H2, 3], [I, 2], [J, 3], [K, 3], [F3, 4], [H3, 4]].map(([id, n]) => [id!, { id: id!, franchiseId: id!, format: 'TV', episodes: n!, titleDe: `Reihe ${id}` }]),
) as unknown as Map<number, Title>

// Die führende Liste (TMDB) und der aniSearch-Ersatz je Titel; Glieder, die ADN auch führt, belegen die Zählweise.
const liste: WikiListen = {
  [A]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Die Ankunft in Deimon'), folge(2, 'Der von Gott geliebte Mann'), folge(3, 'Halbzeit für die Bats')], ersatz: [folge(5, 'Die fehlende Flamme')] },
  [B]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Die Brücke am Fluss'), folge(3, 'Nächtliche Besucher')] },
  [C]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Alpha der Erste'), folge(2, 'Beta der Zweite')] },
  [D]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Gamma der Erste'), folge(2, 'Delta der Zweite')] },
  [E]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Epsilon der Erste'), folge(2, 'Zeta der Zweite')] },
  [F]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Eta der Erste'), folge(2, 'Theta der Zweite')] },
  [F2]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Iota der Erste'), folge(2, 'Kappa der Zweite')] },
  [G]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Lambda der Erste'), folge(2, 'My der Zweite')] },
  [H]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Ny der Erste'), folge(2, 'Xi der Zweite')] },
  [H2]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Omikron der Erste'), folge(2, 'Pi der Zweite')] },
  [I]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Rho der Erste'), folge(2, 'Sigma der Zweite')] },
  [K]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Chi der Erste'), folge(3, 'Psi der Zweite')] },
  [F3]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Omega der Erste'), folge(2, 'Alef der Zweite')] },
  [H3]: { seite: 'TMDB', url: 'u', folgen: [folge(1, 'Bet der Erste'), folge(2, 'Gimel der Zweite'), folge(3, 'Dalet der Dritte')] },
}
const shows: AdnShow[] = [
  show(1, A, ['Die Ankunft in Deimon', 'Der Götterbote', 'Halbzeit für die Bats', 'Willkommen zum Windbeutel-Cup', 'Die fehlende Flamme', 'Folge 6']),
  show(2, B, ['Die Brücke am Fluss', 'Der letzte Zug nach Norden', 'Nächtliche Besucher', 'Das große Finale']),
  show(3, undefined, ['Alpha der Erste', 'Beta der Zweite', 'Ein Titel nur bei ADN']), // C: keine Zuordnung
  show(4, undefined, ['Gamma der Erste', 'Delta der Zweite', 'Noch ein Titel nur bei ADN']), // D: keine Zuordnung
  show(5, E, ['Epsilon der Erste', 'Zeta der Zweite', 'Der dritte Titel von Epsilon']),
  show(6, E, ['Epsilon der Erste', 'Zeta der Zweite', 'Der dritte Titel von Epsilon']), // E: zwei Shows, ein Titel
  show(7, F, ['Eta der Erste', 'Theta der Zweite', 'Ein Titel von Eta'].concat(['Eta Staffel zwei eins']), [1, 2, 3, 1]), // F: Nummern je Staffel neu
  show(8, F2, ['Iota der Erste', 'Kappa der Zweite', 'Ein Titel von Iota', 'Noch ein Titel von Iota'], [1, 2, 4, 5]), // F2: Lücke
  show(9, G, ['Lambda der Erste', 'My der Zweite', 'Ein Titel von Lambda', 'Noch ein Titel von Lambda', 'Der Titel nach der Staffel']), // G: 5 > 4 Folgen
  show(10, H, ['Xi der Zweite', 'Ny der Erste', 'Ein Titel von Ny']), // H: gleiche Titel, andere Nummern
  show(11, H2, ['Omikron der Erste', 'Ein Titel von Omikron', 'Noch ein Titel von Omikron']), // H2: nur ein Beleg
  show(12, I, ['Rho der Erste', 'Sigma der Zweite']), // I: alles schon in der Liste
  show(14, K, ['Chi der Erste', 'Ein Titel von Chi', 'Psi der Zweite'], [1, 1.5, 3]), // K: Nummer keine ganze Zahl, sonst lückenlos 1…3
  show(15, F3, ['Omega der Erste', 'Alef der Zweite', 'Ein Titel von Omega', 'Noch ein Titel von Omega'], [1, 2, 4, 4]), // F3: doppelte Nummer, Höchstnummer = Anzahl
  show(16, H3, ['Bet der Erste', 'Gimel der Zweite', 'Ein Titel von Bet', 'Dalet der Dritte'], [1, 2, 3, 4]), // H3: zwei Belege gleich, einer abweichend (3 gegen 4)
  show(13, J, ['Tau der Erste', 'Ypsilon der Zweite', 'Phi der Dritte']), // J: Titel ohne Liste
]

console.log('\nadnFolgenListe: Zählweise belegt, sonst nichts')
const adn = adnFolgenListe(shows, titles, liste)
pruefe('A (Eyeshield-artig): nur die ADN-Titel, die keine Liste führt, mit ADN-Nummer', JSON.stringify(adn[String(A)]) === JSON.stringify([folge(2, 'Der Götterbote'), folge(4, 'Willkommen zum Windbeutel-Cup')]), adn[String(A)])
pruefe('B (zweiter Titel): die beiden neuen ADN-Titel', JSON.stringify(adn[String(B)]) === JSON.stringify([folge(2, 'Der letzte Zug nach Norden'), folge(4, 'Das große Finale')]), adn[String(B)])
pruefe('nur A und B bekommen ADN-Folgen (zwei von zwölf)', Object.keys(adn).sort().join() === [A, B].join(), Object.keys(adn))
pruefe('C und D: Show ohne Zuordnung zu einem Titel (zwei Fälle): nichts', adn[String(C)] === undefined && adn[String(D)] === undefined)
pruefe('E: zwei Shows tragen denselben Titel: nichts', adn[String(E)] === undefined)
pruefe('F: Nummern je Staffel neu (1,2,3,1): nichts', adn[String(F)] === undefined)
pruefe('F2: Lücke in den Nummern (1,2,4,5): nichts', adn[String(F2)] === undefined)
pruefe('G: mehr ADN-Folgen (5) als der Titel hat (4): andere Zählung, nichts', adn[String(G)] === undefined)
pruefe('H: wörtlich gleiche Titel mit anderen Nummern (Zählweise widerlegt): nichts', adn[String(H)] === undefined)
pruefe('H2: nur ein Titel belegt die Zählweise (zwei verlangt): nichts', adn[String(H2)] === undefined)
pruefe('I: jeder ADN-Titel steht schon in der Liste: nichts doppelt', adn[String(I)] === undefined)
pruefe('J: Titel ohne bestehende Liste: nichts', adn[String(J)] === undefined)
pruefe('K: Nummer 1,5 statt ganzer Zahl (1; 1,5; 3): nichts', adn[String(K)] === undefined)
pruefe('F3: doppelte Nummer bei Höchstnummer = Anzahl (1,2,4,4): nichts', adn[String(F3)] === undefined)
pruefe('H3: zwei Belege gleich, einer abweichend: nichts (ein Widerspruch genügt)', adn[String(H3)] === undefined)
pruefe('Platzhalter „Folge 6“ wird nicht geführt', !(adn[String(A)] ?? []).some((f) => f.nr === 6))

console.log('\nzaehlBeleg')
const beleg = zaehlBeleg([folge(1, 'Alter Titel eins'), folge(2, 'Alter Titel zwei'), folge(3, 'Alter Titel drei'), folge(4, 'Alter Titel drei')], [folge(1, 'Alter Titel eins'), folge(5, 'Alter Titel zwei'), folge(3, 'Alter Titel drei')])
pruefe('gleich: Titel eins; anders: Titel zwei; „drei“ ist bei ADN doppelt und zählt nicht', beleg.gleich === 1 && beleg.anders === 1, beleg)
const doppelt = zaehlBeleg([folge(4, 'Alter Titel vier'), folge(6, 'Alter Titel sechs')], [folge(4, 'Alter Titel vier'), folge(9, 'Alter Titel vier'), folge(6, 'Alter Titel sechs')])
pruefe('„vier“ steht in der bestehenden Liste doppelt: zählt weder als gleich noch als anders, „sechs“ gleich', doppelt.gleich === 1 && doppelt.anders === 0, doppelt)

console.log('\nmitAdnFolgen')
const verbunden = mitAdnFolgen(liste, adn)
pruefe('A und B tragen `adn`, C nicht; die übrigen Felder von A bleiben', verbunden[String(A)]?.adn?.length === 2 && verbunden[String(B)]?.adn?.length === 2 && verbunden[String(C)]?.adn === undefined && verbunden[String(A)]?.folgen === liste[String(A)]?.folgen)

console.log('\nsendungenAnhaengen: ADN ist der letzte Rückfall')
const sendung = (titleId: number, folge: string) => ({ titleId, titel: `Reihe ${titleId}`, folge, sender: 'ProSieben MAXX', start: '2026-09-20T00:10:00+02:00', ende: '2026-09-20T00:30:00+02:00', gesehenAm: '2026-09-19' })
const termin = (titleId: number) => ({ titleId, platform: 'tv', sender: 'ProSieben MAXX', slug: `t-${titleId}`, schedule: { firstEpisodeDate: '2026-09-01' } }) as unknown as Release
function nummernVon(titleId: number, folgen: string[], wiki: WikiListen): (number | undefined)[] {
  const r = termin(titleId)
  sendungenAnhaengen([r], folgen.map((f) => sendung(titleId, f)), '2026-01-01', wiki)
  return folgen.map((f) => r.sendungen?.find((s) => s.folge === f)?.nr)
}
pruefe('A: „Der Götterbote“ nur bei ADN → Folge 2; „Willkommen zum Windbeutel-Cup“ → 4', nummernVon(A, ['Der Götterbote', 'Willkommen zum Windbeutel-Cup'], verbunden).join() === '2,4')
pruefe('B: „Das große Finale“ → 4, „Der letzte Zug nach Norden“ → 2', nummernVon(B, ['Das große Finale', 'Der letzte Zug nach Norden'], verbunden).join() === '4,2')
pruefe('A: die führende Liste gewinnt („Halbzeit für die Bats“ steht dort mit 3)', nummernVon(A, ['Halbzeit für die Bats'], verbunden)[0] === 3)
const streit: WikiListen = { 1: { seite: 'T', url: 'u', folgen: [folge(7, 'Gleicher Titel')], ersatz: [folge(8, 'Gleicher Titel')], adn: [folge(9, 'Gleicher Titel')] } }
pruefe('Rangfolge: führende Liste (7) vor Ersatz (8) vor ADN (9)', nummernVon(1, ['Gleicher Titel'], streit)[0] === 7)
pruefe('Rangfolge: ohne führenden Treffer der Ersatz (8)', nummernVon(1, ['Gleicher Titel'], { 1: { ...streit[1]!, folgen: [folge(1, 'Anderer Titel')] } })[0] === 8)
pruefe('Rangfolge: ohne die beiden ADN (9)', nummernVon(1, ['Gleicher Titel'], { 1: { ...streit[1]!, folgen: [folge(1, 'Anderer Titel')], ersatz: [folge(2, 'Noch ein Titel')] } })[0] === 9)
pruefe('C: Titel ohne ADN-Zuordnung: „Ein Titel nur bei ADN“ bleibt ohne Nummer', nummernVon(C, ['Ein Titel nur bei ADN'], verbunden)[0] === undefined)
pruefe('D: ebenso', nummernVon(D, ['Noch ein Titel nur bei ADN'], verbunden)[0] === undefined)
pruefe('Schreibvariante mit anderem Zählwort („Der Götterbote Teil 2“) bekommt keine ADN-Nummer', nummernVon(A, ['Der Götterbote Teil 2'], verbunden)[0] === undefined)

console.log('\nreleasesAusTvProgramm: ADN-Nummern, wenn die führende Liste die Sichtungen nicht trifft (Eyeshield 21, #6989)')
const tag = (n: number, folge: string) => ({ ...sendung(A, folge), start: `2026-09-${n}T00:10:00+02:00`, ende: `2026-09-${n}T00:30:00+02:00` })
const ausAdn = releasesAusTvProgramm([tag(20, 'Der Götterbote'), tag(27, 'Willkommen zum Windbeutel-Cup')], titles, [], verbunden)
pruefe('A: beide Sichtungen nur bei ADN → beobachtet unter 2 und 4, nicht unter 1 und 2', JSON.stringify(ausAdn[0]?.schedule.observed) === JSON.stringify({ 2: '2026-09-20', 4: '2026-09-27' }), ausAdn[0]?.schedule)
pruefe('A: Herkunft nennt ADN, Quelle ist ADN statt der führenden Liste', /Folgennummern aus den Folgentiteln von ADN/.test(ausAdn[0]?.herkunft ?? '') && ausAdn[0]?.sources.includes('https://animationdigitalnetwork.com/de') === true && !ausAdn[0]?.sources.includes('u'), ausAdn[0] && { herkunft: ausAdn[0].herkunft, sources: ausAdn[0].sources })
const beob = (r: Release[]): string => JSON.stringify(r[0]?.schedule.observed)
const lauf = (folgen: string[], nurVoll = false, wiki: WikiListen = verbunden): Release[] => releasesAusTvProgramm(folgen.map((f, i) => tag(10 + i, f)), titles, [], wiki, nurVoll)
const GOETT = 'Der Götterbote'
const WIND = 'Willkommen zum Windbeutel-Cup'
const adnHerkunft = (r: Release[]): boolean => /Folgentiteln von ADN/.test(r[0]?.herkunft ?? '')
const unter = lauf([GOETT, 'Unbekannter Titel X', 'Unbekannter Titel Y'])
pruefe('ADN trifft nur 1 von 3 (unter der Hälfte): Rückfall auf Positionen 1–3, Herkunft ohne ADN', beob(unter) === JSON.stringify({ 1: '2026-09-10', 2: '2026-09-11', 3: '2026-09-12' }) && !adnHerkunft(unter), unter[0]?.schedule)
const hälfte = lauf([GOETT, WIND, 'Unbekannter Titel X', 'Unbekannter Titel Y'])
pruefe('ADN trifft genau die Hälfte (2 von 4): zählt, Herkunft nennt ADN und die 2 ohne Nummer', beob(hälfte) === JSON.stringify({ 2: '2026-09-10', 4: '2026-09-11' }) && adnHerkunft(hälfte) && /2 davon ohne Treffer/.test(hälfte[0]?.herkunft ?? ''), hälfte[0] && { o: hälfte[0].schedule.observed, h: hälfte[0].herkunft })
const voll = lauf([GOETT, WIND, 'Unbekannter Titel X', 'Unbekannter Titel Y'], true)
pruefe('nurVollstaendig: 2 von 4 ADN-Treffern genügen nicht, Positionen 1–4', beob(voll) === JSON.stringify({ 1: '2026-09-10', 2: '2026-09-11', 3: '2026-09-12', 4: '2026-09-13' }) && !adnHerkunft(voll), voll[0]?.schedule)
const vollAlle = lauf([GOETT, WIND], true)
pruefe('nurVollstaendig: 2 von 2 ADN-Treffern genügen, Nummern 2 und 4', beob(vollAlle) === JSON.stringify({ 2: '2026-09-10', 4: '2026-09-11' }) && adnHerkunft(vollAlle), vollAlle[0]?.schedule)
const fuehrend = lauf(['Die Ankunft in Deimon', 'Der von Gott geliebte Mann'])
pruefe('Führende Liste genügt: ihre Nummern 1 und 2, ADN bleibt ungenutzt (Herkunft und Quelle ohne ADN)', beob(fuehrend) === JSON.stringify({ 1: '2026-09-10', 2: '2026-09-11' }) && !adnHerkunft(fuehrend) && !fuehrend[0]?.sources.includes('https://animationdigitalnetwork.com/de'), fuehrend[0] && { o: fuehrend[0].schedule.observed, s: fuehrend[0].sources })
const ohneAdn = releasesAusTvProgramm([tag(20, 'Der Götterbote'), tag(27, 'Willkommen zum Windbeutel-Cup')], titles, [], { [A]: { ...verbunden[A]!, adn: undefined } })
pruefe('Gegenprobe ohne ADN-Liste: Plätze 1 und 2 wie bisher', JSON.stringify(ohneAdn[0]?.schedule.observed) === JSON.stringify({ 1: '2026-09-20', 2: '2026-09-27' }), ohneAdn[0]?.schedule)

console.log('\nEinzelsendung: ADN-Titel gilt als Folge')
const einzel = (titleId: number, name: string) => ({ ...sendung(titleId, name), titel: name })
const g1 = einzelsendungenBeiSerien([einzel(A, 'Der Götterbote'), einzel(B, 'Das große Finale')], titles, verbunden)
pruefe('Sendungstitel = Folgentitel nur bei ADN (A, B): bleibt bei der Serie, wird nicht verschoben', g1.behalten.length === 2 && g1.verschoben.length === 0, g1)
const g2 = einzelsendungenBeiSerien([einzel(C, 'Ein Titel nur bei ADN'), einzel(D, 'Noch ein Titel nur bei ADN')], titles, verbunden)
pruefe('Gegenprobe: ohne ADN-Zuordnung (C, D) wird sie verschoben', g2.verschoben.length === 2 && g2.behalten.length === 0, g2)

console.log('\nfolgenListen: Verdrahtung im Bau (Dateien als Kulisse)')
// TMDB zählt die Folgen je Staffel durch (Nummer = Platz in der Liste): B bekommt für Folge 2 einen eigenen Titel, damit „Nächtliche Besucher“ an Platz 3 bleibt.
const tmdb = (id: number, folgen: { e: number; titel: string }[]) => ({ tmdbId: id, folgen: folgen.map((f) => ({ s: 1, ...f })) })
const dateien: Record<string, unknown> = {
  'data/tmdb-folgen.json': {
    [A]: tmdb(A, liste[String(A)]!.folgen.map((f) => ({ e: f.nr, titel: f.dt }))),
    [B]: tmdb(B, [{ e: 1, titel: 'Die Brücke am Fluss' }, { e: 2, titel: 'Ein ganz anderer Titel' }, { e: 3, titel: 'Nächtliche Besucher' }]),
    [C]: tmdb(C, liste[String(C)]!.folgen.map((f) => ({ e: f.nr, titel: f.dt }))),
  },
  'data/adn-catalog.json': { scrapedAt: '', window: { from: '', to: '' }, shows: JSON.parse(JSON.stringify(shows.filter((s) => [A, B, C].includes(s.titleId ?? 0) || s.showId === 3))) },
}
const lies = ((pfad: string, rueck: unknown) => (pfad in dateien ? JSON.parse(JSON.stringify(dateien[pfad])) : rueck)) as never
// Die Zuordnung der Kulisse setzt `titleId` aus der Show-Nummer (die echte liest die Kennungstabellen, `loeseAdnTitelIds`).
let zuordnungen = 0
const ZIEL: Record<number, number> = { 1: A, 2: B }
// Die Kulisse prüft die Übergabe: Shows als Liste, Titel als Map, Meldeweg als Funktion (nicht die Vorgabe `log`: das Log bliebe sonst doppelt gefüllt).
let uebergabe = ''
const adnZuordnung = ((s: AdnShow[], t: Map<number, Title>, melde: unknown) => {
  zuordnungen++
  uebergabe = `${Array.isArray(s)}|${t === titles}|${typeof melde}`
  for (const x of s) x.titleId = ZIEL[x.showId]
}) as never
const bau = folgenListen(titles, { lies, kennungen: () => new Map(), adnZuordnung })
pruefe('Bau: die Zuordnung bekommt Shows (Liste), die Titel des Baus und einen Meldeweg', uebergabe === 'true|true|function', uebergabe)
pruefe('Bau: A trägt ADN-Folgen (Götterbote 2, Windbeutel-Cup 4, Flamme 5: ohne aniSearch-Ersatz neu)', bau[String(A)]?.adn?.map((f) => f.nr).join() === '2,4,5', bau[String(A)]?.adn)
pruefe('Bau: B trägt ADN-Folgen (2, 4)', bau[String(B)]?.adn?.map((f) => f.nr).join() === '2,4', bau[String(B)]?.adn)
pruefe('Bau: C (Show ohne Zuordnung) bleibt ohne ADN-Folgen', bau[String(C)]?.adn === undefined)
pruefe('Bau: die führenden Listen bleiben, wie sie sind (TMDB A: 3 Folgen)', bau[String(A)]?.folgen.length === 3 && bau[String(A)]?.seite === 'TMDB')
pruefe('Bau: die Zuordnung läuft genau einmal', zuordnungen === 1, zuordnungen)
pruefe('Bau mit der Nummerierung: „Der Götterbote“ wird Folge 2', nummernVon(A, ['Der Götterbote'], bau)[0] === 2)

const ohneKatalog = folgenListen(titles, { lies: ((pfad: string, rueck: unknown) => (pfad === 'data/adn-catalog.json' ? rueck : dateien[pfad] ?? rueck)) as never, kennungen: () => new Map(), adnZuordnung })
pruefe('Bau ohne ADN-Katalog (Datei fehlt): keine ADN-Folgen, kein Absturz', Object.values(ohneKatalog).every((l) => l.adn === undefined))

console.log('\nloeseAdnTitelIds: Meldeweg (reiner aniSearch-Titel trägt die Kennung im Titel, ohne Dateien)')
const ASID = 4242
const asTitel = (name: string) => new Map([[ANISEARCH_ID_BASIS + ASID, { id: ANISEARCH_ID_BASIS + ASID, titleRomaji: name, titleEn: name }]]) as unknown as Map<number, Title>
const asShow = (name: string) => ({ showId: 77, title: name, anisearchId: ASID, episodes: [] }) as unknown as AdnShow
const gemeldet: string[] = []
const passend = [asShow('Sailor Zwerg')]
loeseAdnTitelIds(passend, asTitel('Sailor Zwerg'), (z) => gemeldet.push(z))
pruefe('Name passt: Titel zugeordnet, nichts gemeldet', passend[0]!.titleId === ANISEARCH_ID_BASIS + ASID && gemeldet.length === 0, [passend[0]!.titleId, gemeldet])
const fremd = [asShow('Ganz Anderer Name')]
loeseAdnTitelIds(fremd, asTitel('Sailor Zwerg'), (z) => gemeldet.push(z))
pruefe('Name passt nicht: Zuordnung verworfen und genau eine Meldung mit Show und Titel', fremd[0]!.titleId === undefined && gemeldet.length === 1 && gemeldet[0]!.includes('77') && gemeldet[0]!.includes(String(ANISEARCH_ID_BASIS + ASID)), gemeldet)
const stumm = [asShow('Ganz Anderer Name')]
const logAlt = console.log
const logZeilen: unknown[][] = []
console.log = (...a: unknown[]) => void logZeilen.push(a)
loeseAdnTitelIds(stumm, asTitel('Sailor Zwerg'))
console.log = logAlt
pruefe('Ohne Meldeweg meldet die Vorgabe (log) und stürzt nicht ab', stumm[0]!.titleId === undefined && logZeilen.length === 1, logZeilen)

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nalle Zusicherungen erfüllt')
