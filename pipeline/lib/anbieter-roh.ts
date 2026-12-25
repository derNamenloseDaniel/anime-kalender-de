/**
 * **Rohbestand je Anbieter: was der Anbieter zeigt, 1:1, unverändert** (20.12.2026, Daniel).
 *
 * Netflix zählt „Black Clover" 1–171 ohne 103 (Staffel 3 beginnt bei 104), wir zählen 1–170. Bisher kam von der
 * Meldung nur `data/anbieter-staffeln.json` im Repo an; Folgennummer und Folgentitel des Anbieters blieben in der
 * Meldungskopie. Hier steht je Anbieter und Seitenkennung seine Staffelliste und je Folge seine Nummer, sein Titel und
 * sein Ton — **nichts wird umgerechnet, auch eine falsche Zählung bleibt stehen**. Das Umwandeln in unsere Nummern ist ein
 * eigener Schritt (`anbieter-umwandeln.ts`), die Lücken je Anbieter rechnet `anbieter-luecken.ts` aus beidem.
 *
 * Eine Folge je Nummer; die jüngere Meldung ersetzt die ältere. Die Datei wird nur ergänzt, nie verkleinert.
 */
import { netflixTitelAdresse } from './netflix-adresse.ts'
import { warn } from './util.ts'

export const ROH_DATEI = 'data/anbieter-roh.json'

/** Wie der Anbieter eine Staffel führt (die Felder der Erweiterung, unverändert). */
export interface RohStaffel {
  seq: number
  name: string | null
  folgen: number
  erste: number | null
}

/** Eine Folge des Anbieters. Kurze Schlüssel: Die Datei hält Tausende davon. */
export interface RohFolge {
  /** Titel, wie der Anbieter ihn zeigt (`null`: die Meldung nannte keinen). */
  t: string | null
  /** Staffelbeschriftung des Anbieters („St. 3"), sofern gemeldet. */
  sl?: string
  /** Die Staffelnummer, die die Meldung trug (`Pruefung.staffel`), unverändert. */
  s: number | null
  /** gemessen = der Ton dieser Folge wurde gelesen; angenommen = aus Randfolgen übertragen. */
  ton: 'gemessen' | 'angenommen'
  /** Befund der Meldung: dub, kein_dub, weg. */
  b: string
  /** Tonspuren, wie gemeldet (`code|Name`, durch Komma). */
  sp: string | null
  /** Meldedatum (YYYY-MM-DD). */
  am: string
  /** Erweiterungsversion, wenn bekannt. */
  v?: string
}

export interface RohSeite {
  staffeln?: RohStaffel[]
  /** Datum der Meldung, aus der `staffeln` stammt. */
  staffelnAm?: string
  folgen: Record<string, RohFolge>
}

/** Plattform → Seitenkennung → Seite. */
export type RohBestand = Record<string, Record<string, RohSeite>>

/** Eine Meldung, soweit der Rohbestand sie braucht (Teilmenge von `Pruefung`). */
export interface RohMeldung {
  plattform: string
  url: string
  befund: string
  /** Fehlt das Feld ganz (`?alle=1` führt es nicht), bleibt der Wert der früheren Meldung stehen; `null` ist eine Aussage („keine Tonspur“). */
  sprachen?: string | null
  folge_nr: number | null
  staffel: number | null
  staffeln: string | null
  notiz: string | null
  gemeldet_am: string
  seiten_kennung?: string | null
  ext_version?: string | null
  /** Disney+ und ADN melden hier den Folgentitel, Netflix die `videoId` (nur im Abruf der offenen Meldungen, nicht in `?alle=1`). */
  folge?: string | null
}

/**
 * **Eine Netflix-Folge ohne Staffel trägt eine geerbte Staffelliste** (25.12.2026): Die Titelzeile behält die Liste einer früheren
 * Meldung. Aus ihr wird weder ein neues Datum noch „diese Staffel führt Netflix nicht“ abgeleitet.
 */
export const erbtStaffelliste = (m: { plattform: string; staffel: number | null; folge_nr: number | null }): boolean =>
  m.plattform === 'netflix' && !m.staffel && m.folge_nr != null

/** Die Seitenkennung des Anbieters: bei Netflix die Titelkennung aus der Adresse, sonst die gemeldete Seitenkennung. */
export function seitenKennung(m: Pick<RohMeldung, 'plattform' | 'url' | 'seiten_kennung'>): string | null {
  if (m.plattform === 'netflix') return /\/title\/(\d+)/.exec(netflixTitelAdresse(m.url))?.[1] ?? null
  return m.seiten_kennung || null
}

/** „… — Folge 104: Befreiung aus dem Unglück — Netflix: St. 3" → Titel und Staffelbeschriftung; beides `null`, wo die Notiz es nicht nennt. */
export function ausNotiz(notiz: string | null): { titel: string | null; staffelLabel: string | null } {
  const rest = notiz ?? ''
  const folge = / — Folge \d+: (.+?)(?: — Netflix: .*)?$/.exec(rest)
  const label = / — Netflix: (.+)$/.exec(rest)
  return { titel: folge?.[1]?.trim() || null, staffelLabel: label?.[1]?.trim() || null }
}

/** `ANGENOMMEN` steht in der Notiz, wo die Erweiterung den Ton nur an den Rändern gemessen hat. */
export const tonStand = (notiz: string | null): 'gemessen' | 'angenommen' => (/ANGENOMMEN/.test(notiz ?? '') ? 'angenommen' : 'gemessen')

function leseStaffeln(text: string | null): RohStaffel[] | null {
  if (!text) return null
  try {
    const roh = JSON.parse(text) as unknown
    if (!Array.isArray(roh)) return null
    const ok = roh.filter((s): s is Record<string, unknown> => !!s && typeof s === 'object' && Number.isInteger((s as { seq?: unknown }).seq))
    if (!ok.length) return null
    return ok.map((s) => ({
      seq: Number(s.seq),
      name: typeof s.name === 'string' ? s.name : null,
      folgen: Number(s.folgen ?? 0),
      erste: s.erste == null ? null : Number(s.erste),
    }))
  } catch (e) {
    warn(`Anbieter-Roh: Staffelliste nicht lesbar (${(e as Error).message}) — die Folgen der Meldung werden trotzdem übernommen`)
    return null
  }
}

/**
 * Trägt eine Meldung in den Rohbestand ein. Gibt zurück, ob sich etwas geändert hat.
 * Eine ältere Meldung überschreibt keine jüngere derselben Nummer.
 */
export function uebernimmRoh(bestand: RohBestand, m: RohMeldung): boolean {
  const kennung = seitenKennung(m)
  if (!kennung) return false
  const seite = ((bestand[m.plattform] ??= {})[kennung] ??= { folgen: {} })
  const am = m.gemeldet_am.slice(0, 10)
  let geaendert = false

  const staffeln = erbtStaffelliste(m) ? null : leseStaffeln(m.staffeln)
  if (staffeln && (!seite.staffelnAm || am >= seite.staffelnAm)) {
    if (JSON.stringify(seite.staffeln) !== JSON.stringify(staffeln) || seite.staffelnAm !== am) geaendert = true
    seite.staffeln = staffeln
    seite.staffelnAm = am
  }

  if (m.folge_nr == null) return geaendert
  const { titel, staffelLabel } = ausNotiz(m.notiz)
  const neu: RohFolge = {
    t: titel ?? (m.plattform !== 'netflix' && typeof m.folge === 'string' && m.folge ? m.folge : null),
    ...(staffelLabel ? { sl: staffelLabel } : {}),
    s: m.staffel ?? null,
    ton: tonStand(m.notiz),
    b: m.befund,
    sp: m.sprachen === undefined ? null : m.sprachen,
    am,
    ...(m.ext_version ? { v: m.ext_version } : {}),
  }
  const alt = seite.folgen[String(m.folge_nr)]
  /* Eine Meldung ohne diese Felder (`?alle=1`) verschlechtert den Eintrag nicht: Tonspuren, Version und Titel bleiben, wo sie schon standen. */
  if (alt && m.sprachen === undefined) neu.sp = alt.sp
  if (alt?.v && !neu.v) neu.v = alt.v
  if (alt?.t && neu.t === null) neu.t = alt.t
  if (alt?.sl && !neu.sl) neu.sl = alt.sl
  if (alt && alt.am > am) return geaendert
  /* Eine Annahme verdrängt keine Messung derselben Nummer am selben Tag. */
  if (alt && alt.am === am && alt.ton === 'gemessen' && neu.ton === 'angenommen') return geaendert
  if (JSON.stringify(alt) !== JSON.stringify(neu)) geaendert = true
  seite.folgen[String(m.folge_nr)] = neu
  return geaendert
}

/** Stabile Reihenfolge: Plattformen, Kennungen und Folgennummern sortiert, damit der Diff nur Neues zeigt. */
export function ordneRoh(bestand: RohBestand): RohBestand {
  const aus: RohBestand = {}
  for (const p of Object.keys(bestand).sort()) {
    aus[p] = {}
    for (const k of Object.keys(bestand[p]!).sort()) {
      const s = bestand[p]![k]!
      const folgen: Record<string, RohFolge> = {}
      for (const n of Object.keys(s.folgen).sort((a, b) => Number(a) - Number(b))) folgen[n] = s.folgen[n]!
      aus[p]![k] = { ...(s.staffeln ? { staffeln: s.staffeln, staffelnAm: s.staffelnAm } : {}), folgen }
    }
  }
  return aus
}

/** Eine Zeile je Folge statt eingerückt: klein und im Diff lesbar. */
export function schreibeRohText(bestand: RohBestand): string {
  const o = ordneRoh(bestand)
  const plattformen = Object.entries(o).map(([p, seiten]) => {
    const ks = Object.entries(seiten).map(([k, s]) => {
      const kopf = s.staffeln ? `"staffeln":${JSON.stringify(s.staffeln)},"staffelnAm":${JSON.stringify(s.staffelnAm)},` : ''
      const fs = Object.entries(s.folgen).map(([n, f]) => `   ${JSON.stringify(n)}:${JSON.stringify(f)}`)
      return `  ${JSON.stringify(k)}:{${kopf}"folgen":{${fs.length ? '\n' + fs.join(',\n') + '\n  ' : ''}}}`
    })
    return ` ${JSON.stringify(p)}:{\n${ks.join(',\n')}\n }`
  })
  return `{\n${plattformen.join(',\n')}\n}\n`
}
