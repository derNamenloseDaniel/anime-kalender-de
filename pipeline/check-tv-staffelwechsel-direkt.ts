/**
 * Zusicherungen zu `sendungenZuordnen` (`lib/tv-staffelwechsel.ts`), so wie `bau/08-news-tv.ts` es ruft: erst zuordnen, dann aus denselben Sendungen Termine bauen
 * (dort läuft die Zuordnung ein zweites Mal) und die Sendungen anhängen. Der Lauf über die Staffelgrenze darf beim zweiten Mal nicht zurückfallen, und jede Sendung trägt die
 * Folge in Staffelzählung. Was geteilt wird und was nicht, prüft `check-tv-staffelwechsel.ts`.
 * Aufruf: npx tsx pipeline/check-tv-staffelwechsel-direkt.ts
 */
import type { Title } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'
import { nummernNachTitel, releasesAusTvProgramm, sendungenAnhaengen, type WikiListen } from './lib/tv-termine.ts'
import { sendungenZuordnen } from './lib/tv-staffelwechsel.ts'

let verletzt = 0
let gezaehlt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  gezaehlt++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

const [S1, S2, S3] = [900111, 900112, 900113]
const titel = new Map([[S1, 3], [S2, 3], [S3, 2]].map(([id, episodes], i) => [id!, { id, titleDe: `Serie ${id}`, format: 'TV', franchiseId: S1, episodes, jpYear: 2010 + i } as Title]))
const NAMEN = ['Aufbruch am Morgen', 'Bunte Laternen', 'Chor der Raben', 'Dunkler Tempel', 'Ewiges Eis', 'Fremde Spuren', 'Goldene Muscheln', 'Hohe Wellen']
/* Die Listen der Zielstaffeln führen je einen Titel wie gesendet, die übrigen anders: Ohne die Marke `bleibt` hängte der zweite Durchgang nur die übrigen zurück an Staffel 1, der Lauf zerfiele. */
const wiki: WikiListen = {
  [String(S1)]: { seite: 'Erfundene Serie', folgen: NAMEN.map((dt, i) => ({ nr: 1 + i, st: 1 + i, dt })) },
  [String(S2)]: { seite: 'aniSearch', url: 'https://www.anisearch.de/anime/1', folgen: ['Der finstere Schrein', 'Gletscher ohne Ende', 'Fremde Spuren'].map((dt, i) => ({ nr: 1 + i, dt })) },
  [String(S3)]: { seite: 'aniSearch', url: 'https://www.anisearch.de/anime/2', folgen: ['Goldene Muscheln', 'Brandung am Kap'].map((dt, i) => ({ nr: 1 + i, dt })) },
}
const sendungen = NAMEN.slice(1).map((folge, i): TvSendung => {
  const tag = `2026-12-0${i + 1}`
  return { titleId: S1, titel: 'Erfundene Serie', folge, sender: 'RTL', start: `${tag}T16:45:00+01:00`, ende: `${tag}T17:10:00+01:00`, gesehenAm: tag }
})
const kurz = (l: TvSendung[]) => l.map((s) => [s.titleId, s.staffelFolge])
const SOLL = [[S1, 2], [S1, 3], [S2, 1], [S2, 2], [S2, 3], [S3, 1], [S3, 2]]

const doppelt = [{ nr: 101, dt: 'Aufbruch' }, { nr: 102, dt: 'Rast' }, { nr: 103, dt: 'Rast' }, { nr: 104, dt: 'Heimkehr' }]
pruefe('Nummer je Folgentitel ab der ersten Folge der Seite, ein doppelter Titel ordnet nichts zu', [...nummernNachTitel(doppelt, true).values()], [1, 4])
pruefe('… mit Adresse in der Zählung der Liste', [...nummernNachTitel(doppelt, false).values()], [101, 104])

const einmal = sendungenZuordnen(sendungen, titel, [], wiki)
pruefe('jede Sendung steht bei ihrer Staffel und trägt deren Folge', kurz(einmal), SOLL)
pruefe('die Eingabe bleibt unverändert', sendungen.every((s) => s.titleId === S1 && s.staffelFolge === undefined), true)
pruefe('ein zweiter Durchgang ändert nichts', sendungenZuordnen(einmal, titel, [], wiki), einmal)
pruefe('ohne Lauf über die Grenze kommt dieselbe Liste zurück', kurz(sendungenZuordnen(sendungen.slice(0, 2), titel, [], wiki)), [[S1, undefined], [S1, undefined]])

const termine = releasesAusTvProgramm(einmal, titel, [], wiki)
pruefe('Termine aus den zugeordneten Sendungen: je Staffel einer', termine.map((r) => [r.titleId, Object.keys(r.schedule.observed ?? {}).join(' ')]), [[S1, '2 3'], [S2, '1 2 3'], [S3, '1 2']])
sendungenAnhaengen(termine, einmal, '2026-12-01', wiki)
pruefe('die angehängten Sendungen zählen in der Staffel, nicht in der Gesamtliste', termine.map((r) => r.sendungen?.map((s) => s.nr)), [[2, 3], [1, 2, 3], [1, 2]])

console.log(`\nTV-Staffelwechsel direkt: ${gezaehlt} Fälle, ${verletzt} Fehler`)
process.exit(verletzt ? 1 : 0)
