/**
 * **Zeigt der Kalender, was das Fernsehprogramm sagt?** (28.12.2026: One Piece stand ohne Uhrzeit da, Black Clover fünf Minuten daneben, die zweite
 * Folge von Akame ga Kill! zur Zeit der ersten; die richtigen Zeiten lagen in `data/tv-programm.json`.)
 *
 * Gehalten wird jede kommende Sendung des TV-Guides und der Programmseiten gegen den Termin desselben Titels beim selben Sender am selben Tag. Der Guide
 * nennt keine Wiederholungen: Fehlt dort der Termin, fehlt er im Kalender. Die Programmseiten nennen auch die Nachtwiederholung, die der Kalender
 * auslässt; aus ihnen wird darum nur eine abweichende oder fehlende Uhrzeit gemeldet. Reine Funktion; Lauf: `check-tv-zeiten-bestand.ts`.
 */
import type { ReleaseEvent } from '../../shared/types.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'

/** So nah beieinander meinen Guide und Programmseite denselben Sendeplatz; dann gilt jede der beiden Uhrzeiten. */
const GLEICH_MINUTEN = 10
/** So nah gehört ein Termin zu einer Sendung der Programmseite; weiter weg ist es eine andere Sendung des Tages. */
const NAH_MINUTEN = 45

export interface TvZeitFund {
  art: 'fehlt' | 'ohne Uhrzeit' | 'andere Uhrzeit'
  /** Eine Zeile für das Protokoll. */
  text: string
}

const schluessel = (titleId: number, sender: string | undefined, tag: string): string => `${titleId}|${(sender ?? '').toLowerCase()}|${tag}`
const minuten = (uhr: string): number => Number(uhr.slice(0, 2)) * 60 + Number(uhr.slice(3, 5))
const abstand = (a: string, b: string): number => Math.abs(minuten(a) - minuten(b))
const tagVon = (s: TvSendung): string => s.start.slice(0, 10)
const zeitVon = (s: TvSendung): string => s.start.slice(11, 16)

function jeTag<T>(liste: T[], schluesselVon: (x: T) => string): Map<string, T[]> {
  const je = new Map<string, T[]>()
  for (const x of liste) {
    const k = schluesselVon(x)
    const da = je.get(k)
    if (da) da.push(x)
    else je.set(k, [x])
  }
  return je
}

/** Der Fund zu einem Termin, dessen Uhrzeit keine der erlaubten ist. */
function zeitFund(s: TvSendung, termin: ReleaseEvent, erlaubt: string[]): TvZeitFund | undefined {
  if (termin.time && erlaubt.includes(termin.time)) return undefined
  const was = `${termin.name}${termin.episode && !termin.sichtung ? ` Folge ${termin.episode}` : ''} (${s.sender} ${tagVon(s)})`
  return termin.time
    ? { art: 'andere Uhrzeit', text: `${was}: Kalender ${termin.time}, Programm ${zeitVon(s)}` }
    : { art: 'ohne Uhrzeit', text: `${was}: Programm ${zeitVon(s)}` }
}

/** Die Abweichungen ab `heute`, jede einmal. `guide` trägt die Folgennummer in `staffelFolge`, wo sie unserer Zählung entspricht. */
export function tvZeitFunde(guide: TvSendung[], programm: TvSendung[], events: ReleaseEvent[], heute: string): TvZeitFund[] {
  const termine = jeTag(events.filter((e) => e.platform === 'tv' && e.date >= heute), (e) => schluessel(e.titleId, e.sender, e.date))
  const von = (s: TvSendung): string => schluessel(s.titleId, s.sender, tagVon(s))
  const kommend = (liste: TvSendung[]): TvSendung[] => liste.filter((s) => tagVon(s) >= heute)
  const seiten = jeTag(kommend(programm), von)
  const guides = jeTag(kommend(guide), von)
  const funde: TvZeitFund[] = []
  for (const [k, liste] of guides) {
    for (const s of liste) {
      const amTag = termine.get(k) ?? []
      const passend = s.staffelFolge === undefined || amTag.every((e) => e.sichtung || !e.episode) ? naechster(amTag, zeitVon(s)) : amTag.find((e) => e.episode === s.staffelFolge)
      if (!passend) {
        funde.push({ art: 'fehlt', text: `${s.titel}${s.staffelFolge ? ` Folge ${s.staffelFolge}` : ''} (${s.sender} ${tagVon(s)} ${zeitVon(s)})` })
        continue
      }
      const erlaubt = [zeitVon(s), ...(seiten.get(k) ?? []).map(zeitVon).filter((z) => abstand(z, zeitVon(s)) <= GLEICH_MINUTEN)]
      const fund = zeitFund(s, passend, erlaubt)
      if (fund) funde.push(fund)
    }
  }
  for (const [k, liste] of seiten) {
    for (const s of liste) {
      if ((guides.get(k) ?? []).some((g) => abstand(zeitVon(g), zeitVon(s)) <= GLEICH_MINUTEN)) continue
      const passend = naechster(termine.get(k) ?? [], zeitVon(s))
      const fund = passend && (!passend.time || abstand(passend.time, zeitVon(s)) <= NAH_MINUTEN) ? zeitFund(s, passend, liste.map(zeitVon)) : undefined
      if (fund) funde.push(fund)
    }
  }
  return funde
}

/** Der Termin mit der nächsten Uhrzeit; einer ohne Uhrzeit zuerst, denn ihm fehlt genau diese. */
function naechster(termine: ReleaseEvent[], zeit: string): ReleaseEvent | undefined {
  const weit = (e: ReleaseEvent): number => (e.time ? abstand(e.time, zeit) : -1)
  return [...termine].sort((a, b) => weit(a) - weit(b))[0]
}
