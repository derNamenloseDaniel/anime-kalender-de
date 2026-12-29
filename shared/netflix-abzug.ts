/**
 * **Der Abzug eines Netflix-Titels: was die Seite zeigt, ohne unsere Staffel** (28.12.2026, Issue 8582).
 *
 * Die Erweiterung sammelt, der Bau ordnet zu (`pipeline/lib/netflix-abzug-zuordnen.ts`). Diese Form ist der Vertrag zwischen
 * Erweiterung, Worker (`worker/src/netflix-abzug.ts`) und Bau: `POST /pruefung` mit
 * `{ plattform: 'netflix', url: 'https://www.netflix.com/title/<Kennung>', abzug: NetflixAbzug }`.
 * Beschreibung mit Beispiel: `docs/wissen/datensatz/netflix-abzug-form-und-zuordnung-28-12-2026.md`.
 */

/** Ein Eintrag des Staffelmenüs, Wortlaut unverändert („Staffel 2: Teil 1 (13 Folgen)“). */
export interface AbzugMenue {
  /** Position im Menü ab 1. */
  pos: number
  text: string
  /** Die Folgenzahl aus dem Wortlaut; `null`, wo keine dasteht. */
  folgen: number | null
}

export interface AbzugFolge {
  /** Netflix' Folgenkennung (`videoId`), der Schlüssel der Folge. Nie die Nummer. */
  id: string
  nr: number | null
  titel: string | null
  /** Beschreibung, wie Netflix sie zeigt. Bleibt im Worker, der Bau übernimmt sie nicht ins Repo. */
  text?: string | null
  sek?: number | null
  /** Fehlt = `ja`. `nein`: in der Liste, aber nicht abspielbar. */
  vorhanden?: 'ja' | 'nein'
  /** Tonspuren als `code|Name`; `null` = weder gemessen noch angenommen. */
  sprachen: string[] | null
  ton: 'gemessen' | 'angenommen' | null
  /** Alle übrigen kleinen Felder der Folgenliste, unverändert. */
  felder?: Record<string, unknown>
}

export interface AbzugStaffel {
  /** Netflix' Kennung der Staffel; hält zwei Staffeln mit gleichen Folgennummern auseinander. */
  seasonId: string
  /** Der Name über den Folgen unter „Alle Folgen anzeigen“; `null`, wo er nicht gelesen wurde. */
  ueberschrift: string | null
  folgen: AbzugFolge[]
  /** Setzt der Worker: wann diese Staffel ankam. */
  am?: string
}

export interface NetflixAbzug {
  form: 1
  /** Netflix' Titelkennung aus der Adresse. */
  reihe: string
  serientitel: string | null
  /** Unsere Kennung aus dem Auftrag, wenn bekannt: sagt nur, in welcher Reihe gesucht wird, nie welche Staffel es ist. */
  titelId: number | null
  /** Immer `null`: Die Staffel bestimmt der Bau. */
  staffel: null
  menue: AbzugMenue[]
  /** So viele Einträge hat das Menü; 0 = die Seite zeigt keins. */
  menueLaenge: number
  staffeln: AbzugStaffel[]
  /** Erweiterungsversion. */
  version?: string | null
  /** Setzt der Worker: Zeitpunkt der jüngsten Meldung. */
  am?: string
  /** Setzt der Worker, wenn `felder` und `text` wegen der Größe entfallen sind. */
  gekuerzt?: true
}

const istObjekt = (w: unknown): w is Record<string, unknown> => !!w && typeof w === 'object' && !Array.isArray(w)

/** Warum ein Körper kein Abzug ist; `null`: er ist einer. Eine fehlende Staffel, Überschrift oder Tonspur ist kein Mangel. */
export function abzugMangel(w: unknown): string | null {
  if (!istObjekt(w)) return 'abzug ist kein Objekt'
  if (w.form !== 1) return 'abzug.form muss 1 sein'
  if (!Array.isArray(w.menue) || !w.menue.every((e) => istObjekt(e) && Number.isInteger(e.pos) && typeof e.text === 'string')) return 'abzug.menue fehlt oder ist unlesbar'
  if (!Array.isArray(w.staffeln) || !w.staffeln.length) return 'abzug ohne Staffeln'
  const kennungen = new Set<string>()
  for (const s of w.staffeln as unknown[]) {
    if (!istObjekt(s) || typeof s.seasonId !== 'string' || !Array.isArray(s.folgen) || !s.folgen.length) return 'abzug.staffeln braucht je Eintrag seasonId und folgen'
    if (kennungen.has(s.seasonId)) return `abzug nennt seasonId ${s.seasonId} doppelt`
    kennungen.add(s.seasonId)
    if (!s.folgen.every((f) => istObjekt(f) && typeof f.id === 'string' && f.id)) return `abzug: Folge ohne Kennung in seasonId ${s.seasonId}`
  }
  return null
}

/** Alt und neu derselben Staffel: Die neue Ladung gilt; war sie kürzer, bleiben die Folgen stehen, die sie nicht nennt. */
function mischeStaffel(alt: AbzugStaffel | undefined, neu: AbzugStaffel, am: string): AbzugStaffel {
  const vorher = new Map((alt?.folgen ?? []).map((f) => [f.id, f]))
  /* Ohne neue Tonmessung gilt die frühere derselben Folge weiter. */
  const folgen = neu.folgen.map((f) => {
    const a = vorher.get(f.id)
    return a?.sprachen && !f.sprachen ? { ...f, sprachen: a.sprachen, ton: a.ton } : f
  })
  const genannt = new Set(folgen.map((f) => f.id))
  const uebrig = alt && alt.folgen.length > folgen.length ? alt.folgen.filter((f) => !genannt.has(f.id)) : []
  return { ...neu, ueberschrift: neu.ueberschrift ?? alt?.ueberschrift ?? null, folgen: [...folgen, ...uebrig], am }
}

/** Legt einen neuen Abzug über den gespeicherten: je `seasonId`, nie je Nummer. Staffeln, die der neue nicht nennt, bleiben. */
export function mischeAbzug(alt: NetflixAbzug | undefined, neu: NetflixAbzug, am: string): NetflixAbzug {
  const vorher = new Map((alt?.staffeln ?? []).map((s) => [s.seasonId, s]))
  const staffeln = neu.staffeln.map((s) => mischeStaffel(vorher.get(s.seasonId), s, am))
  const genannt = new Set(staffeln.map((s) => s.seasonId))
  /* Ohne gelesenes Menü gilt das frühere weiter. */
  const menue = alt && !neu.menue.length ? { menue: alt.menue, menueLaenge: alt.menueLaenge } : {}
  return {
    ...neu,
    ...menue,
    serientitel: neu.serientitel ?? alt?.serientitel ?? null,
    titelId: neu.titelId ?? alt?.titelId ?? null,
    staffeln: [...staffeln, ...(alt?.staffeln ?? []).filter((s) => !genannt.has(s.seasonId))],
    am,
  }
}

/** Gleicher Inhalt: alles bis auf die Zeitpunkte und die Erweiterungsversion. */
export function gleicherAbzug(a: NetflixAbzug, b: NetflixAbzug): boolean {
  const inhalt = (x: NetflixAbzug) => JSON.stringify(x, (feld, wert) => (feld === 'am' || feld === 'version' ? undefined : (wert as unknown)))
  return inhalt(a) === inhalt(b)
}

/** Ist jede Staffel des Menüs mit allen Folgen geladen und jede Folge mit Ton (oder als gesperrt) gemeldet? */
export function abzugVollstaendig(a: NetflixAbzug): boolean {
  const mitTon = (f: AbzugFolge) => f.vorhanden === 'nein' || (Array.isArray(f.sprachen) && f.ton !== null)
  if (!a.staffeln.every((s) => s.folgen.every(mitTon))) return false
  if (!a.menueLaenge) return true
  /* Mehr Staffeln als Menüeinträge: Netflix hat eine Staffel neu angelegt, die alte steht noch im Abzug. */
  if (a.menue.length !== a.menueLaenge || a.staffeln.length < a.menueLaenge) return false
  const geladen = a.staffeln.flatMap((s) => s.folgen).length
  return a.menue.some((e) => e.folgen === null) || a.menue.reduce((n, e) => n + e.folgen!, 0) <= geladen
}

/** Der Abzug ohne Beschreibung, Laufzeit und übrige Felder: was der Zuordner braucht und ins Repo darf. */
export function ohneBeiwerk(a: NetflixAbzug): NetflixAbzug {
  const staffeln = a.staffeln.map((s) => ({
    ...s,
    folgen: s.folgen.map(({ id, nr, titel, vorhanden, sprachen, ton }) => ({ id, nr, titel, ...(vorhanden === 'nein' ? { vorhanden } : {}), sprachen, ton })),
  }))
  return { ...a, staffeln }
}

/** D1 nimmt höchstens 2.000.000 Byte je Wert; darüber gehen Beschreibung und übrige Felder, nie Folgen oder Ton. */
const HOECHSTENS = 1_900_000

/** Passt in eine D1-Zeile: ganz, sonst ohne Beschreibung und übrige Felder, mit Vermerk. */
export function passendGemacht(a: NetflixAbzug, hoechstens = HOECHSTENS): NetflixAbzug {
  const bytes = new TextEncoder().encode(JSON.stringify(a)).length
  if (bytes <= hoechstens) return a
  console.warn(`Netflix-Abzug ${a.reihe}: ${bytes} Byte, ohne Beschreibung und übrige Felder abgelegt`)
  return { ...ohneBeiwerk(a), gekuerzt: true }
}
