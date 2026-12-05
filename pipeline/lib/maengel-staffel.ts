import type { Release, Title } from '../../shared/types.ts'

export const ANBIETER_STAFFELN_DATEI = 'data/anbieter-staffeln.json'
/** Staffelliste des Anbieters je Netflix-Kennung (`ANBIETER_STAFFELN_DATEI`); `folgen` zählt je Staffel. */
export type AnbieterStaffeln = Record<string, { staffeln?: { folgen?: number }[]; gemeldetAm?: string }>
export type StaffelBefund = 'ohne-bereich' | 'laenger-als-staffel' | 'ueberlappung' | 'liste-veraltet'
/** Befunde, die kein belegter Widerspruch sind (dazu kommt in der Regel jeder noch laufende Titel, Grund `laeuft`: seine Staffel wächst, die Liste ist ein Stand): Sie stehen im Register als Ausnahme mit Grund, „offen“ zählt nur `laenger-als-staffel` und `ueberlappung`. */
export const STAFFEL_AUSNAHME: Partial<Record<StaffelBefund, string>> = { 'ohne-bereich': 'ohne-staffelliste', 'liste-veraltet': 'liste-veraltet' }

/** Der späteste Start eines Netflix-Termins (JJJJ-MM-TT); ohne Termin `undefined`. */
export const letzterNetflixStart = (releases: Release[]): string | undefined =>
  releases.filter((r) => r.platform === 'netflix').map((r) => r.schedule?.firstEpisodeDate ?? '').sort().at(-1) || undefined

const netflixKennung = (url: string): string | undefined => /netflix\.com\/(?:[a-z-]+\/)?title\/(\d+)/i.exec(url)?.[1]

/**
 * Folgenzahlen der Titel einer Adresse, wie der Anbieter sie zählen kann; die erste Zählweise ist die des Katalogs. Die Netflix-Staffelliste enthält kein Special
 * (Kuroko: Tip Off, Folge 22.5, die Liste führt 3 × 25; sein Ort bei Netflix ist unbelegt) und Netflix fasst bei reinen Kurzserien zwei Folgen zu einer (Titipo: 11 min je Katalogfolge,
 * rund 24 min je Netflix-Folge, 13 + 13 gegen 26 + 26; Stand 24.11.2026).
 */
function zaehlweisen(ts: Title[]): number[][] {
  const katalog = ts.map((t) => t.episodes!)
  const ohneSpecials = ts.filter((t) => t.format !== 'SPECIAL').map((t) => t.episodes!)
  const doppelt = ts.every((t) => t.format === 'TV_SHORT') ? katalog.map((n) => Math.ceil(n / 2)) : []
  return [katalog, ohneSpecials, doppelt].filter((z) => z.length > 0)
}

/** Befund der Katalogzählung (erste Zählweise), außer eine andere Zählweise passt zur Staffelliste. */
function befundVon(zaehlweisen: number[][], folgen: number[]): StaffelBefund | undefined {
  const je = (eps: number[]): StaffelBefund | undefined =>
    eps.some((n) => n > Math.max(...folgen)) ? 'laenger-als-staffel' : eps.reduce((a, n) => a + n, 0) > folgen.reduce((a, n) => a + n, 0) ? 'ueberlappung' : undefined
  return zaehlweisen.some((z) => !je(z)) ? undefined : je(zaehlweisen[0])
}

/** Erklärt die laufende Staffel den Befund ganz? Ohne die laufenden Titel und ebenso viele letzte Listenstaffeln passt der Rest zur Liste. */
export function laufendErklaert(ts: Title[], folgen: number[], laeuft: (t: Title) => boolean): boolean {
  const fertig = ts.filter((t) => !laeuft(t))
  if (fertig.length === ts.length) return false
  return fertig.length === 0 || befundVon(zaehlweisen(fertig), folgen.slice(0, Math.max(0, folgen.length - (ts.length - fertig.length)))) === undefined
}

/**
 * Titel, deren Staffel-Zuordnung an einer geteilten Netflix-Adresse nicht zur Staffelliste des Anbieters passt (nur Titel desselben Franchise; fremde Partner
 * zählt `adresse-mehrfach`). Netflix zählt je Staffel; die Titel einer Adresse müssen in diese Staffeln passen:
 * `ohne-bereich` = keine Staffelliste, `laenger-als-staffel` = ein Titel hat mehr Folgen als jede Staffel, `ueberlappung` = zusammen mehr Folgen als alle Staffeln.
 * `liste-veraltet` (Ausnahme, kein offener Mangel): ein Titel der Adresse hat einen Netflix-Termin ab `gemeldetAm`, die Liste zählt die laufende Staffel nur bis zum Meldetag.
 * `ohne-bereich` ist kein Widerspruch, nur nicht messbar: Ausnahme `ohne-staffelliste` (`STAFFEL_AUSNAHME`).
 * Lief am Meldetag ein Titel der Adresse noch (`laeuft`, Ranma 1/2 Staffel 3 mit 4 von 12 Folgen in der Liste), ebenfalls `liste-veraltet`, aber nur wenn der Befund ohne diese Titel und ihre letzten Listenstaffeln verschwindet (`laufendErklaert`); ein echter Befund der fertigen Staffeln bleibt.
 * Nicht gezählt, weil nicht messbar bzw. kein Fehler der Zuordnung: ein Titel ohne Folgenzahl (`folgenzahl`) und Staffeln ohne Titel (der Katalog kennt sie nicht).
 */
export function staffelZuordnung(titel: Title[], staffeln: AnbieterStaffeln, netflixStart: (id: number) => string | undefined, laeuft: (t: Title, gemeldetAm: string) => boolean = () => false): Map<number, StaffelBefund> {
  const je = new Map<string, Map<number, Title>>()
  for (const t of titel) {
    for (const s of t.streams ?? []) {
      const id = netflixKennung(s.url ?? '')
      if (id) (je.get(id) ?? je.set(id, new Map()).get(id)!).set(t.id, t)
    }
  }
  const aus = new Map<number, StaffelBefund>()
  for (const [id, gruppe] of je) {
    const ts = [...gruppe.values()]
    if (ts.length < 2 || new Set(ts.map((t) => t.franchiseId ?? t.id)).size > 1 || ts.some((t) => !t.episodes)) continue
    const folgen = (staffeln[id]?.staffeln ?? []).map((s) => s.folgen ?? 0)
    const befund: StaffelBefund | undefined = !folgen.length ? 'ohne-bereich' : befundVon(zaehlweisen(ts), folgen)
    const gemeldet = staffeln[id]?.gemeldetAm
    const veraltet = Boolean(befund && gemeldet && (ts.some((t) => (netflixStart(t.id) ?? '') >= gemeldet) || (folgen.length > 0 && laufendErklaert(ts, folgen, (t) => laeuft(t, gemeldet)))))
    if (befund) for (const t of ts) aus.set(t.id, veraltet ? 'liste-veraltet' : befund)
  }
  return aus
}

/**
 * Passt zur Staffelliste des Anbieters nur die halbierte Zählweise (reine Kurzserien, Titipo: 26 + 26 gegen 13 + 13), nicht die des Katalogs?
 * Dann zählt Netflix anders als wir, und ein Bereich in Netflix-Nummern stünde gegen unsere Folgenzahl.
 */
export function nurHalbierteZaehlweisePasst(ts: Title[], folgen: number[]): boolean {
  if (!ts.length || ts.some((t) => !t.episodes) || !ts.every((t) => t.format === 'TV_SHORT')) return false
  const katalog = ts.map((t) => t.episodes!)
  const katalogPasst = befundVon([katalog], folgen) === undefined
  return !katalogPasst && befundVon([katalog.map((n) => Math.ceil(n / 2))], folgen) === undefined // halbiert passt
}
