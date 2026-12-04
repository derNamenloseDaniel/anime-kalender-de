import { log } from '../lib/util.ts'
import { expandEvents } from '../../shared/logic.ts'
import { type FolgenFenster, type Title, type Release } from '../../shared/types.ts'

/*
  **Joyn: Abruffenster je Folge aus den ProSieben-MAXX-Terminen** (22.09.2026).

  Joyn selbst lesen wir nicht (Impressum: TDM-Vorbehalt nach § 44b). Gemessen an der
  Dragon-Ball-Super-Seite (Folgen 108–127, docs/wissen/quellen.md): Eine Folge ist mit dem Sendeende
  auf ProSieben MAXX online und fällt heraus, wenn die Folge 20 Nummern später zu Ende gesendet
  ist, spätestens am 29. Tag nach der Ausstrahlung um 23:59. Daraus und aus den tv.de-Sichtungen
  (`releasesAusTvProgramm`, Nummern über die Wikipedia-Liste) entstehen die Fenster.

  **Eine Erstsichtung zwischen 0 und 5 Uhr ist kein Start.** Unser tv.de-Verlauf beginnt am
  19.09.2026; Folge 116–125 sahen wir zuerst im Nachtblock am 20.09., Joyn nennt für 116 aber den
  14.09. — die Nacht wiederholt. Solche Folgen bleiben ohne Fenster (die Pille zählt dann zu
  wenig, nie zu viel). Gemessen nur an ProSieben MAXX; andere Sender der Gruppe erst nach Messung.
*/
/** Folge → Sendetag: die Sichtungen, bei einem belegten Sendeplan (`sendeplanBelegt`) zusätzlich dessen Folgentage (Yaiba, 26.11.2026). */
export function tageAusPlan(r: Release): Record<number, string> {
  const tage: Record<number, string> = { ...r.schedule.observed }
  if (!r.schedule.sendeplanBelegt) return tage
  for (const e of expandEvents(r)) if (e.episode && !e.estimated) tage[e.episode] ??= e.date
  return tage
}

/**
 * Frist einer Joyn-Folge in Tagen nach der Ausstrahlung (Ende 23:59). Gemessen bei ProSieben MAXX: Dragon Ball Super 16 von 16 (22.09.2026),
 * Yaiba (Joyn-Seite, Daniel 01.12.2026): Folgen 1–4 „Noch 3/4/7/… Tage“ = Sendetag + 29; bestätigt 04.12.2026 (Daniel): Folge 1 (05.11.) „Noch bis 23:59“, 2 (06.11.) „Noch 1 Tag“,
 * 3 (09.11.) „Noch 4 Tage“, 4 (10.11.) „Noch 5 Tage“. Andere Sender der Gruppe ungemessen.
 */
export const JOYN_FRIST_TAGE = 29

const SENDER = new Set(['prosieben maxx'])

const plusTage = (tag: string, n: number) => new Date(Date.parse(tag + 'T12:00:00Z') + n * 86_400_000).toISOString().slice(0, 10)
const plusMinuten = (ab: string, n: number) => new Date(Date.parse(ab + ':00Z') + n * 60_000).toISOString().slice(0, 16)

/** Folge → Sendebeginn („YYYY-MM-DDTHH:MM“); Erstsichtungen vor 05:00 zählen nicht als Start. */
function startJeFolge(r: Release, beobachtet: Record<number, string>): Map<number, string> {
  const start = new Map<number, string>()
  for (const [nr, tag] of Object.entries(beobachtet)) {
    const z = r.schedule.zeiten?.[Number(nr)] ?? r.schedule.time
    if (!z || Number(z.slice(0, 2)) < 5) continue
    start.set(Number(nr), `${tag}T${z}`)
  }
  return start
}

/** Die Fenster der gesichteten Folgen: Beginn mit dem Sendeende, Ende mit dem Sendeende der Folge +20, spätestens am Tag 29. */
export function fensterDerSichtungen(start: Map<number, string>): FolgenFenster[] {
  const fenster: FolgenFenster[] = []
  const letzte = Math.max(...start.keys())
  for (const [nr, ab] of [...start].sort((a, b) => a[0] - b[0])) {
    const frist = `${plusTage(ab.slice(0, 10), JOYN_FRIST_TAGE)}T23:59`
    /* Nachfolger +20 gesendet: Ende mit dessen Sendeende (gemessen: je 25 Minuten nach Beginn). */
    const nachfolger = start.get(nr + 20)
    const ende = nachfolger && plusMinuten(nachfolger, 25) < frist ? plusMinuten(nachfolger, 25) : frist
    /*
      **Lücke in der Reihe** (04.12.2026, Teilzuordnung): Fehlt Folge +20, wir sahen aber eine noch spätere, lief +20 zwischendurch
      (unzugeordnet oder nachts) — das Ende ist dann nur die obere Grenze (Tag 29) und das Fenster „geschätzt“ (kein Ablaufhinweis, „≈“).
    */
    const luecke = !nachfolger && letzte > nr + 20
    /*
      Abrufbar ab dem **Sendeende**, nicht dem Sendebeginn: Joyns `airdate` ist der TV-Termin.
      Gemessen 22.09.2026 (Daniel): 128 lief 17:05–17:30, fehlte um 17:25 und 17:28, war um 17:31 da.
    */
    fenster.push({ nr, ab: plusMinuten(ab, 25), ende, ...(luecke ? { geschaetzt: true as const } : {}) })
  }
  return fenster
}

/**
 * Fenster mehrerer Termine desselben Joyn-Wegs vereinen (ein Titel kann beim selben Sender mehrere Termine haben, One Piece 04.12.2026):
 * je Folge zählt ein sicheres vor einem geschätzten, sonst das frühere `ab`. Der spätere Termin überschreibt den früheren nicht.
 */
export function vereineFenster(bisher: FolgenFenster[] | undefined, neu: FolgenFenster[]): FolgenFenster[] {
  const jeNr = new Map((bisher ?? []).map((f) => [f.nr, f]))
  for (const f of neu) {
    const alt = jeNr.get(f.nr)
    const besser = !alt || (!!alt.geschaetzt && !f.geschaetzt) || (!!alt.geschaetzt === !!f.geschaetzt && f.ab < alt.ab)
    if (besser) jeNr.set(f.nr, f)
  }
  return [...jeNr.values()].sort((a, b) => a.nr - b.nr)
}

export function setzeJoynFenster(allTitles: Title[], releases: Release[]): void {
  const titelNachId = new Map(allTitles.map((t) => [t.id, t]))
  let joynFenster = 0
  for (const r of releases) {
    if (r.platform !== 'tv' || !r.folgenBelegt || !SENDER.has((r.sender ?? '').toLowerCase())) continue
    const t = titelNachId.get(r.titleId)
    const joyn = (t?.streams ?? []).find((s) => s.platform === 'joyn')
    const beobachtet = tageAusPlan(r)
    if (!joyn || !Object.keys(beobachtet).length) continue
    const start = startJeFolge(r, beobachtet)
    const fenster = fensterDerSichtungen(start)
    /*
      **Die 19 Folgen vor der ersten sicheren Sichtung** (Daniel, 22.09.2026: „die Folgen in der pill
      sind falsch" — „≈ Fg. 126–129", bei Joyn standen 110–129). Joyn hält die letzten 20 Folgen
      (bestätigt 22.09. 17:30: 108 fiel mit dem Sendeende von 128). Premieren laufen in
      Nummernfolge, also sind die 19 davor schon ausgestrahlt — wann genau, wissen wir nicht, wenn
      es vor unserem tv.de-Verlauf lag. Beginn ist dann „vor der ersten sicheren Sichtung", Ende
      das Sendeende von Folge +20, sonst höchstens 29 Tage nach der ersten sicheren Sichtung
      (obere Grenze; die Pille schreibt ohnehin „≈").
    */
    const erste = Math.min(...start.keys())
    const ersteAb = start.get(erste)
    if (ersteAb) {
      const obergrenze = `${plusTage(ersteAb.slice(0, 10), JOYN_FRIST_TAGE)}T23:59`
      const davor = `${plusTage(ersteAb.slice(0, 10), -1)}T00:00`
      for (let nr = Math.max(1, erste - 19); nr < erste; nr++) {
        const nachfolger = start.get(nr + 20)
        const ende = nachfolger && plusMinuten(nachfolger, 25) < obergrenze ? plusMinuten(nachfolger, 25) : obergrenze
        fenster.push({ nr, ab: davor, ende, geschaetzt: true })
      }
      fenster.sort((a, b) => a.nr - b.nr)
    }
    if (!fenster.length) continue
    if (!joyn.fenster) joynFenster++
    joyn.fenster = vereineFenster(joyn.fenster, fenster)
  }
  if (joynFenster) log(`${joynFenster} Joyn-Weg(e) mit Abruffenstern aus dem ProSieben-MAXX-Programm`)
}
