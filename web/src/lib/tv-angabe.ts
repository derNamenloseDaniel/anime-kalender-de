/**
 * **Was die TV-Pille sagt: Folge, Tag und Uhrzeit, Premiere oder Wiederholung** (Daniel,
 * 19.09.2026: „im tv muss auch sagen welche folge an dem termin kommt + uhrzeit ist
 * wichtig").
 *
 * **Premiere oder Wiederholung entscheidet `shared/tv-signale.ts`** (28.09.2026): Dieselbe
 * Antwort braucht der Newsletter im Worker, der den Datensatz nicht hat. Hier bleibt, was nur
 * die Pille angeht — Text, laufende Sendung, Uhrzeit.
 */
import type { Release, ReleaseEvent, Title } from '@shared/types.ts'
import { expandEvents } from '@shared/logic.ts'
import { istPremiere } from '@shared/tv-signale.ts'
import { premiereBelegtTv } from '@shared/premiere.ts'
import { zeitMitMarke } from '@shared/zeit-text.ts'
import { folgeDesTermins, laufendeSendung, sendungZuTermin } from '@shared/laeuft-jetzt.ts'
import { begonnenOhneEnde, restBis, type TvTermin } from './tv-termin.ts'

export { istPremiere }

const TAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** Was die Pille zu einer laufenden Sendung sagt — Folge, Titel und wie weit sie ist. */
export interface TvLaeuft {
  /** „Fg. 1093 · Erneuter Albtraum – …", ohne das Wort „Läuft". */
  text: string
  /** 0 … 1, Anteil der verstrichenen Sendezeit laut Programm. */
  anteil: number
  /** Beginn und Ende laut Programm, „HH:MM". */
  seit: string
  bis: string
}

/** Was die TV-Karte zeigt. */
export interface TvAngabe {
  text: string
  premiere: boolean
  laeuft?: TvLaeuft
  /** Seite der Sendung im Programm. */
  programm?: string
  /** Der nächste Termin, sonst der heute begonnene; fehlt, wenn nur noch die laufende Sendung bekannt ist. */
  termin?: TvTermin
  /** Nur bei `tvVorbeiPillen`: `termin` ist der letzte, keiner steht mehr aus. */
  vorbei?: true
}

/** Minuten seit 1970 für eine Berliner Ortszeit „YYYY-MM-DDTHH:MM" — nur zum Vergleichen. */
const minuten = (lokal: string) => Date.parse(`${lokal}:00Z`) / 60_000

type Laufend = NonNullable<Release['sendungen']>[number]

/** Folge, Titel und Fortschritt der laufenden Sendung; `jetzt` als „YYYY-MM-DDTHH:MM". */
function laeuftAngabe(laufend: Laufend, nr: number | undefined, jetzt: string): TvLaeuft {
  return {
    text: [nr ? `Fg. ${nr}` : undefined, laufend.folge].filter(Boolean).join(' · '),
    anteil: Math.min(1, Math.max(0, (minuten(jetzt) - minuten(laufend.start)) / (minuten(laufend.ende) - minuten(laufend.start) || 1))),
    seit: laufend.start.slice(11, 16),
    bis: laufend.ende.slice(11, 16),
  }
}

/**
 * „Fg. 16 · heute 21:15" plus `premiere` — oder `undefined`, wenn es keinen Termin gibt.
 * „Premiere" ist ein eigenes Abzeichen an der Pille,
 * „Wiederholung" steht im Text.
 *
 * **Läuft eine Sendung, kommt `laeuft` dazu, und der Text nennt die nächste** (Daniel, 22.09.2026:
 * „es muss beides angezeigt werden, also was vorher dort stand + läuft gerade"). Beginn und Ende
 * stammen aus dem Programm (`release.sendungen`), nicht aus einer Rechnung: „anhand von
 * episodenlänge + sendestart nicht ausmachen wie lang es läuft wegen werbepause". One Piece am
 * 22.09.2026 lief 18:25–18:50 und 18:50–19:20 — eine feste Dauer hätte die zweite um 19:15 beendet.
 */
export function tvAngabe(
  release: Release,
  title: Title,
  releases: Release[],
  heute: string,
  jetztZeit: string,
): TvAngabe | undefined {
  if (release.platform !== 'tv') return undefined
  const termine = expandEvents(release)
  const jetzt = `${heute}T${jetztZeit}`
  const sendungen = release.sendungen ?? []
  const laufend = laufendeSendung(sendungen, heute, jetztZeit)
  /* Die Sendung zum Termin: gleicher Tag, gleiche Uhrzeit — daher kommen Folgentitel und Nummer. */
  const sendungZu = (e: ReleaseEvent) => sendungZuTermin(sendungen, e)
  const nummer = (e: ReleaseEvent) => folgeDesTermins(e, sendungZu(e))
  const kommend = termine.find((e) => e.date > heute || (e.date === heute && (e.time ?? '99') > jetztZeit))
  /*
    **Ohne kommenden Termin gibt es nichts zu sagen**: der letzte Termin beantwortet die Frage „wo
    kann ich das sehen" nicht. Die Pille entfällt damit ganz — der Aufrufer zeigt einen TV-Weg nur,
    solange `tvAngabe` etwas liefert. Ausnahme: heute begonnen, und keine Quelle nennt das Ende.
  */
  const begonnen = kommend || laufend ? undefined : begonnenOhneEnde(termine, sendungen, heute, jetztZeit)
  const e: ReleaseEvent | undefined = kommend ?? begonnen
  if (!e && !laufend) return undefined
  const laufEvent = laufend && termine.find((x) => `${x.date}T${x.time ?? ''}` === laufend.start)
  /* Premiere gilt der Folge, von der die Pille zuerst spricht — der laufenden, sonst der nächsten. */
  const bezug = laufEvent || e
  const aussage =
    bezug?.episode && !bezug.sichtung
      ? istPremiere(bezug.episode, bezug.date, title, releases, release.ersteDeutsch, bezug.time, premiereBelegtTv(release))
      : undefined
  const premiere = aussage === true
  let text = ''
  let termin: TvTermin | undefined
  if (e) {
    const tag =
      e.date === heute
        ? 'heute'
        : Date.parse(e.date) - Date.parse(heute) < 6.5 * 864e5
          ? `${TAG[new Date(`${e.date}T12:00:00Z`).getUTCDay()]!} ${e.date.slice(8, 10)}.${e.date.slice(5, 7)}.`
          : `${e.date.slice(8, 10)}.${e.date.slice(5, 7)}.`
    const nr = nummer(e)
    const zeit = zeitMitMarke(e, '≈ ')
    const folge = nr ? `Fg. ${nr}` : undefined
    /* Ohne laufende Sendung trägt die Zeile „Wiederholung" und den Folgentitel der nächsten. */
    const dazu = laufend ? [] : [aussage === false ? 'Wiederholung' : undefined, sendungZu(e)?.folge]
    const reihe = (...teile: (string | undefined)[]) => teile.filter(Boolean).join(' · ')
    text = (laufend ? 'Nächste: ' : '') + reihe(folge, [tag, zeit].filter(Boolean).join(' '), ...dazu)
    termin = { date: e.date, zeit, was: reihe(folge, ...dazu), rest: restBis(e, heute, jetztZeit), ...(begonnen ? { begonnen: true } : {}) }
  }
  /* Die Quelle führt ins Programm, zur laufenden Sendung, sonst zur nächsten (22.09.2026). */
  const programm = (laufend ?? (kommend && sendungZu(kommend)))?.url
  const angabe: TvAngabe = { text, premiere, ...(programm ? { programm } : {}), ...(termin ? { termin } : {}) }
  if (!laufend) return angabe
  const nr = laufend.nr ?? (laufEvent ? nummer(laufEvent) : undefined)
  return { ...angabe, laeuft: laeuftAngabe(laufend, nr, jetzt) }
}

/**
 * **Ist dieser Kalendertermin eine TV-Premiere?** (22.09.2026) — dieselbe Frage, die der
 * TV-Schalter stellt („ausgeschaltet bleiben Premieren sichtbar") und die das Fähnchen an der
 * Kachel beantwortet. Eine Sichtung ohne Folgennummer ist nie eine.
 */
export function tvPremiere(e: ReleaseEvent, data: PremiereDaten): boolean {
  if (e.platform !== 'tv' || !e.episode || e.sichtung) return false
  let merker = PREMIERE_MERKER.get(data.titleById)
  if (!merker) PREMIERE_MERKER.set(data.titleById, (merker = new Map()))
  const schluessel = `${e.id}|${e.date}|${e.time ?? ''}|${e.episode}`
  let antwort = merker.get(schluessel)
  if (antwort === undefined) merker.set(schluessel, (antwort = rechnePremiere(e, e.episode, data)))
  return antwort
}

type PremiereDaten = { titleById: Map<number, Title>; releasesByTitle: Map<number, Release[]>; releaseBySlug: Map<string, Release> }

/** Antworten je Datensatz (Schlüssel `titleById` wechselt mit dem Datensatz): die Frage ist teuer (`expandEvents` je Release) und käme bei jedem Zeichnen neu. */
const PREMIERE_MERKER = new WeakMap<object, Map<string, boolean>>()

/** Die Termine eines Release ändern sich nicht; ohne Merker zerlegt jede Premiere-Frage alle TV-Releases des Titels neu. */
const TERMINE_MERKER = new WeakMap<Release, ReleaseEvent[]>()
function termineMerken(r: Release): ReleaseEvent[] {
  let termine = TERMINE_MERKER.get(r)
  if (!termine) TERMINE_MERKER.set(r, (termine = expandEvents(r)))
  return termine
}

function rechnePremiere(e: ReleaseEvent, folge: number, data: PremiereDaten): boolean {
  const titel = data.titleById.get(e.titleId)
  const release = data.releaseBySlug.get(e.releaseSlug)
  return Boolean(
    titel &&
      istPremiere(
        folge,
        e.date,
        titel,
        data.releasesByTitle.get(e.titleId) ?? [],
        release?.ersteDeutsch,
        e.time,
        premiereBelegtTv(release),
        termineMerken,
      ),
  )
}
