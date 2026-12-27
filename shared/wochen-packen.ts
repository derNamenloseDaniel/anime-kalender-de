import type { Release, ReleaseEvent } from './types.ts'
import type { WochenDatei } from './wochen-datei.ts'
import { addDays } from './time.ts'

/**
 * **Packform der Kachel-Datei** (`woche-kacheln.json`): verlustfrei kleiner, die App packt beim Laden wieder aus (`entpackeKachel`).
 * Gemessen am Bestand vom 07.11.2026 (gzip): Termine ohne die Felder, die ihr Release schon trägt, 22,1 → 19,2 KB; am 27.12.2026
 * Folgenreihen (`observed`, `zeiten`, `ersteDeutsch`) als Ketten statt Läufen 15,4 → 13,3 KB. Der Bau prüft jedes Mal, dass Auspacken die Kachel-Datei Wert für Wert zurückgibt.
 *
 * Termin: Felder, die dem Release gleichen (`VOM_RELEASE`), entfallen; fehlt eines im Termin, das das Release trägt, steht `null`.
 * `id` entfällt, wenn sie `<releaseSlug>@<date>` ist, und steht als `#`, wenn sie `<releaseSlug>@<date>#<episode>` ist.
 * `releaseSlug` wird zur Stelle `r` in der Release-Liste. Folgenreihen: aufeinanderfolgende Folgen stehen unter der ersten Nummer als Kette,
 * je Folge ein Zeichen zur Basis 36: Daten `2026-10-03~0101` (Abstand zur Vorfolge in Tagen), Uhrzeiten `18:25,18:50~0101` (Stelle in der Liste davor).
 * Gelesen wird auch die Form bis 27.12.2026 (Schlüssel `a-b`, Wert `2026-10-03+7` bzw. `16:05`): Ein Deploy vor dem nächsten Bestandsbau liefert sie noch aus.
 */
export const VOM_RELEASE = ['name', 'titleId', 'platform', 'releaseType', 'sender'] as const

type Roh = Record<string, unknown>
const TAG = /^(\d{4}-\d\d-\d\d)(?:\+(\d+))?$/

const tage = (von: string, bis: string): number => Math.round((Date.parse(bis) - Date.parse(von)) / 86400000)

const UHRZEIT = /^\d\d:\d\d$/
const KETTE = /^([^~]+)~([0-9a-z]+)$/
const BASIS = 36

/** Folgen der Reihe in Zahlenfolge; `null`, wenn ein Schlüssel keine Zahl ist (dann bleibt die Reihe, wie sie ist). */
const folgenDer = (reihe: Record<string, string>): number[] | null => {
  const nummern = Object.keys(reihe)
  return nummern.every((k) => /^\d+$/.test(k)) ? nummern.map(Number).sort((a, b) => a - b) : null
}

/** Daten als Kette: Eine Lücke in den Nummern, ein Rückschritt oder ein Abstand ab 36 Tagen beginnt eine neue. */
function packeTage(reihe: Record<string, string>): Record<string, string> {
  const folgen = folgenDer(reihe)
  if (!folgen) return reihe
  const aus: Record<string, string> = {}
  for (let i = 0; i < folgen.length; i++) {
    const erste = folgen[i]!
    let kette = ''
    for (; folgen[i + 1] === folgen[i]! + 1; i++) {
      const abstand = abstandTage(reihe[folgen[i]!]!, reihe[folgen[i + 1]!]!)
      if (abstand === null) break
      kette += abstand.toString(BASIS)
    }
    aus[erste] = kette ? `${reihe[erste]}~${kette}` : reihe[erste]!
  }
  return aus
}

/** Uhrzeiten als Kette: Eine Lücke in den Nummern, ein Wert anderer Form oder die 37. verschiedene Uhrzeit beginnt eine neue. */
function packeZeiten(reihe: Record<string, string>): Record<string, string> {
  const folgen = folgenDer(reihe)
  if (!folgen) return reihe
  const aus: Record<string, string> = {}
  for (let i = 0; i < folgen.length; i++) {
    const erste = folgen[i]!
    const arten = [reihe[erste]!]
    let kette = '0'
    for (; UHRZEIT.test(arten[0]!) && folgen[i + 1] === folgen[i]! + 1; i++) {
      const wert = reihe[folgen[i + 1]!]!
      if (!UHRZEIT.test(wert) || (!arten.includes(wert) && arten.push(wert) > BASIS && arten.pop())) break
      kette += arten.indexOf(wert).toString(BASIS)
    }
    aus[erste] = kette.length > 1 ? `${arten.join()}~${kette}` : reihe[erste]!
  }
  return aus
}

/** Schreibt die Folgen einer Kette ab Nummer `erste` nach `aus`. */
function entpackeKette(aus: Record<string, string>, erste: number, anfang: string, kette: string): void {
  const stellen = [...kette].map((z) => parseInt(z, BASIS))
  if (!TAG.test(anfang)) {
    const arten = anfang.split(',')
    return stellen.forEach((s, i) => void (aus[erste + i] = arten[s]!))
  }
  aus[erste] = anfang
  stellen.forEach((tage, i) => void (aus[erste + i + 1] = addDays(aus[erste + i]!, tage)))
}

function entpackeFolgen(reihe: Record<string, string>): Record<string, string> {
  const aus: Record<string, string> = {}
  for (const [schluessel, wert] of Object.entries(reihe)) {
    const lauf = /^(\d+)-(\d+)$/.exec(schluessel)
    const kette = KETTE.exec(wert)
    if (kette) {
      entpackeKette(aus, Number(schluessel), kette[1]!, kette[2]!)
      continue
    }
    if (!lauf) {
      aus[schluessel] = wert
      continue
    }
    const [, von, bis] = lauf
    const tag = TAG.exec(wert)
    for (let n = Number(von); n <= Number(bis); n++) aus[n] = tag && tag[2] ? addDays(tag[1]!, (n - Number(von)) * Number(tag[2])) : wert
  }
  return aus
}

const abstandTage = (a: string, b: string): number | null => {
  const abstand = a.length === 10 && b.length === 10 && TAG.test(a) && TAG.test(b) ? tage(a, b) : -1
  return abstand >= 0 && abstand < BASIS ? abstand : null
}

function packeRelease(release: Release): Release {
  const aus = { ...release }
  if (release.ersteDeutsch) aus.ersteDeutsch = packeTage(release.ersteDeutsch)
  const s = release.schedule
  if (!s || (!s.observed && !s.zeiten)) return aus
  aus.schedule = { ...s }
  if (s.observed) aus.schedule.observed = packeTage(s.observed)
  if (s.zeiten) aus.schedule.zeiten = packeZeiten(s.zeiten)
  return aus
}

/** Ändert das Release an Ort und Stelle: ein Kopieren (`{ ...release }`) läse jedes Feld, und die Lesepfad-Messung (`tools/kachel-felder-messen.mjs`) hielte es für gelesen. */
function entpackeRelease(release: Release): void {
  const s = release.schedule
  if (s?.observed) s.observed = entpackeFolgen(s.observed)
  if (s?.zeiten) s.zeiten = entpackeFolgen(s.zeiten)
  if (release.ersteDeutsch) release.ersteDeutsch = entpackeFolgen(release.ersteDeutsch)
}

function packeTermin(e: ReleaseEvent, releases: Release[]): Roh {
  const stelle = releases.findIndex((r) => r.slug === e.releaseSlug)
  const aus: Roh = { ...e }
  const plain = `${e.releaseSlug}@${e.date}`
  if (e.id === plain) delete aus.id
  else if (e.episode !== undefined && e.id === `${plain}#${e.episode}`) aus.id = '#'
  if (stelle < 0) return aus
  const release = releases[stelle] as unknown as Roh
  for (const f of VOM_RELEASE) {
    if (aus[f] === undefined) {
      if (release[f] !== undefined) aus[f] = null
    } else if (aus[f] === release[f]) delete aus[f]
  }
  delete aus.releaseSlug
  aus.r = stelle
  return aus
}

function entpackeTermin(p: Roh, releases: Release[]): ReleaseEvent {
  const { r, ...rest } = p
  const release = typeof r === 'number' ? (releases[r] as unknown as Roh) : undefined
  const slug = release ? (release.slug as string) : (rest.releaseSlug as string)
  const e: Roh = { ...rest, releaseSlug: slug }
  for (const f of VOM_RELEASE) {
    if (e[f] === null) delete e[f]
    else if (e[f] === undefined && release?.[f] !== undefined) e[f] = release[f]
  }
  const plain = `${slug}@${e.date}`
  if (e.id === undefined) e.id = plain
  else if (e.id === '#') e.id = `${plain}#${e.episode}`
  return e as unknown as ReleaseEvent
}

/** Die Kachel-Datei in Packform (Titel bleiben, wie sie sind). */
export function packeKachel(kachel: WochenDatei): WochenDatei {
  return { ...kachel, releases: kachel.releases.map(packeRelease), events: kachel.events.map((e) => packeTermin(e, kachel.releases) as unknown as ReleaseEvent) }
}

/** Gegenstück zu `packeKachel`; eine ungepackte Datei kommt unverändert heraus. Die Releases der übergebenen Datei werden dabei selbst ausgepackt. */
export function entpackeKachel(gepackt: WochenDatei): WochenDatei {
  const events = gepackt.events.map((p) => entpackeTermin(p as unknown as Roh, gepackt.releases))
  gepackt.releases.forEach(entpackeRelease)
  return { ...gepackt, events }
}
