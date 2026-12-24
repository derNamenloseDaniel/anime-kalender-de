/**
 * **Ein TV-Lauf über die Staffelgrenze gehört zwei Titeln** (23.12.2026, Yashahime bei ProSieben MAXX).
 *
 * tv.de meldet jede Sendung unter einer Kennung (118399, 24 Folgen). Der Lauf vom 07.10. bis 16.11.2026 zeigte aber Folge 21 bis 48 der Wikipedia-Liste:
 * die letzten vier Folgen von Staffel 1 und die ganze Staffel 2 (131264). `spaetereStaffel` (`tv-termine.ts`) verschiebt nur einen Lauf, der ganz in einer Staffel liegt;
 * sonst fiel die Nummerierung weg, und der Termin zählte „Folge 1 bis 28“ an einem Titel mit 24 Folgen (DD-02).
 *
 * Geteilt wird nur, wenn die Zahlen es eindeutig hergeben: Die Liste endet genau auf einer Staffelgrenze der Reihe (24 + 24 = 48), in jeder Staffel steht mindestens jede zweite
 * Sendung in der Liste, und keine Zielstaffel hat beim selben Sender schon eigene Sendungen. Ein Termin von Hand am gemeldeten Titel bleibt unangetastet. Sonst ändert sich nichts.
 */
import type { Release, Title } from '../../shared/types.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'
import { lueckeSchliessen, nummerFuer, nummernNachTitel, sendungNeuZuordnen, staffelReihe, type WikiListen } from './tv-termine.ts'

/** Der Nummernbereich einer Staffel in einer durchgezählten Liste. */
interface StaffelGrenze {
  id: number
  von: number
  bis: number
}

/** Die Staffeln ab `id` (nach Ausstrahlung) mit ihrem Bereich, wenn die Liste genau mit dem Ende einer Staffel endet; sonst leer. */
function staffelGrenzen(reihe: Pick<Title, 'id' | 'episodes'>[], id: number, listenEnde: number): StaffelGrenze[] {
  const grenzen: StaffelGrenze[] = []
  /* Steht der Titel nicht in der Reihe (kein TV-Format), bleibt mit -1 höchstens ein Eintrag, also nur ein Ziel. */
  for (const t of reihe.slice(reihe.findIndex((x) => x.id === id))) {
    const davor = grenzen.at(-1)?.bis ?? 0
    if (davor >= listenEnde) break
    grenzen.push({ id: t.id, von: davor + 1, bis: davor + (t.episodes ?? 0) })
  }
  return grenzen.at(-1)?.bis === listenEnde ? grenzen : []
}

/** Die letzte Nummer der Liste in der Zählung von `nummernNachTitel` (Wikipedia zählt ab der ersten Folge der Seite, die übrigen ab 1). */
const listenEnde = (liste: WikiListen[string]): number => {
  const nrn = liste.folgen.map((f) => f.nr)
  return Math.max(...nrn) - (liste.url ? 0 : Math.min(...nrn) - 1)
}

const senderSchluessel = (id: number, sender: string | undefined): string => `${id}|${(sender ?? '').toLowerCase()}`

/** Die Staffel jeder Sendung; ohne Nummer die der letzten nummerierten davor, am Anfang die der ersten danach (ganz ohne Nummer: überall `undefined`, also nur ein Ziel). */
function staffelJeSendung(nummern: (number | undefined)[], grenzen: StaffelGrenze[]): (StaffelGrenze | undefined)[] {
  const eigene = nummern.map((nr) => (nr === undefined ? undefined : grenzen.find((g) => nr >= g.von && nr <= g.bis)))
  let davor = eigene.find((g) => g)
  return eigene.map((g) => (davor = g ?? davor))
}

/** Teilt die Sendungen eines Titels bei einem Sender auf seine Staffeln auf; `undefined`, wenn es nichts zu teilen gibt oder die Zahlen es nicht hergeben. */
function teileGruppe<T extends TvSendung>(gruppe: T[], titel: Title, titles: Map<number, Title>, liste: WikiListen[string], belegt: ReadonlySet<string>): Map<T, T> | undefined {
  const nummern = nummernNachTitel(liste.folgen, !liste.url)
  const grenzen = staffelGrenzen(staffelReihe(titel, titles), titel.id, listenEnde(liste))
  if (!grenzen.length) return undefined
  const sortiert = gruppe.toSorted((a, b) => a.start.localeCompare(b.start))
  const nrn = lueckeSchliessen(sortiert.map((s) => ({ folge: s.folge, nr: s.folge ? nummerFuer(nummern, s.folge) : undefined })), liste).map((s) => s.nr)
  const staffeln = staffelJeSendung(nrn, grenzen)
  const ziele = [...new Set(staffeln)].filter((g) => g !== undefined)
  /* Je Staffel mindestens jede zweite Sendung mit Nummer, wie `genuegt` in `nummeriereGruppe`: sonst zählte der neue Termin wieder nur. */
  const genuegt = (g: StaffelGrenze): boolean => nrn.filter((nr, i) => staffeln[i] === g && nr !== undefined).length * 2 >= staffeln.filter((x) => x === g).length
  if (ziele.length < 2 || !ziele.every(genuegt) || ziele.some((g) => g.id !== titel.id && belegt.has(senderSchluessel(g.id, sortiert[0]!.sender)))) return undefined
  return new Map(
    sortiert.map((s, i) => {
      const g = staffeln[i]!
      const nr = nrn[i]
      return [s, { ...s, bleibt: true, titleId: g.id, nummernAus: titel.id, ...(nr !== undefined ? { staffelFolge: nr - g.von + 1 } : {}) }]
    }),
  )
}

/**
 * Hängt die Sendungen eines Laufs über die Staffelgrenze an ihre Staffel und gibt ihnen die Folge in Staffelzählung (`staffelFolge`). Alle anderen Sendungen bleiben unverändert,
 * auch schon geteilte (`bleibt`): ein zweiter Durchgang ändert nichts. Die Liste wird nur gelesen, wenn sie länger als der Titel ist.
 */
function sendungenJeStaffel<T extends TvSendung>(sendungen: T[], titles: Map<number, Title>, vorhanden: Release[], wiki: WikiListen): T[] {
  const gruppen = new Map<string, T[]>()
  for (const s of sendungen) {
    const k = senderSchluessel(s.titleId, s.sender)
    const gruppe = gruppen.get(k)
    if (gruppe) gruppe.push(s)
    else gruppen.set(k, [s])
  }
  const vonHand = new Set(vorhanden.filter((r) => r.platform === 'tv' && !r.tvLetzteSichtung).map((r) => senderSchluessel(r.titleId, r.sender)))
  const belegt = new Set(gruppen.keys())
  const ersatz = new Map<T, T>()
  for (const [schluessel, gruppe] of gruppen) {
    const titel = titles.get(gruppe[0]!.titleId)
    const liste = wiki[String(gruppe[0]!.titleId)]
    if (!titel?.episodes || !liste || liste.folgen.length <= titel.episodes || vonHand.has(schluessel) || gruppe.some((s) => s.bleibt)) continue
    for (const [alt, neu] of teileGruppe(gruppe, titel, titles, liste, belegt) ?? []) ersatz.set(alt, neu)
  }
  return ersatz.size ? sendungen.map((s) => ersatz.get(s) ?? s) : sendungen
}

/** Beide Schritte der Zuordnung: erst zum Titel, dessen Folgenliste den Folgentitel führt (`sendungNeuZuordnen`), dann zur Staffel. */
export function sendungenZuordnen<T extends TvSendung>(sendungen: T[], titles: Map<number, Title>, vorhanden: Release[], wiki: WikiListen): T[] {
  return sendungenJeStaffel(sendungNeuZuordnen(sendungen, titles, wiki) as T[], titles, vorhanden, wiki)
}
