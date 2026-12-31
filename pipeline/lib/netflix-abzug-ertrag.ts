/**
 * **Was aus den Abzügen wird** (28.12.2026, Issue 8582): die Einträge für `data/prime-zugeordnet.json` und die Liste
 * `data/netflix-abzug-zuordnung.json` mit jedem Urteil und jedem Grund. Rein; gelesen und geschrieben wird in `fetch-netflix-abzug.ts`.
 *
 * Jeder Lauf rechnet alle gespeicherten Abzüge neu. Die Einträge tragen deshalb einen eigenen Schlüssel (`…/title/<Kennung>#abzug-<Titel>`):
 * Wird eine Staffel bei besserem Wissen offen, verschwindet ihr Eintrag wieder; Einträge aus einzelnen Meldungen bleiben unberührt.
 */
import type { AbzugFolge, NetflixAbzug } from '../../shared/netflix-abzug.ts'
import { ordneAbzugZu, type StaffelUrteil } from './netflix-abzug-zuordnen.ts'
import { baueStaffelsuche, type AbzugBestand } from './netflix-abzug-bestand.ts'
import type { Zugeordnet } from './rohfolgen-abschluss.ts'

export type AbzugDatei = Record<string, NetflixAbzug>

export interface ListenEintrag {
  reihe: string
  seasonId: string
  ueberschrift: string | null
  serientitel: string | null
  /** Folgen dieses Eintrags; eine aufgeteilte Staffel steht je Titel einmal da, zusammen mit allen ihren Folgen. */
  folgen: number
}
export type ZugeordneteStaffel = ListenEintrag & {
  titelId: number
  staffel: number | null
  zeichen: string[]
  /** Folgen ohne unsere Nummer: Die Staffel steht fest, die Folge nicht. */
  ohneNummer: number
  /** Warum aus der Zuordnung kein Beleg wurde. */
  ohneBeleg?: string
}
export type OffeneStaffel = ListenEintrag & { grund: string }

export interface AbzugListe {
  zugeordnet: ZugeordneteStaffel[]
  offen: OffeneStaffel[]
}

export interface AbzugErtrag {
  eintraege: Record<string, Zugeordnet>
  liste: AbzugListe
}

const MARKE = '#abzug-'
const schluessel = (reihe: string, titelId: number): string => `https://www.netflix.com/title/${reihe}${MARKE}${titelId}`

/** Folgen, deren Ton der Abzug kennt; gesperrte und ungemessene sagen nichts über die Sprache. */
const mitTon = (f: AbzugFolge): f is AbzugFolge & { sprachen: string[] } => f.vorhanden !== 'nein' && Array.isArray(f.sprachen)

interface Stueck {
  unsere: number | null
  sprachen: string[]
}

/**
 * Die Folgen eines Titels für `prime-zugeordnet.json`. Trägt keine eine Nummer, gilt der Beleg dem Titel (`unsere: null`), wie beim Zuordner
 * der Rohfolgen, und nur bei einheitlichen Tonspuren.
 */
function belegFolgen(stuecke: Stueck[]): Stueck[] {
  const mitNummer = stuecke.filter((f) => f.unsere !== null)
  if (mitNummer.length) return mitNummer
  const einheitlich = new Set(stuecke.map((f) => JSON.stringify(f.sprachen))).size === 1
  return einheitlich ? [{ unsere: null, sprachen: stuecke[0]!.sprachen }] : []
}

function kopf(a: NetflixAbzug, seasonId: string): ListenEintrag {
  const s = a.staffeln.find((x) => x.seasonId === seasonId)!
  return { reihe: a.reihe, seasonId, ueberschrift: s.ueberschrift, serientitel: a.serientitel, folgen: s.folgen.length }
}

/** Ein Abzug: seine Urteile als Listeneinträge und je Titel ein Beleg. */
function ertragVon(a: NetflixAbzug, urteile: StaffelUrteil[], ertrag: AbzugErtrag): void {
  const jeTitel = new Map<number, Stueck[]>()
  const folgen = new Map(a.staffeln.flatMap((s) => s.folgen.map((f) => [f.id, f] as const)))
  for (const u of urteile) {
    if (u.art === 'offen') {
      ertrag.liste.offen.push({ ...kopf(a, u.seasonId), grund: u.grund })
      continue
    }
    const { titelId, staffel, zeichen } = u
    ertrag.liste.zugeordnet.push({ ...kopf(a, u.seasonId), folgen: u.folgen.length, titelId, staffel, zeichen, ohneNummer: u.folgen.filter((f) => !f.unsere.length).length })
    const stuecke = u.folgen.flatMap((p) => {
      const f = folgen.get(p.id)!
      return mitTon(f) ? (p.unsere.length ? p.unsere : [null]).map((unsere) => ({ unsere, sprachen: f.sprachen })) : []
    })
    jeTitel.set(titelId, [...(jeTitel.get(titelId) ?? []), ...stuecke])
  }
  for (const [titleId, stuecke] of jeTitel) {
    const belegt = belegFolgen(stuecke)
    if (belegt.length) {
      ertrag.eintraege[schluessel(a.reihe, titleId)] = { titleId, plattform: 'netflix', seite: null, asin: null, folgen: belegt }
      continue
    }
    const ohneBeleg = stuecke.length ? 'Tonspuren uneinheitlich und keine Folge mit unserer Nummer' : 'kein Ton gemeldet'
    for (const e of ertrag.liste.zugeordnet) if (e.reihe === a.reihe && e.titelId === titleId) e.ohneBeleg = ohneBeleg
  }
}

export function werteAbzuegeAus(abzuege: AbzugDatei, bestand: AbzugBestand): AbzugErtrag {
  const ertrag: AbzugErtrag = { eintraege: {}, liste: { zugeordnet: [], offen: [] } }
  const unsereStaffeln = baueStaffelsuche(bestand)
  for (const a of Object.values(abzuege)) ertragVon(a, ordneAbzugZu(a, unsereStaffeln(a)), ertrag)
  return ertrag
}

/** Zuordnungen, die der Riegel an der Adresse abweist (`zuordnung-riegel.ts`), wandern mit seinem Grund auf die offene Liste. */
export function verschiebeAbgewiesene(liste: AbzugListe, eigene: Record<string, unknown>, eintraege: Record<string, unknown>, grundZu: (url: string) => string): AbzugListe {
  const abgewiesen = (z: ZugeordneteStaffel) => schluessel(z.reihe, z.titelId) in eintraege && !(schluessel(z.reihe, z.titelId) in eigene)
  const weg = liste.zugeordnet.filter(abgewiesen).map(({ reihe, seasonId, ueberschrift, serientitel, folgen }) => ({
    ...{ reihe, seasonId, ueberschrift, serientitel, folgen },
    grund: grundZu(`https://www.netflix.com/title/${reihe}`),
  }))
  return { zugeordnet: liste.zugeordnet.filter((z) => !abgewiesen(z)), offen: [...liste.offen, ...weg] }
}

/** Ersetzt die Einträge aus Abzügen durch die neuen; alles andere bleibt Zeichen für Zeichen stehen. */
export function ersetzeAbzugEintraege<T>(bisher: Record<string, T>, neu: Record<string, T>): Record<string, T> {
  return { ...Object.fromEntries(Object.entries(bisher).filter(([k]) => !k.includes(MARKE))), ...neu }
}

/** Was an Liste und Abzügen nicht zusammenpasst: Jede Staffel steht mit allen Folgen genau einmal da, jede offene mit Grund. */
export function listenMaengel(abzuege: AbzugDatei, liste: AbzugListe): string[] {
  const maengel: string[] = []
  const zeilen = new Map<string, number[]>()
  for (const e of [...liste.zugeordnet, ...liste.offen]) zeilen.set(`${e.reihe}/${e.seasonId}`, [...(zeilen.get(`${e.reihe}/${e.seasonId}`) ?? []), e.folgen])
  for (const a of Object.values(abzuege)) {
    for (const s of a.staffeln) {
      const hier = zeilen.get(`${a.reihe}/${s.seasonId}`) ?? []
      const n = hier.length
      if (!n || hier.reduce((x, y) => x + y, 0) !== s.folgen.length) maengel.push(`Netflix ${a.reihe}, Staffel ${s.seasonId}: ${n ? `${n}-mal` : 'weder zugeordnet noch offen'} in der Liste`)
    }
  }
  for (const e of liste.offen) if (!e.grund) maengel.push(`Netflix ${e.reihe}, Staffel ${e.seasonId}: offen ohne Grund`)
  return maengel
}

/** Die Abzüge als Datei: je Staffel eine Zeile, nach Kennung geordnet (Zahlen als Schlüssel hält JavaScript aufsteigend). */
export function abzugText(abzuege: AbzugDatei): string {
  const zeilen = Object.entries(abzuege).map(([k, { staffeln, ...rest }]) => {
    const je = staffeln.map((s) => `  ${JSON.stringify(s)}`).join(',\n')
    return ` ${JSON.stringify(k)}:${JSON.stringify(rest).slice(0, -1)},"staffeln":[\n${je}\n ]}`
  })
  return `{\n${zeilen.join(',\n')}\n}\n`
}
