/**
 * Zusicherungen zum TV-Lauf über die Staffelgrenze (`lib/tv-staffelwechsel.ts`, DD-02): Yashahime (118399, 24 Folgen) trug bei ProSieben MAXX „Folge 1 bis 28“, gesendet waren
 * Folge 21 bis 24 von Staffel 1 und Folge 1 bis 24 von Staffel 2. Geprüft wird über die Stellen, die der Bau aufruft: `releasesAusTvProgramm` und `titelMitSichtungOhneFolge`.
 * Erfundene Reihe aus vier Serien (die erste ist die Vorgängerserie und bleibt draußen), Liste mit franchiseweiter Zählung ab 101.
 * Aufruf: npx tsx pipeline/check-tv-staffelwechsel.ts
 */
import type { Release, Title } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'
import { releasesAusTvProgramm, type WikiListen } from './lib/tv-termine.ts'
import { titelMitSichtungOhneFolge } from './lib/maengel-tv-folge.ts'

let verletzt = 0
let gezaehlt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  gezaehlt++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

const [VOR, S1, S2, S3] = [900100, 900101, 900102, 900103]
const reihe = (folgen: Record<number, number>): Map<number, Title> =>
  new Map(
    Object.entries({ [VOR]: 9, [S1]: 6, [S2]: 6, [S3]: 5, ...folgen }).map(([id, episodes], i) => [
      Number(id),
      { id: Number(id), titleDe: `Serie ${id}`, format: 'TV', franchiseId: VOR, episodes, jpYear: 2000 + 10 * i } as Title,
    ]),
  )
const titel = reihe({})
const NAMEN = ['Aufbruch am Morgen', 'Bunte Laternen', 'Chor der Raben', 'Dunkler Tempel', 'Ewiges Eis', 'Fremde Spuren', 'Goldene Muscheln', 'Hohe Wellen', 'Im Schatten des Turms', 'Jagd nach dem Siegel', 'Kalter Regen', 'Letzte Bruecke', 'Mondfinsternis', 'Nebel im Hafen', 'Offene Rechnung', 'Pfad der Woelfe', 'Quelle des Lichts']
const liste = (n: number, ab = 101): WikiListen[string] => ({ seite: 'Erfundene Serie', folgen: NAMEN.slice(0, n).map((dt, i) => ({ nr: ab + i, st: i + 1, dt })) })
const wiki: WikiListen = { [String(S1)]: liste(17) }
/** Sendung am `tag`. Dezember 2026; `folge` als Nummer der Gesamtliste oder als freier Folgentitel. */
const sendung = (tag: number, folge: number | string, sender = 'ProSieben MAXX', titleId = S1): TvSendung => {
  const t = `2026-12-${String(tag).padStart(2, '0')}`
  return { titleId, titel: 'Erfundene Serie', folge: typeof folge === 'number' ? NAMEN[folge - 1]! : folge, sender, start: `${t}T16:45:00+01:00`, ende: `${t}T17:10:00+01:00`, gesehenAm: t }
}
const lauf = (von: number, bis: number, sender?: string): TvSendung[] => Array.from({ length: bis - von + 1 }, (_, i) => sendung(1 + i, von + i, sender))
/** Kennung → Folge=Tag, dazu der Beleg-Vermerk. */
const kurz = (rs: Release[]) => rs.map((r) => [r.slug, Object.entries(r.schedule.observed ?? {}).map(([nr, tag]) => `${nr}=${tag.slice(8)}`).join(' '), r.folgenBelegt === true])
const GEZAEHLT = (n: number) => [[`auto-${S1}-tv-prosieben-maxx`, Array.from({ length: n }, (_, i) => `${i + 1}=${String(i + 1).padStart(2, '0')}`).join(' '), false]]

console.log('\nEin Lauf über zwei Staffelgrenzen (Folge 5 bis 14 der Liste)')
const drei = releasesAusTvProgramm(lauf(5, 14), titel, [], wiki)
pruefe('je Staffel ein Termin in Staffelzählung, alle zehn Tage bleiben', kurz(drei), [
  [`auto-${S1}-tv-prosieben-maxx`, '5=01 6=02', true],
  [`auto-${S2}-tv-prosieben-maxx`, '1=03 2=04 3=05 4=06 5=07 6=08', true],
  [`auto-${S3}-tv-prosieben-maxx`, '1=09 2=10', true],
])
pruefe('Folgenzahl je Termin nie über der des Titels (DD-02)', drei.map((r) => [r.schedule.firstEpisodeNumber ?? 1, r.schedule.episodeCount]), [[5, 2], [1, 6], [1, 2]])
pruefe('Name und letzte Sichtung gehören zur Staffel', drei.map((r) => [r.name, r.tvLetzteSichtung]), [[`Serie ${S1}`, '2026-12-02'], [`Serie ${S2}`, '2026-12-08'], [`Serie ${S3}`, '2026-12-10']])
pruefe('jeder Termin nennt die Episodenliste des gemeldeten Titels als Quelle', drei.map((r) => r.sources?.at(-1)), Array(3).fill('https://de.wikipedia.org/wiki/Erfundene_Serie'))
pruefe('Reihenfolge der Eingabe ist gleichgültig', kurz(releasesAusTvProgramm(lauf(5, 14).reverse(), titel, [], wiki)).map(([slug]) => slug).sort(), drei.map((r) => r.slug))
const zwei = releasesAusTvProgramm([...lauf(6, 7), ...lauf(12, 13, 'RTL')], titel, [], wiki)
pruefe('zwei Sender je für sich: jeder an seiner eigenen Grenze', kurz(zwei).map((x) => x.slice(0, 2)), [
  [`auto-${S1}-tv-prosieben-maxx`, '6=01'],
  [`auto-${S2}-tv-prosieben-maxx`, '1=02'],
  [`auto-${S2}-tv-rtl`, '6=01'],
  [`auto-${S3}-tv-rtl`, '1=02'],
])
const tmdb: WikiListen = { [String(S1)]: { seite: 'TMDB', url: 'https://www.themoviedb.org/tv/1', folgen: liste(17, 1).folgen.slice(1) } }
pruefe('Liste mit Adresse zählt ab 1, auch wenn Folge 1 fehlt', kurz(releasesAusTvProgramm(lauf(6, 7), titel, [], tmdb)).map((x) => x.slice(0, 2)), [[`auto-${S1}-tv-prosieben-maxx`, '6=01'], [`auto-${S2}-tv-prosieben-maxx`, '1=02']])

console.log('\nNicht geteilt wird, was in einer Staffel liegt')
pruefe('nur Staffel 1', kurz(releasesAusTvProgramm(lauf(2, 6), titel, [], wiki)), [[`auto-${S1}-tv-prosieben-maxx`, '2=01 3=02 4=03 5=04 6=05', true]])
pruefe('nur Staffel 2 (wie bisher verschoben)', kurz(releasesAusTvProgramm(lauf(7, 12), titel, [], wiki)), [[`auto-${S2}-tv-prosieben-maxx`, '1=01 2=02 3=03 4=04 5=05 6=06', true]])

console.log('\nOhne eindeutige Zahlen bleibt es beim Zählen')
pruefe('Liste endet eine Folge vor der Staffelgrenze (16 statt 17)', kurz(releasesAusTvProgramm(lauf(5, 8), titel, [], { [String(S1)]: liste(16) })), GEZAEHLT(4))
pruefe('Staffel 3 hat eine Folge mehr, die Grenze passt nicht', kurz(releasesAusTvProgramm(lauf(5, 8), reihe({ [S3]: 6 }), [], wiki)), GEZAEHLT(4))
pruefe('Serie im Netz (ONA) steht nicht in der Reihe der TV-Staffeln', kurz(releasesAusTvProgramm(lauf(5, 8), new Map([...titel].map(([id, t]) => [id, id === S1 ? { ...t, format: 'ONA' } : t])), [], wiki)), GEZAEHLT(4))
pruefe('Liste endet auf der Grenze der zweiten Staffel (12)', kurz(releasesAusTvProgramm(lauf(6, 7), titel, [], { [String(S1)]: liste(12) })).map((x) => x[1]), ['6=01', '1=02'])
const fremd = ['Voellig anderes Abenteuer', 'Unbekannte Gestalten', 'Raetsel ohne Loesung']
pruefe('zwei von fünf Folgentiteln in der Liste: zu wenig', kurz(releasesAusTvProgramm([sendung(1, 6), sendung(2, 7), ...fremd.map((f, i) => sendung(3 + i, f))], titel, [], wiki)), GEZAEHLT(5))
pruefe('Staffel 2 mit einem von drei Folgentiteln: zu wenig, auch wenn Staffel 1 ganz trifft', kurz(releasesAusTvProgramm([sendung(1, 5), sendung(2, 6), sendung(3, 7), ...fremd.slice(1).map((f, i) => sendung(4 + i, f))], titel, [], wiki)), GEZAEHLT(5))
pruefe('Staffel 2 mit einem von zwei: genug', kurz(releasesAusTvProgramm([sendung(1, 6), sendung(2, 7), sendung(3, fremd[0]!)], titel, [], wiki)).map((x) => x[1]), ['6=01', '1=02'])
pruefe('kein Folgentitel in der Liste', kurz(releasesAusTvProgramm(fremd.map((f, i) => sendung(1 + i, f)), titel, [], wiki)), GEZAEHLT(3))

console.log('\nFremde Termine bleiben unangetastet')
const eigene = sendung(9, 'Eigene Folge der zweiten Staffel', 'ProSieben MAXX', S2)
pruefe('Staffel 2 hat beim selben Sender schon Sendungen: nicht geteilt', kurz(releasesAusTvProgramm([...lauf(5, 8), eigene], titel, [], wiki)).map((x) => x[0]), [`auto-${S1}-tv-prosieben-maxx`, `auto-${S2}-tv-prosieben-maxx`])
pruefe('… der Termin von Staffel 1 zählt dann wie bisher', kurz(releasesAusTvProgramm([...lauf(5, 8), eigene], titel, [], wiki))[0], GEZAEHLT(4)[0])
pruefe('Sendungen von Staffel 2 bei einem anderen Sender stören nicht', kurz(releasesAusTvProgramm([...lauf(6, 7), { ...eigene, sender: 'RTL' }], titel, [], wiki)).map((x) => x[0]), [`auto-${S1}-tv-prosieben-maxx`, `auto-${S2}-tv-prosieben-maxx`, `auto-${S2}-tv-rtl`])
const hand = (sender: string, rest: Partial<Release> = {}): Release => ({ slug: 'hand', titleId: S1, platform: 'tv', sender, schedule: { firstEpisodeDate: '2026-12-31' }, ...rest }) as Release
pruefe('Termin von Hand am gemeldeten Titel und Sender: nicht geteilt', kurz(releasesAusTvProgramm(lauf(5, 8), titel, [hand('RTL'), hand('prosieben maxx')], wiki)), GEZAEHLT(4))
pruefe('Lauf nur in Staffel 2, dort ein Termin von Hand: bleibt wie bisher am gemeldeten Titel', kurz(releasesAusTvProgramm(lauf(7, 8), titel, [hand('ProSieben MAXX', { titleId: S2 })], wiki)), GEZAEHLT(2))
pruefe('festgehaltene Sendungen (`bleibt`) werden nicht geteilt', kurz(releasesAusTvProgramm(lauf(5, 8).map((s) => ({ ...s, bleibt: true })), titel, [], wiki)), GEZAEHLT(4))
pruefe('Termin von Hand bei einem anderen Sender: geteilt', releasesAusTvProgramm(lauf(6, 7), titel, [hand('RTL')], wiki).length, 2)
pruefe('Termin auf einer Plattform statt im Fernsehen: geteilt', releasesAusTvProgramm(lauf(6, 7), titel, [hand('ProSieben MAXX', { platform: 'adn' })], wiki).length, 2)
pruefe('eigener Termin aus dem Programm (`tvLetzteSichtung`) sperrt nicht', releasesAusTvProgramm(lauf(6, 7), titel, [hand('ProSieben MAXX', { tvLetzteSichtung: '2026-12-01' })], wiki).length, 2)

console.log('\nSendungen ohne Treffer in der Liste')
const luecken = [sendung(1, 'Raetsel ohne Loesung'), sendung(2, 5), sendung(3, 6), sendung(4, 'Voellig anderes Abenteuer'), sendung(5, 7), sendung(6, 8), sendung(7, 'Unbekannte Gestalten'), sendung(8, 9), sendung(9, 10)]
for (const [art, eingabe] of [['in Sendereihenfolge', luecken], ['rückwärts eingelesen', luecken.toReversed()]] as const)
  pruefe(`gehören zur Staffel der nummerierten Sendung davor, am Anfang zu der danach; nie mit Nummer (${art})`, releasesAusTvProgramm([...eingabe], titel, [], wiki).sort((a, b) => a.titleId - b.titleId).map((r) => [r.titleId, Object.keys(r.schedule.observed ?? {}).join(' '), /\((\d+) Sendungen/.exec(r.herkunft ?? '')?.[1], /(\d+) davon ohne/.exec(r.herkunft ?? '')?.[1]]), [[S1, '5 6', '4', '2'], [S2, '1 2 3 4', '5', '1']])
pruefe('am Ende gehört sie zur letzten Staffel', releasesAusTvProgramm([sendung(1, 6), sendung(2, 7), sendung(3, 'Unbekannte Gestalten')], titel, [], wiki).map((r) => r.tvLetzteSichtung), ['2026-12-01', '2026-12-03'])
pruefe('Lücke zwischen zwei Nachbarnummern wird geschlossen', releasesAusTvProgramm([sendung(1, 6), sendung(2, 7), sendung(3, 'Das grosse Fest an dem Fluss der Stern'), sendung(4, 9)], titel, [], { [String(S1)]: { ...liste(17), folgen: liste(17).folgen.map((f) => (f.nr === 108 ? { ...f, dt: 'Das grosse Fest am Fluss der Sterne' } : f)) } }).map((r) => Object.keys(r.schedule.observed ?? {}).join(' ')), ['6', '1 2 3'])

console.log('\nMängelart „Sichtung ohne Folge“ liest dieselbe Zuordnung')
const sendungen = lauf(5, 14)
pruefe('alle Sendungen der drei Staffeln tragen eine Nummer', [...titelMitSichtungOhneFolge(drei, sendungen, wiki, titel)], [])
pruefe('eine fremde Folge in Staffel 2 wird dort gemeldet', [...titelMitSichtungOhneFolge(drei, [...sendungen.slice(0, 4), { ...sendungen[4]!, folge: 'Voellig anderes Abenteuer' }, ...sendungen.slice(6)], wiki, titel)], [S2])

console.log(`\nTV-Staffelwechsel: ${gezaehlt} Fälle, ${verletzt} Fehler`)
process.exit(verletzt ? 1 : 0)
