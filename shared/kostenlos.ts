/**
 * **Wie viel von einem Titel kostenlos zu sehen ist**.
 *
 * **Das Etikett gehört auf die Karten nicht** — „kostenlos nur als Filter, kein Etikett auf Karten
 * oder in der Datenbank" (derselbe Durchgang, 19.09.2026; so steht es in `web/src/lib/filters.ts`).
 * Gebraucht wird die Rechnung an zwei Stellen: im Filter und — seit dem 29.09.2026 — im **Bau**,
 * der damit einen Termin als „heute kostenlos schaubar" kennzeichnen kann (Newsletter-Abzeichen).
 * Deshalb liegt sie hier und nicht mehr unter `web/`; sie rechnet mit der Berliner Uhr aus
 * `shared/time.ts`.
 *
 * Gezählt wird je kostenlosem Weg (`zugang: 'kostenlos'`):
 * - TOGGO: die Folgen, deren Fenster **jetzt** offen ist (`toggo`-Blöcke);
 * - ein einzelnes Video (YouTube `watch?v=` ohne Liste, `nurFolge`): eine Folge;
 * - Folgenbereiche mit deutscher Fassung (`dubRanges`): ihre Folgen;
 * - sonst: unbekannt — es gibt den Weg, aber keine Zahl.
 *
 * **Gezählt werden die Folgen, nicht die Wege**. Bis dahin galt der größte Weg allein — aus Sorge, zwei Wege
 * könnten dieselbe Folge zeigen und die Summe „alle" behaupten. Die Sorge löst die Vereinigung
 * sauber: Wo wir Nummern kennen (TOGGO-Fenster, `nurFolge`, `dubRanges`), zählt jede Folge genau
 * einmal, auch wenn zwei Anbieter sie führen. Nur ein Einzelvideo ohne Nummer zählt blind als eine
 * Folge — dort ist die Nummer unbekannt, aber die Menge ist es nicht.
 */
import { anbieterName, type PlatformId, type StreamLink, type WatchLink } from './types.ts'
import { nowHhMm, todayIso } from './time.ts'
import { fensterOffen } from './toggo-fenster.ts'

export type Kostenlos = { frei?: number; unbekannt: boolean }

const einVideo = (url: string) => /youtube\.com\/watch\?/.test(url) && !/[?&]list=/.test(url)

/** Jetzt als „YYYY-MM-DDTHH:MM" in Berliner Ortszeit — dieselbe Form wie im Datensatz. */
export function jetztBerlin(): string {
  return `${todayIso()}T${nowHhMm()}`
}

/**
 * Die offenen TOGGO-Folgen. TOGGO zählt je Staffel ab 1: Über mehrere Staffeln trägt jede Folge einen eigenen Schlüssel
 * (Staffel × 1.000.000 + Folge), sonst fielen Staffel 1–3 von Horizonte auf 47 Folgen zusammen (Daniel, 22.11.2026).
 * Bei nur einer Staffel bleibt die Nummer, damit sie mit `dubRanges` anderer freier Wege zusammenfällt (Daima).
 */
export function toggoFolgen(bloecke: NonNullable<WatchLink['toggo']>, jetzt: string): number[] {
  const mehrere = new Set(bloecke.map((b) => b.staffel)).size > 1
  return bloecke
    .filter((b) => b.ab <= jetzt && jetzt < b.ende)
    .flatMap((b) => Array.from({ length: b.bis - b.von + 1 }, (_, i) => (mehrere ? b.staffel * 1_000_000 : 0) + b.von + i))
}

/** Die Folgennummern eines Weges — `'eine'`, wenn es genau eine ist, deren Nummer wir nicht kennen. */
function folgenFuer(w: Partial<WatchLink & StreamLink>, jetzt: string): number[] | 'eine' | undefined {
  if (w.toggo) return toggoFolgen(w.toggo, jetzt)
  /* Kachel-Form von `toggo`: nur Ja/Nein, ohne Folgennummern (die Zahl ist dort unbekannt, der Filter fragt nur nach „irgendeine“). */
  if (w.toggoOffen) return fensterOffen(w.toggoOffen, jetzt) ? 'eine' : []
  if (w.nurFolge != null) return [w.nurFolge]
  const deutsch = (w.dubRanges ?? []).filter((r) => r.dub)
  if (deutsch.length) return deutsch.flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i))
  if (einVideo(w.url ?? '')) return 'eine'
  return undefined
}

type FreierTitel = { streams?: StreamLink[]; watchLinks?: WatchLink[] }

/** Die kostenlosen Wege eines Titels: Stream-Verweise mit `zugang: 'kostenlos'` und freie Streams, die nicht ausdrücklich ohne Deutsch sind. */
function kostenloseWege(title: FreierTitel): Partial<WatchLink & StreamLink>[] {
  return [
    ...(title.watchLinks ?? []).filter((w) => w.kind === 'stream' && w.zugang === 'kostenlos'),
    ...(title.streams ?? []).filter((s) => s.zugang === 'kostenlos' && s.dub !== false),
  ]
}

/** `undefined`, wenn es keinen kostenlosen Weg gibt — oder nur TOGGO mit gerade geschlossenem Fenster. Die Uhr liest nur, wer einen hat: Der Filter fragt für jeden Titel. */
export function kostenloseFolgen(title: FreierTitel, zeitpunkt?: string): Kostenlos | undefined {
  const wege = kostenloseWege(title)
  if (!wege.length) return undefined
  const jetzt = zeitpunkt ?? jetztBerlin()
  const nummern = new Set<number>()
  let ohneNummer = 0
  let unbekannt = false
  for (const w of wege) {
    const f = folgenFuer(w, jetzt)
    if (f === undefined) unbekannt = true
    else if (f === 'eine') ohneNummer++
    else for (const n of f) nummern.add(n)
  }
  const frei = nummern.size + ohneNummer
  return frei || unbekannt ? { ...(frei ? { frei } : {}), unbekannt } : undefined
}

type FreierTermin = { platform: PlatformId; sender?: string; episode?: number; staffelFolge?: [number, number] }

/** Liegt die Folge des Termins in den Folgen des Weges? TOGGO mit mehreren Staffeln zählt Staffel × 1.000.000 + Folge (`toggoFolgen`). */
function folgeFrei(folgen: number[] | 'eine', ev: FreierTermin): boolean {
  if (folgen === 'eine') return ev.episode == null
  if (ev.episode == null) return false
  const sf = ev.staffelFolge
  return folgen.includes(ev.episode) || (sf != null && folgen.includes(sf[0] * 1_000_000 + sf[1]))
}

/**
 * **Ist dieser Termin kostenlos zu sehen?** (Prüfer-Auflage PR 6371, Dirigent 09.12.2026)
 *
 * Nur, wenn ein freier Weg **desselben Anbieters** die **Folge des Termins** abdeckt. Die Akibapass-Vorschau
 * von Banana Fish (nur Folge 1) macht den Netflix-Termin nicht frei, und Folge 2 nicht. Ein freier Weg ohne
 * Folgenangabe deckt alle Folgen seines Anbieters; ein Einzelvideo ohne Nummer nur einen Termin ohne Nummer.
 */
export function terminKostenlos(title: FreierTitel, ev: FreierTermin, jetzt = jetztBerlin()): boolean {
  const anbieter = anbieterName(ev.platform, ev.sender).toLowerCase()
  for (const w of kostenloseWege(title)) {
    const name = w.name ?? (w.platform ? anbieterName(w.platform) : '')
    if (name.toLowerCase() !== anbieter) continue
    const f = folgenFuer(w, jetzt)
    if (f === undefined || folgeFrei(f, ev)) return true
  }
  return false
}

/**
 * Das Etikett: „kostenlos", wenn die freien Folgen alle deutschen abdecken, sonst
 * „teilweise kostenlos" — und „auch kostenlos", wenn wir die freien nicht zählen können.
 */
export function kostenlosEtikett(k: Kostenlos | undefined, deutsch: number | undefined): 'ganz' | 'teil' | 'auch' | undefined {
  if (!k) return undefined
  if (k.frei && deutsch && k.frei >= deutsch) return 'ganz'
  /* Ein Weg ohne Zahl könnte den Rest abdecken — dann kein „teilweise". */
  if (k.frei && deutsch && !k.unbekannt) return 'teil'
  return 'auch'
}
