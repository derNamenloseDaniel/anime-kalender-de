/**
 * Test der Mängelart `tv-sichtung-ohne-folge` an der Sichtung vom 13.11.2026 (Pokémon Horizonte, „Ein Lied im Nebel“).
 * Die Folgenliste ist der eingefrorene Auszug der echten (`pipeline/fixtures/horizonte-wikipedia-folgen.json`, Stand von `data/wikipedia-folgen.json`);
 * die Nummer wird aus ihr gelesen, nicht gesetzt. Der Auszug schützt vor dem Sammlerlauf: fehlt die Kennung später im Bestand, bleibt der Wächter grün.
 */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { titelMitSichtungOhneFolge, tvSichtungOhneFolge } from './lib/maengel-tv-folge.ts'
import { REGELN, zaehleMaengel, type Kontext } from './lib/maengel-regeln.ts'
import { belegeHandTermine } from './lib/tv-hand-belege.ts'
import { einzelsendungenBeiSerien, einzelsendungenMelden, einzelsendungenMeldung, istEinzelwerk, releasesAusTvProgramm, sendungenAnhaengen, sendungNeuZuordnen, type WikiListen } from './lib/tv-termine.ts'
import { ersatzNummerGilt, mitAnisearchErsatz, zaehlVersatz } from './lib/tv-folgen-ersatz.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}`)
}

const ID = 158871
const UNBEKANNT = 'Ein Lied im Sturm'
const titelMap = new Map([[ID, { id: ID, franchiseId: ID }]]) as unknown as Map<number, Title>
const wiki: WikiListen = { [ID]: JSON.parse(readFileSync(new URL('./fixtures/horizonte-wikipedia-folgen.json', import.meta.url), 'utf8')).titel[ID] }
const zeile = wiki[ID].folgen.find((f) => f.dt === 'Lied im Nebel')
pruefe('echte Liste führt „Lied im Nebel“ mit Nummer', zeile?.nr !== undefined)

const sendung = (folge: string, nr?: number) => ({ start: '2026-11-13T17:15', ende: '2026-11-13T17:45', folge, ...(nr ? { nr } : {}) })
const termin = (sendungen: Release['sendungen']): Release => ({ platform: 'tv', sendungen }) as unknown as Release
const tvTermin = (sender: string): Release => ({ titleId: ID, platform: 'tv', sender, schedule: { firstEpisodeDate: '2026-09-01' } }) as unknown as Release
const programm = (folge: string, sender = 'Super RTL') => ({ titleId: ID, titel: 'Pokémon Horizonte: Die Serie', folge, sender, start: '2026-11-13T17:15:00+01:00', ende: '2026-11-13T17:45:00+01:00', gesehenAm: '2026-11-13' })
const messe = (releases: Release[], ...folgen: [string, string?][]) => titelMitSichtungOhneFolge(releases, folgen.map(([f, s]) => programm(f, s)), wiki, titelMap)

pruefe('Fixture „Ein Lied im Sturm“ (nicht in der Liste) ohne Nummer: Mangel', messe([tvTermin('Super RTL')], [UNBEKANNT]).has(ID))
pruefe('Wikipedia-Schreibweise „Lied im Nebel“: Nummer gefunden, kein Mangel', !messe([tvTermin('Super RTL')], ['Lied im Nebel']).has(ID))
pruefe('Sender-Schreibweise „Ein Lied im Nebel“ (Wikipedia: ohne Artikel): Nummer über den Artikel-Rückfall, kein Mangel', !messe([tvTermin('Super RTL')], ['Ein Lied im Nebel']).has(ID))
pruefe('Vorspann „Pokémon Horizonte: Ein Lied im Nebel“ wird nicht gestrichen (falsche Folge wäre möglich): Mangel bleibt', messe([tvTermin('Super RTL')], ['Pokémon Horizonte: Ein Lied im Nebel']).has(ID))
pruefe('Schreibvariante „Lied im Nebl“ (ein Zeichen daneben): Nummer über aehnlicherKern, kein Mangel', !messe([tvTermin('Super RTL')], ['Lied im Nebl']).has(ID))
pruefe('Sendung vom 13.11. zählt, auch außerhalb des Bau-Fensters ab gestern', messe([tvTermin('Super RTL')], [UNBEKANNT]).size === 1)
pruefe('Sendung ohne Folgentitel: kein Mangel', !messe([tvTermin('Super RTL')], ['']).has(ID))
pruefe('Termin eines anderen Senders: Sendung gehört nicht dazu', !messe([tvTermin('TOGGO plus')], [UNBEKANNT]).has(ID))
pruefe('Streaming-Termin zählt nicht', !messe([{ ...tvTermin('Super RTL'), platform: 'netflix' } as Release], [UNBEKANNT]).has(ID))
pruefe('Sendungen aus dem gebauten Termin zählen nicht, nur der Programmbestand (Sender ohne Sendung im Programm)', !messe([{ ...tvTermin('TOGGO plus'), sendungen: [sendung(UNBEKANNT)] } as Release], [UNBEKANNT]).has(ID))

pruefe('Termine: einer ohne Nummer unter gezählten genügt (outer some)', tvSichtungOhneFolge([termin([sendung('A', 1)]), termin([sendung(UNBEKANNT)])]))
pruefe('Termine: der ohne Nummer zuerst, gezählter danach', tvSichtungOhneFolge([termin([sendung(UNBEKANNT)]), termin([sendung('A', 1)])]))
pruefe('Termine: alle gezählt, kein Mangel', !tvSichtungOhneFolge([termin([sendung('A', 1)]), termin([sendung('B', 2)])]))
pruefe('Sendungen: eine ohne Nummer unter gezählten genügt (inner some)', tvSichtungOhneFolge([termin([sendung('A', 1), sendung(UNBEKANNT)])]))
pruefe('Streaming-Termin ohne Nummer zählt nicht', !tvSichtungOhneFolge([{ platform: 'netflix', sendungen: [sendung('X')] } as unknown as Release]))

// Einzelsendung unter einem Serientitel (30.11.2026, RTL-Film „Blade“ gegen Anime Blade 6920): kein Termin „Folge 1“, aber verschoben, nicht gelöscht.
const [S1, S2, F1, F2, S3, SPEC] = [900021, 900022, 900023, 900024, 900025, 900026]
const fmt = (id: number, format: string | undefined, titleDe: string) => [id, { id, franchiseId: id, format, titleDe }] as unknown as [number, Title]
const einzelTitel = new Map([fmt(S1, 'TV', 'Die Sendung Eins'), fmt(S2, 'ONA', 'Die Sendung Zwei'), fmt(F1, 'MOVIE', 'Der Film Eins'), fmt(F2, 'MOVIE', 'Der Film Zwei'), fmt(S3, 'TV', 'Die Reihe Drei'), fmt(SPEC, 'SPECIAL', 'Das Special Eins')])
const einSend = (titleId: number, titel: string, folge: string | undefined, tag = '07') => ({ titleId, titel, ...(folge ? { folge } : {}), sender: 'RTL', start: `2026-11-${tag}T23:10:00+01:00`, ende: `2026-11-${tag}T01:20:00+01:00`, gesehenAm: `2026-11-${tag}` })
const einListe: WikiListen = { [S3]: { seite: 'A', folgen: [{ nr: 1, dt: 'Die Reihe Drei' }, { nr: 2, dt: 'Etwas ganz anderes hier' }] } }
const einProgramm = [
  einSend(S1, 'Die Sendung Eins', 'Die Sendung Eins'),
  einSend(S1, 'Die Sendung Eins', 'Die Sendung Eins', '14'),
  einSend(S2, 'Die Sendung Zwei', 'die sendung zwei!'),
  einSend(F1, 'Der Film Eins', 'Der Film Eins'),
  einSend(F2, 'Der Film Zwei', 'Der Film Zwei'),
  einSend(S3, 'Die Reihe Drei', 'Die Reihe Drei'),
  einSend(SPEC, 'Das Special Eins', 'Das Special Eins'),
  einSend(S3, 'Die Reihe Drei', 'Etwas ganz anderes hier', '09'),
]
const geteilt = einzelsendungenBeiSerien(einProgramm, einzelTitel, einListe)
pruefe('Einzelsendung: Serien (TV, ONA, auch Schreibvariante, zwei Tage) werden verschoben: 3 von 8', geteilt.verschoben.length === 3 && geteilt.verschoben.every((s) => s.titleId === S1 || s.titleId === S2))
pruefe('Einzelsendung: Filme, Special, nummerierte Serienfolgen bleiben: 5 von 8', geteilt.behalten.length === 5 && geteilt.verschoben.length + geteilt.behalten.length === einProgramm.length)
const ausEinzel = releasesAusTvProgramm(einProgramm, einzelTitel, [], einListe).map((r) => r.titleId).sort()
pruefe('Einzelsendung: Termine nur für Filme, Special und die Reihe mit Nummer (kein „Folge 1“ für S1, S2)', ausEinzel.join() === [F1, F2, S3, SPEC].join())
pruefe('Einzelsendung: Meldung nennt Zahl, Kennung, Titel und Tag je Sendung', einzelsendungenMeldung(geteilt.verschoben) === '3 Einzelsendungen unter Serientiteln nicht als Folge übernommen (bleiben im Programmbestand): 900021 Die Sendung Eins 2026-11-07, 900021 Die Sendung Eins 2026-11-14, 900022 Die Sendung Zwei 2026-11-07')
const gewarnt: unknown[][] = []
const warnAlt = console.warn
console.warn = (...a: unknown[]) => void gewarnt.push(a)
einzelsendungenMelden([einProgramm[3]!, einProgramm[4]!], einzelTitel, einListe)
const warnungenOhne = gewarnt.length
// Wie der Bau: Termine, Hand-Belege (zweiter Aufruf) und die Meldung genau einmal.
const bauTermine = releasesAusTvProgramm(einProgramm, einzelTitel, [], einListe)
belegeHandTermine(bauTermine, einProgramm, einzelTitel, einListe)
const warnungenTermine = gewarnt.length
einzelsendungenMelden(einProgramm, einzelTitel, einListe)
console.warn = warnAlt
pruefe('Einzelsendung: Meldung ohne Einzelsendung bleibt aus', warnungenOhne === 0)
pruefe('Einzelsendung: Termine und Hand-Belege warnen selbst nicht (sonst steht die Zeile doppelt im Log)', warnungenTermine === 0)
pruefe('Einzelsendung: genau eine Warnzeile je Bau mit Zahl und Liste', gewarnt.length === 1 && String(gewarnt[0]!.join(' ')).includes(einzelsendungenMeldung(geteilt.verschoben)))

// Folgentitel nur im aniSearch-Ersatz (Nachfolge 5548): die Sendung gehört der Serie und wird nicht verschoben.
const [E1, E2, E3] = [900041, 900042, 900043]
const ersatzTitel = new Map([fmt(E1, 'TV', 'Reihe Eins'), fmt(E2, 'TV', 'Reihe Zwei'), fmt(E3, 'ONA', 'Reihe Drei')])
const ersatzListen: WikiListen = {
  [E1]: { seite: 'TMDB', url: 'u', folgen: [{ nr: 1, dt: 'Ein Bote der Götter' }, { nr: 2, dt: 'Etwas ganz anderes hier' }], ersatz: [{ nr: 1, dt: 'Der Götterbote von Eins' }, { nr: 2, dt: 'Das Kapitel von Saru Eins' }] },
  [E2]: { seite: 'TMDB', url: 'u', folgen: [{ nr: 1, dt: 'Ein Bote der Götter' }, { nr: 2, dt: 'Etwas ganz anderes hier' }], ersatz: [{ nr: 1, dt: 'Reihe Zwei' }, { nr: 2, dt: 'Das Kapitel von Saru Zwei' }] },
  [E3]: { seite: 'TMDB', url: 'u', folgen: [{ nr: 1, dt: 'Ein Bote der Götter' }, { nr: 2, dt: 'Etwas ganz anderes hier' }], ersatz: [{ nr: 7, dt: 'Reihe Drei Teil 2' }, { nr: 8, dt: 'Das Kapitel von Saru Drei' }] },
}
const ersatzProgramm = [einSend(E1, 'Reihe Eins', 'Reihe Eins'), einSend(E2, 'Reihe Zwei', 'Reihe Zwei'), einSend(E3, 'Reihe Drei Teil 1', 'Reihe Drei Teil 1'), einSend(E2, 'Reihe Zwei', 'Reihe Zwei', '14')]
const ersatzGeteilt = einzelsendungenBeiSerien(ersatzProgramm, ersatzTitel, ersatzListen)
pruefe('Ersatz-Einzelsendung: Titel im aniSearch-Ersatz (E2, zwei Tage) bleibt zugeordnet', ersatzGeteilt.behalten.filter((s) => s.titleId === E2).length === 2)
pruefe('Ersatz-Einzelsendung: Titel in keiner Liste (E1) oder nur „Teil 2“ statt „Teil 1“ im Ersatz (E3, andere Folge) wird verschoben', ersatzGeteilt.verschoben.map((s) => s.titleId).sort().join() === [E1, E3].join())
const [GM, GK, GA] = [900031, 900032, 900033]
const gTitel = new Map([GM, GK, GA].map((id) => [id, { id, franchiseId: GM, format: 'TV', titleDe: `Reihe ${id}` }])) as unknown as Map<number, Title>
const gListen: WikiListen = { [GM]: { seite: 'A', folgen: [{ nr: 1, dt: 'Der alte Hafen am Meer' }] }, [GK]: { seite: 'B', folgen: [{ nr: 1, dt: 'Der Neuanfang der Strohhüte' }] }, [GA]: { seite: 'C', folgen: [{ nr: 1, dt: 'Etwas ganz anderes hier' }] } }
const gTermine = releasesAusTvProgramm([einSend(GM, 'Reihe 900031', 'Der Neuanfang der Strohhüte'), einSend(GM, 'Reihe 900031', 'Der alte Hafen am Meer', '09')], gTitel, [], gListen)
pruefe('Einzelsendung: Bau ordnet vorher dem Geschwister zu (Folgentitel nur in dessen Liste): beide Titel bekommen ihren Termin', gTermine.map((r) => r.titleId).sort().join() === [GM, GK].join())
pruefe('Einzelsendung: Serie mit Folgentitel aus der Liste (S3 Folge 1) hat ihren Termin', ausEinzel.includes(S3))
pruefe('Einzelsendung: Serie mit echtem anderem Folgentitel bleibt zugeordnet (zwei Serien)', einzelsendungenBeiSerien([einSend(S1, 'Die Sendung Eins', 'Ein ganz anderer Titel'), einSend(S2, 'Die Sendung Zwei', 'Noch ein Titel')], einzelTitel, {}).behalten.length === 2)
pruefe('Einzelsendung: ohne Folgentitel (nur Sendungstitel) bleibt die Sendung bei einer Serie', einzelsendungenBeiSerien([einSend(S1, 'Die Sendung Eins', undefined)], einzelTitel, {}).behalten.length === 1)
pruefe('Einzelsendung: unbekanntes Format bleibt zugeordnet', einzelsendungenBeiSerien([einSend(77, 'Cartoon Sieben', 'Cartoon Sieben')], new Map([fmt(77, undefined, 'Cartoon Sieben')]), {}).behalten.length === 1)

// Verhalten der Regel (A2):zählt die Regel, mit welcher Wirkung, und fließt die Messung hinein?
const regel = REGELN.filter((r) => r.art === 'tv-sichtung-ohne-folge')
const titel = [{ id: ID }, { id: 1 }] as unknown as Title[]
const kontext = (tvOhneFolge: Set<number>) => ({ heute: '2026-11-22', tvOhneFolge, tvFolgeOhneQuelle: {}, releases: new Map() }) as unknown as Kontext
const mit = zaehleMaengel(titel, kontext(messe([tvTermin('Super RTL')], [UNBEKANNT])), regel)
pruefe('Regel zählt genau den Titel mit Sichtung ohne Nummer', mit.length === 1 && mit[0].t === ID)
pruefe('Regel: Art, Wirkung 2 und Hersteller auto:bau', mit[0]?.art === 'tv-sichtung-ohne-folge' && mit[0]?.wirkung === 2 && mit[0]?.wer === 'auto:bau')
pruefe('Regel: ohne Sichtung ohne Nummer kein Treffer', zaehleMaengel(titel, kontext(messe([tvTermin('Super RTL')], ['Lied im Nebel'])), regel).length === 0)

// Umhängen wie im Bau: Folgentitel steht nur in der Liste des Geschwistertitels → die Sendung gehört ihm, der Ursprungstitel hat keinen Mangel.
const [MUTTER, KIND, ANDERE] = [900001, 900002, 900003]
const reihe = new Map([MUTTER, KIND, ANDERE].map((id) => [id, { id, franchiseId: MUTTER }])) as unknown as Map<number, Title>
const listen: WikiListen = {
  [MUTTER]: { seite: 'A', folgen: [{ nr: 1, dt: 'Der alte Hafen am Meer' }] },
  [KIND]: { seite: 'B', folgen: [{ nr: 1, dt: 'Der Neuanfang der Strohhüte' }] },
  [ANDERE]: { seite: 'C', folgen: [{ nr: 1, dt: 'Etwas ganz anderes hier' }] },
}
const mutterTermin = { titleId: MUTTER, platform: 'tv', sender: 'Super RTL', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
const reiheSendung = (folge: string) => ({ ...programm(folge), titleId: MUTTER })
const reiheMessung = (folge: string) => titelMitSichtungOhneFolge([mutterTermin], [reiheSendung(folge)], listen, reihe)
pruefe('Umhängen: Folgentitel nur beim Geschwister → Mutter ohne Mangel', !reiheMessung('Serie: Der Neuanfang der Strohhüte').has(MUTTER))
pruefe('Umhängen: Folgentitel in keiner Liste → Mutter hat den Mangel', reiheMessung('Der Fund im Nirgendwo').has(MUTTER))
pruefe('Umhängen: Folgentitel in der eigenen Liste → Nummer, kein Mangel', !reiheMessung('Der alte Hafen am Meer').has(MUTTER))

// Artikel-Rückfall erst ab 10 Zeichen Kern; wörtliche Treffer gelten auch kurz.
const KURZ = 900004
const kurzListen: WikiListen = { [KURZ]: { seite: 'D', folgen: [{ nr: 5, dt: 'Held' }, { nr: 6, dt: 'Lied am Meer' }, { nr: 7, dt: 'Lied am See' }, { nr: 8, dt: '?' }, { nr: 9, dt: 'Chronik des Grauens' }] } }
const kurzTermin = { titleId: KURZ, platform: 'tv', sender: 'Super RTL', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
const kurzMessung = (folge: string) => titelMitSichtungOhneFolge([kurzTermin], [{ ...programm(folge), titleId: KURZ }], kurzListen, new Map([[KURZ, { id: KURZ }]]) as unknown as Map<number, Title>)
pruefe('Kurz: wörtlicher Treffer „Held“ zählt', !kurzMessung('Held').has(KURZ))
pruefe('Kurz: „Der Held“ (Kern 4 nach Artikel) wird nicht geraten', kurzMessung('Der Held').has(KURZ))
pruefe('Kurz: „Ein Lied am Meer“ (Kern genau 10) trifft', !kurzMessung('Ein Lied am Meer').has(KURZ))
pruefe('Kurz: „Ein Lied am See“ (Kern 9) wird nicht geraten', kurzMessung('Ein Lied am See').has(KURZ))
pruefe('Kurz: Eintrag mit leerem Kern (dt „?“) ordnet keiner fremden Sendung seine Nummer zu', kurzMessung('Völlig anderer Folgentitel').has(KURZ))
pruefe('Kurz: „Die Chronik des Grauens“ trifft über den Artikel „die“', !kurzMessung('Die Chronik des Grauens').has(KURZ))
pruefe('Kurz: Titel ohne jede Liste: Mangel statt Absturz', titelMitSichtungOhneFolge([kurzTermin], [{ ...programm('Irgendeine Folge'), titleId: KURZ }], {}, new Map([[KURZ, { id: KURZ }]]) as unknown as Map<number, Title>).has(KURZ))

// aniSearch-Ersatz (28.11.2026, Dororo/Eyeshield 21): TMDB führt den Folgentitel anders, aniSearch kennt ihn; nur bei gleichem Zählmaß.
const ER = 900005
const erTermin = { titleId: ER, platform: 'tv', sender: 'Super RTL', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
const aniListe: WikiListen = { [ER]: { seite: 'aniSearch', url: 'u', folgen: [{ nr: 1, dt: 'Der Götterbote' }, { nr: 2, dt: 'Das Kapitel von Saru' }, { nr: 3, dt: 'Halbzeit für die Bats' }] } }
const tmdbListe = (hoechste: number): WikiListen => ({ [ER]: { seite: 'TMDB', url: 'u', folgen: [{ nr: 1, dt: 'Ein Bote der Götter' }, { nr: hoechste, dt: 'Etwas ganz anderes hier' }] } })
const erMessung = (liste: WikiListen, folge: string) => titelMitSichtungOhneFolge([erTermin], [{ ...programm(folge), titleId: ER }], liste, new Map([[ER, { id: ER }]]) as unknown as Map<number, Title>)
const mitErsatz = mitAnisearchErsatz(tmdbListe(3), aniListe)
pruefe('Ersatz: Folgentitel nur bei aniSearch: Nummer gefunden, kein Mangel', !erMessung(mitErsatz, 'Das Kapitel von Saru').has(ER))
pruefe('Ersatz: Folgentitel bei keiner Liste: Mangel bleibt', erMessung(mitErsatz, 'Ein ganz neuer Titel').has(ER))
pruefe('Ersatz: ohne Ersatz (TMDB allein) fehlt die Nummer', erMessung(tmdbListe(3), 'Das Kapitel von Saru').has(ER))
pruefe('Ersatz: führende Liste zählt höher als aniSearch (Pokémon Reisen 1235 gegen 90): kein Ersatz, keine fremde Zählung', mitAnisearchErsatz(tmdbListe(1235), aniListe)[ER]!.ersatz === undefined)
const teilListe: WikiListen = { [ER]: { seite: 'aniSearch', url: 'u', folgen: [{ nr: 1, dt: 'Das Ammenlied-Kapitel, Teil 2' }, { nr: 2, dt: 'Das Kapitel von Jorogumo' }] } }
const teilErsatz = mitAnisearchErsatz(tmdbListe(2), teilListe)
pruefe('Ersatz: „Teil 1“ (ein Zeichen neben „Teil 2“, einziger ähnlicher Kern) bekommt nicht die Nummer von „Teil 2“', erMessung(teilErsatz, 'Das Ammenlied-Kapitel, Teil 1').has(ER))
pruefe('Ersatz: „Teil 2“ wortgleich trifft weiter', !erMessung(teilErsatz, 'Das Ammenlied-Kapitel, Teil 2').has(ER))
pruefe('Ersatz: Schreibvariante „Kame-Hame-Ha“ gegen „Kame-hame-ha“ gilt', ersatzNummerGilt([{ nr: 75, dt: 'Zweimal Kame-hame-ha' }], 75, 'Zweimal Kame-Hame-Ha'))
pruefe('Ersatz: „II“ gegen „III“ gilt nicht', !ersatzNummerGilt([{ nr: 3, dt: 'Das Duell II' }], 3, 'Das Duell III'))
pruefe('Ersatz: Nummer ohne Eintrag gilt nicht', !ersatzNummerGilt([], 3, 'Das Duell'))
pruefe('Ersatz: aniSearch führt selbst: kein Ersatz bei sich selbst', mitAnisearchErsatz(aniListe, aniListe)[ER]!.ersatz === undefined)

// Vorspann nennt den Geschwistertitel (29.11.2026, One Piece / „One Piece Log: Fish-Man Island Saga“): die Wikipedia-Liste der Mutter führt die Folgen der Neuauflage mit,
// dann bleibt die Sendung ohne Umhängen bei der Mutter und ihr Vorspann verhindert die Nummer. Der Vorspann entscheidet, nicht die Liste der Mutter.
const [VM, VK, VA, VB] = [900011, 900012, 900013, 900014]
const vorTitel = new Map<number, Title>([
  [VM, { id: VM, franchiseId: VM, titleDe: 'Eine Piratenserie' }],
  [VK, { id: VK, franchiseId: VM, titleDe: 'Eine Piratenserie Log: Fischmenschen-Insel Saga' }],
  [VA, { id: VA, franchiseId: VM, titleDe: 'Etwas ganz anderes' }],
] as unknown as [number, Title][])
const vorMitZweitem = new Map([...vorTitel, [VB, { id: VB, franchiseId: VM, titleDe: 'Eine Piratenserie Log: Fischmenschen-Insel Saga Zwei' } as unknown as Title]])
const MIT = { nr: 1, dt: 'Der Neuanfang! Die Wiedervereinigung der Strohhüte!' }
const vorListen = (kind: WikiListen[string]['folgen']): WikiListen => ({
  [VM]: { seite: 'W', folgen: [{ nr: 1, dt: 'Hier kommt Ruffy' }, MIT] },
  [VK]: { seite: 'aniSearch', url: 'u', folgen: kind },
  [VA]: { seite: 'C', folgen: [{ nr: 1, dt: 'Etwas ganz anderes hier' }] },
})
const vorSendung = (folge: string) => ({ ...programm(folge), titleId: VM })
const vorFolge = 'Fischmenschen-Insel Saga: Der Neuanfang - Die Wiedervereinigung der Strohhüte'
const ziel = (folge: string, listen: WikiListen, titel = vorTitel) => sendungNeuZuordnen([vorSendung(folge)], titel, listen)[0]!.titleId
pruefe('Vorspann: nennt den Geschwistertitel, der den Folgentitel (Schreibvariante) führt: umgehängt, auch wenn die Mutter ihn ebenfalls führt', ziel(vorFolge, vorListen([MIT])) === VK)
pruefe('Vorspann: Folgentitel nur ähnlich (ein Zeichen daneben) beim Geschwister: umgehängt', ziel(vorFolge, vorListen([{ nr: 1, dt: 'Der Neuanfang! Die Wiedervereinigung der Strohhüte' }])) === VK)
const OHNE_MUTTER: WikiListen = { ...vorListen([{ nr: 1, dt: 'Etwas ganz anderes dort' }]), [VM]: { seite: 'W', folgen: [{ nr: 1, dt: 'Hier kommt Ruffy' }] } }
pruefe('Vorspann: weder das Geschwister noch die Mutter führt den Folgentitel: bleibt bei der Mutter', ziel(vorFolge, OHNE_MUTTER) === VM)
pruefe('Vorspann: nur die Mutter führt den Folgentitel (Geschwister-Liste ohne ihn): umgehängt', ziel(vorFolge, vorListen([{ nr: 1, dt: 'Etwas ganz anderes dort' }])) === VK)
const kindTermin = { titleId: VK, platform: 'tv', sender: 'Super RTL', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
const nummerBeiKind = (listen: WikiListen) => {
  const tv = [{ ...kindTermin }]
  sendungenAnhaengen(tv, sendungNeuZuordnen([vorSendung(vorFolge)], vorTitel, listen), '0000-00-00', listen)
  return tv[0]!.sendungen?.[0]?.nr
}
pruefe('Vorspann: Nummer aus der Liste des Geschwisters (Vorspann gestrichen), nicht aus der der Mutter', nummerBeiKind(vorListen([{ nr: 7, dt: 'Der Neuanfang! Die Wiedervereinigung der Strohhüte!' }])) === 7)
pruefe('Vorspann: Geschwister-Liste ohne den Titel: Nummer aus der Liste der Mutter (Mutter zählt ab 5, Neuauflage dort Nr. 2 von der ersten Folge an)', nummerBeiKind({ ...vorListen([{ nr: 1, dt: 'Etwas ganz anderes dort' }]), [VM]: { seite: 'W', folgen: [{ nr: 5, dt: 'Hier kommt Ruffy' }, { nr: 6, dt: MIT.dt }] } }) === 2)
pruefe('Vorspann: nur das Geschwister führt den Folgentitel (Mutter-Liste ohne ihn): umgehängt', ziel(vorFolge, { ...vorListen([MIT]), [VM]: OHNE_MUTTER[VM] }) === VK)
const NAHE = { nr: 1, dt: 'Der Neuanfang! Die Wiedervereinigung der Strohhüten!' }
pruefe('Vorspann: nur das Geschwister führt den Folgentitel in Schreibvariante (ein Zeichen daneben), Mutter-Liste ohne ihn: umgehängt', ziel(vorFolge, { ...vorListen([NAHE]), [VM]: OHNE_MUTTER[VM] }) === VK)
pruefe('Vorspann: nur die Mutter führt den Folgentitel in Schreibvariante, Geschwister-Liste ohne ihn: umgehängt', ziel(vorFolge, { ...OHNE_MUTTER, [VM]: { seite: 'W', folgen: [NAHE] } }) === VK)
pruefe('Vorspann: kurzer Folgentitel (Kern 9 Zeichen) wörtlich beim Geschwister: umgehängt', ziel('Fischmenschen-Insel Saga: Neuanfang', { ...vorListen([{ nr: 1, dt: 'Neuanfang' }]), [VM]: OHNE_MUTTER[VM] }) === VK)
pruefe('Vorspann: kurzer Folgentitel (Kern 9 Zeichen) wörtlich in beiden Listen: umgehängt, obwohl die Mutter ihn führt', ziel('Fischmenschen-Insel Saga: Neuanfang', { ...vorListen([{ nr: 1, dt: 'Neuanfang' }]), [VM]: { seite: 'W', folgen: [{ nr: 3, dt: 'Neuanfang' }] } }) === VK)
const VX = 900015
const vorMitFortsetzung = new Map([...vorTitel, [VX, { id: VX, franchiseId: VM, titleDe: 'Eine Piratenserie 2' } as unknown as Title]])
pruefe('Vorspann: Sendung bei einer Fortsetzung der Reihe (Franchise-Kennung ≠ eigene): Geschwister über die Reihe gefunden', sendungNeuZuordnen([{ ...vorSendung(vorFolge), titleId: VX }], vorMitFortsetzung, { ...vorListen([MIT]), [VX]: { seite: 'W', folgen: [MIT] } })[0]!.titleId === VK)
const kurzVorspann = (v: string) => ziel(`${v}: Der Neuanfang - Die Wiedervereinigung der Strohhüte`, vorListen([MIT]))
pruefe('Vorspann: Kern mit 6 Zeichen („Fischm“) genügt', kurzVorspann('Fischm') === VK)
pruefe('Vorspann: Kern mit 5 Zeichen („Insel“, im Namen des Geschwisters) genügt nicht', kurzVorspann('Insel') === VM)
pruefe('Vorspann: ohne Zuordnung über den Vorspann kein Nummernrückgriff auf eine fremde Liste', (() => {
  const tv = [{ titleId: VA, platform: 'tv', sender: 'Super RTL', schedule: { firstEpisodeDate: '2026-09-01' } }] as unknown as Release[]
  sendungenAnhaengen(tv, [{ ...vorSendung(vorFolge), titleId: VA }], '0000-00-00', vorListen([MIT]))
  return tv[0]!.sendungen?.[0]?.nr === undefined
})())
pruefe('Vorspann: kein Geschwister trägt den Vorspann im Namen: bleibt bei der Mutter', ziel('Völlig fremde Reihe: Der Neuanfang - Die Wiedervereinigung der Strohhüte', vorListen([MIT])) === VM)
pruefe('Vorspann: zwei Geschwister tragen den Vorspann und führen den Titel: bleibt (nicht geraten)', ziel(vorFolge, { ...vorListen([MIT]), [VB]: { seite: 'x', url: 'u', folgen: [MIT] } }, vorMitZweitem) === VM)
pruefe('Vorspann: ohne Vorspann bleibt die Sendung, wo die eigene Liste sie führt', ziel('Der Neuanfang! Die Wiedervereinigung der Strohhüte!', vorListen([MIT])) === VM)
pruefe('Vorspann: Name der Mutter selbst als Vorspann: kein Umhängen', ziel('Eine Piratenserie: Der Neuanfang! Die Wiedervereinigung der Strohhüte!', vorListen([MIT])) === VM)
const vorTermin = { titleId: VM, platform: 'tv', sender: 'Super RTL', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
pruefe('Vorspann: Messung: Mutter hat nach dem Umhängen keinen Mangel', !titelMitSichtungOhneFolge([vorTermin], [vorSendung(vorFolge)], vorListen([MIT]), vorTitel).has(VM))
pruefe('Vorspann: Messung: Vorspann ohne Geschwistername bleibt Mangel der Mutter', titelMitSichtungOhneFolge([vorTermin], [vorSendung('Völlig fremde Reihe: Der Neuanfang - Die Wiedervereinigung der Strohhüte')], vorListen([MIT]), vorTitel).has(VM))

// Zählversatz (30.11.2026, Pokémon Reisen: TMDB zählt franchiseweit, Nr. 1112 = aniSearch 24): aniSearch kennt den Sender-Titel, TMDB schreibt ihn anders.
const PV = 900031
const titelListe = ['Der Sturm am Ufer', 'Ein Fest im Dorf', 'Die Reise nach Norden', 'Das letzte Duell', 'Ein Gast im Haus', 'Der Preis der Freiheit', 'Der Blick zurück', 'Flucht durch die Nacht']
const fuehrendFolgen = (versatz: number, ohne: string[] = []) => titelListe.filter((t) => !ohne.includes(t)).map((dt, i) => ({ nr: versatz + i + 1, dt }))
const aniFolgen = (dts: string[]) => dts.map((dt, i) => ({ nr: i + 1, dt }))
const SENDER_TITEL = 'Flucht in der Nacht'
const aniAlle = [...titelListe.slice(0, 7), SENDER_TITEL]
pruefe('Versatz: sieben gleiche Titel im Abstand 1000 (der achte fehlt der führenden Liste): 1000', zaehlVersatz(fuehrendFolgen(1000, [titelListe[7]!]), aniFolgen(aniAlle)) === 1000)
pruefe('Versatz: genau fünf gleiche Titel genügen', zaehlVersatz(fuehrendFolgen(1000).slice(0, 5), aniFolgen(aniAlle)) === 1000)
pruefe('Versatz: vier gleiche Titel genügen nicht', zaehlVersatz(fuehrendFolgen(1000).slice(0, 4), aniFolgen(aniAlle)) === undefined)
pruefe('Versatz: ein einzelner Ausreißer (5 gegen 1) hebt ihn nicht auf', zaehlVersatz([...fuehrendFolgen(1000).slice(0, 5), { nr: 5000, dt: titelListe[5]! }], aniFolgen(aniAlle)) === 1000)
pruefe('Versatz: zwei Abweichler (5 gegen 2) belegen nichts', zaehlVersatz([...fuehrendFolgen(1000).slice(0, 5), { nr: 5000, dt: titelListe[5]! }, { nr: 6000, dt: titelListe[6]! }], aniFolgen(aniAlle)) === undefined)
pruefe('Versatz: gleiche Zählung (Abstand 0) ist kein Versatz', zaehlVersatz(fuehrendFolgen(0), aniFolgen(aniAlle)) === undefined)
pruefe('Versatz: führende Liste zählt niedriger (negativer Abstand) ist kein Versatz', zaehlVersatz(aniFolgen(aniAlle).map((f) => ({ ...f, nr: f.nr - 50 })), aniFolgen(aniAlle)) === undefined)
const langeReihe = (n: number) => Array.from({ length: n }, (_, i) => `Folge Nummer ${i + 1} der langen Reihe`)
const mitAbweichlern = (gleich: number) => [...langeReihe(gleich).map((dt, i) => ({ nr: 1000 + i + 1, dt })), { nr: 3000, dt: langeReihe(gleich + 2)[gleich]! }, { nr: 4000, dt: langeReihe(gleich + 2)[gleich + 1]! }]
pruefe('Versatz: 9 gleiche gegen 2 Abweichler (9 > 4 × 2): 1000', zaehlVersatz(mitAbweichlern(9), aniFolgen(langeReihe(11))) === 1000)
pruefe('Versatz: 8 gleiche gegen 2 Abweichler (8 ist nicht mehr als 4 × 2): kein Versatz', zaehlVersatz(mitAbweichlern(8), aniFolgen(langeReihe(10))) === undefined)
const fuenfBei1000 = fuehrendFolgen(1000)
pruefe('Versatz: Ausreißer mit kleinerem Abstand (100) steht in aniSearch-Reihenfolge vorn: 1000', zaehlVersatz([{ nr: 101, dt: titelListe[0]! }, ...fuenfBei1000.slice(1, 6)], aniFolgen(aniAlle)) === 1000)
pruefe('Versatz: Ausreißer mit kleinerem Abstand (100) steht hinten: 1000', zaehlVersatz([...fuenfBei1000.slice(0, 5), { nr: 106, dt: titelListe[5]! }], aniFolgen(aniAlle)) === 1000)
pruefe('Versatz: Ausreißer mit größerem Abstand (9000) steht vorn: 1000', zaehlVersatz([{ nr: 9001, dt: titelListe[0]! }, ...fuenfBei1000.slice(1, 6)], aniFolgen(aniAlle)) === 1000)
pruefe('Versatz: Abstand 1 (Nr. 2 gegen Nr. 1) ist ein Versatz', zaehlVersatz(fuehrendFolgen(1), aniFolgen(aniAlle)) === 1)
const zweiDoppelt = [{ nr: 400, dt: titelListe[0]! }, { nr: 401, dt: titelListe[1]! }]
pruefe('Versatz: zwei Titel stehen in der führenden Liste doppelt und zählen nicht mit (5 von 7 bleiben): 1000', zaehlVersatz([...fuehrendFolgen(1000), ...zweiDoppelt], aniFolgen(aniAlle)) === 1000)
pruefe('Versatz: drei doppelte Titel (nur 4 von 7 bleiben): unter der Mindestzahl', zaehlVersatz([...fuehrendFolgen(1000), ...zweiDoppelt, { nr: 402, dt: titelListe[2]! }], aniFolgen(aniAlle)) === undefined)
const pvFuehrend: WikiListen = { [PV]: { seite: 'TMDB', url: 'u', folgen: [...fuehrendFolgen(1000, [titelListe[7]!]), { nr: 1230, dt: 'Etwas ganz anderes dort' }] } }
const pvAni: WikiListen = { [PV]: { seite: 'aniSearch', url: 'u', folgen: aniFolgen(aniAlle) } }
const pvErsatz = mitAnisearchErsatz(pvFuehrend, pvAni)
pruefe('Versatz: Ersatz trägt die Nummern der führenden Zählung (Sender-Titel = aniSearch 8 → 1008)', pvErsatz[PV]!.ersatz?.find((f) => f.dt === SENDER_TITEL)?.nr === 1008)
pruefe('Versatz: Ersatz verschiebt alle Einträge gleich, auch die schon bekannten (1 → 1001)', pvErsatz[PV]!.ersatz?.find((f) => f.dt === titelListe[0])?.nr === 1001)
pruefe('Versatz: ohne belegten Versatz (nur drei gleiche Titel) bleibt kein Ersatz', mitAnisearchErsatz({ [PV]: { ...pvFuehrend[PV]!, folgen: [...fuehrendFolgen(1000).slice(0, 3), { nr: 1230, dt: 'Etwas ganz anderes dort' }] } }, pvAni)[PV]!.ersatz === undefined)
const pvTermin = { titleId: PV, platform: 'tv', sender: 'TOGGO plus', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
const pvTitel = new Map([[PV, { id: PV }]]) as unknown as Map<number, Title>
const pvNummer = (liste: WikiListen, folge: string) => {
  const tv = [{ ...pvTermin }]
  sendungenAnhaengen(tv, [{ ...programm(folge), titleId: PV, sender: 'TOGGO plus' }], '0000-00-00', liste)
  return tv[0]!.sendungen?.[0]?.nr
}
pruefe('Versatz: Sendung mit dem Titel nur bei aniSearch bekommt die Nummer der führenden Zählung (1008)', pvNummer(pvErsatz, SENDER_TITEL) === 1008)
pruefe('Versatz: ohne Ersatz bleibt dieselbe Sendung ohne Nummer', pvNummer(pvFuehrend, SENDER_TITEL) === undefined)
pruefe('Versatz: Messung: Mangel bei den Titeln der Liste geschlossen', !titelMitSichtungOhneFolge([pvTermin], [{ ...programm(SENDER_TITEL), titleId: PV, sender: 'TOGGO plus' }], pvErsatz, pvTitel).has(PV))
pruefe('Versatz: Messung: ein Titel, den keine Liste kennt, bleibt Mangel', titelMitSichtungOhneFolge([pvTermin], [{ ...programm('Völlig unbekannte Folge'), titleId: PV, sender: 'TOGGO plus' }], pvErsatz, pvTitel).has(PV))
const doppelt = { ...pvFuehrend, [PV]: { ...pvFuehrend[PV]!, folgen: [...pvFuehrend[PV]!.folgen, { nr: 505, dt: SENDER_TITEL }, { nr: 1008, dt: SENDER_TITEL }] } }
pruefe('Versatz: Titel zweimal in der führenden Liste (505 und 1008): die aniSearch-Nummer entscheidet (1008)', pvNummer(mitAnisearchErsatz(doppelt, pvAni), SENDER_TITEL) === 1008)

// Einzelwerk der Reihe (17.12.2026, N-446): „Kampf der Gigantchen“ unter „Yuna & Stitch“ (5027, Disney Channel 15.11.2026) ist das Special 8963
// „Yuna & Stitch: Kampf der Gigantchen“ (SPECIAL, 1 Folge). Der Folgentitel ist der Untertitel genau eines Werks mit einer Folge in derselben Reihe.
const [YM, YA, YB, YC, YO, YT, YF] = [900061, 900062, 900063, 900064, 900065, 900066, 900067]
const werk = (id: number, format: string, episodes: number, titleDe: string, franchiseId = YM, titleEn?: string) => [id, { id, franchiseId, format, episodes, titleDe, titleEn }] as unknown as [number, Title]
const werke = new Map([
  werk(YM, 'TV', 25, 'Insel und Alien'),
  werk(YA, 'SPECIAL', 1, 'Insel und Alien: Die Flut am Riff'),
  werk(YB, 'SPECIAL', 1, 'Insel und Alien: Kampf der Riesenkrabben', YM, 'Island Alien: Kampf der Riesenkrabben'),
  werk(YC, 'MOVIE', 1, 'Insel und Alien – Der Film', YM, 'Island Alien: Der lange Weg nach Hause'),
  werk(YO, 'OVA', 2, 'Insel und Alien: Der doppelte Ausflug'),
  werk(YT, 'TV_SHORT', 1, 'Insel und Alien: Das kurze Abenteuer'),
  werk(YF, 'SPECIAL', 1, 'Andere Reihe: Der Sturm im Wasserglas', YF),
])
pruefe('istEinzelwerk: Special und Film mit einer Folge ja; OVA mit zwei, TV_SHORT mit einer, unbekannte Folgenzahl und fehlender Titel nein',
  istEinzelwerk(werke.get(YA)) && istEinzelwerk(werke.get(YC)) && !istEinzelwerk(werke.get(YO)) && !istEinzelwerk(werke.get(YT)) && !istEinzelwerk({ format: 'SPECIAL' }) && !istEinzelwerk(undefined))
pruefe('istEinzelwerk: ein Film ohne Folgenzahl ja (Eigentitel, Das letzte Einhorn), mit zwei Folgen nein; OVA ohne Folgenzahl nein',
  istEinzelwerk({ format: 'MOVIE' }) && !istEinzelwerk({ format: 'MOVIE', episodes: 2 }) && !istEinzelwerk({ format: 'OVA' }))
const EIN = 5_000_099
const filmTermin = { titleId: EIN, platform: 'tv', sender: 'RTLZWEI', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
const filmMessung = (format: string) => titelMitSichtungOhneFolge([filmTermin], [{ ...programm('Das weiße Pferd', 'RTLZWEI'), titleId: EIN, titel: 'Das weiße Pferd' }], {}, new Map([[EIN, { id: EIN, franchiseId: EIN, format }]]) as unknown as Map<number, Title>).has(EIN)
pruefe('Film ohne Folgenzahl im Fernsehen (Eigentitel): keine Nummer zu vergeben, kein Mangel; dieselbe Sendung bei einer OVA bleibt Mangel', !filmMessung('MOVIE') && filmMessung('OVA'))
const werkListen: WikiListen = { [YM]: { seite: 'aniSearch', url: 'u', folgen: [{ nr: 1, dt: 'Der erste Tag am Strand' }, { nr: 2, dt: 'Die Flut am Riff' }] } }
const werkZiel = (folge: string, titel = werke) => sendungNeuZuordnen([{ ...programm(folge), titleId: YM }], titel, werkListen)[0]!.titleId
pruefe('Einzelwerk: Untertitel des Specials in der Mitte (drei Einzelwerke) → umgehängt', werkZiel('Kampf der Riesenkrabben') === YB)
pruefe('Einzelwerk: Untertitel steht nur im englischen Namen des Films → umgehängt', werkZiel('Der lange Weg nach Hause') === YC)
pruefe('Einzelwerk: die eigene Liste führt den Folgentitel → bleibt (Folge 2, nicht das Special)', werkZiel('Die Flut am Riff') === YM)
pruefe('Einzelwerk: OVA mit zwei Folgen ist kein Einzelwerk → bleibt', werkZiel('Der doppelte Ausflug') === YM)
pruefe('Einzelwerk: Serienformat (TV_SHORT) mit einer Folge → bleibt', werkZiel('Das kurze Abenteuer') === YM)
pruefe('Einzelwerk: Untertitel eines Specials einer anderen Reihe → bleibt', werkZiel('Der Sturm im Wasserglas') === YM)
pruefe('Einzelwerk: zwei Einzelwerke mit demselben Untertitel → bleibt (nicht geraten)', werkZiel('Kampf der Riesenkrabben', new Map([...werke, werk(900068, 'MOVIE', 1, 'Insel und Alien: Kampf der Riesenkrabben')])) === YM)
pruefe('Einzelwerk: Folgentitel nur Teil des Untertitels → bleibt', werkZiel('Kampf der Riesen') === YM)
pruefe('Einzelwerk: Name ohne Doppelpunkt hat keinen Untertitel → bleibt', werkZiel('Insel und Alien – Der Film') === YM)
const kurzeListe: WikiListen = { [YM]: { ...werkListen[YM]!, folgen: [...werkListen[YM]!.folgen, { nr: 3, dt: 'Am Strand' }] } }
const mitKurzem = new Map([...werke, werk(900070, 'SPECIAL', 1, 'Insel und Alien: Am Strand')])
pruefe('Einzelwerk: kurzer Folgentitel (Kern 9) wörtlich in der eigenen Liste → bleibt, auch wenn ein Special so heißt', sendungNeuZuordnen([{ ...programm('Am Strand'), titleId: YM }], mitKurzem, kurzeListe)[0]!.titleId === YM)
pruefe('Einzelwerk: derselbe kurze Folgentitel ohne Eintrag in der eigenen Liste → zum Special', werkZiel('Am Strand', mitKurzem) === 900070)
const mitVariante = new Map([...werke, werk(900069, 'SPECIAL', 1, 'Insel und Alien: Die Flut am Rif')])
pruefe('Einzelwerk: eigene Liste führt eine Schreibvariante (ein Zeichen daneben) → bleibt, auch wenn ein Special den Untertitel wörtlich trägt', werkZiel('Die Flut am Rif', mitVariante) === YM)
pruefe('Einzelwerk: Sendung steht schon beim Special, ein zweites Werk trägt denselben Untertitel → bleibt beim Special', sendungNeuZuordnen([{ ...programm('Kampf der Riesenkrabben'), titleId: YB }], new Map([...werke, werk(900068, 'MOVIE', 1, 'Insel und Alien: Kampf der Riesenkrabben')]), werkListen)[0]!.titleId === YB)
const werkTermine = releasesAusTvProgramm([{ ...programm('Kampf der Riesenkrabben'), titleId: YM }, { ...programm('Der erste Tag am Strand'), titleId: YM, start: '2026-11-14T17:15:00+01:00', ende: '2026-11-14T17:45:00+01:00' }], werke, [], werkListen)
pruefe('Einzelwerk: Bau legt den TV-Termin beim Special an, die Folge 1 bleibt bei der Serie', werkTermine.map((r) => r.titleId).sort().join() === [YM, YB].join())
const werkMessung = (titleId: number, folge: string) => titelMitSichtungOhneFolge(werkTermine, [{ ...programm(folge), titleId: YM }], werkListen, werke).has(titleId)
pruefe('Einzelwerk: Messung: Serie ohne Mangel, das Special (eine Folge, keine Nummer zu vergeben) auch nicht', !werkMessung(YM, 'Kampf der Riesenkrabben') && !werkMessung(YB, 'Kampf der Riesenkrabben'))
const ovaTermin = { titleId: YO, platform: 'tv', sender: 'Super RTL', schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release
pruefe('Einzelwerk: Messung: Werk mit zwei Folgen und Sichtung ohne Nummer bleibt Mangel', titelMitSichtungOhneFolge([ovaTermin], [{ ...programm('Ein unbekannter Ausflug'), titleId: YO }], werkListen, werke).has(YO))

process.exit(verletzt ? 1 : 0)
