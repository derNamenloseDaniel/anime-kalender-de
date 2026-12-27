/**
 * **Vorschlagslauf für Sammelartikel — reine Teile** (Fahrplan Schritte 6–7, `docs/wissen/sammelartikel-poc.md`).
 *
 * Der Lauf `fetch-sammelartikel.ts` liest Anime2You-Artikel seit seinem letzten Stand, macht daraus Aussagen und
 * hält sie als **Vorschläge** fest. Hier steht, was kein Netz braucht: Kennung, Fingerabdruck, Zusammenführen,
 * Pausen und die Schutzregel „nie in Handdaten schreiben". Nichts davon erreicht `data/curated/` oder die Seite.
 */
import { createHash } from 'node:crypto'
import { aussagenAusAnime2You } from './aussagen-anime2you.ts'
import { alsAusserhalb, discTvBestand, type BestandRelease, type Ergebnis } from './aussagen-abgleich.ts'
import { ausschlussFuer, type Ausserhalb } from './ausserhalb-umfang.ts'
import { bleibtBisZumTermin } from './aufbewahrung.ts'
import { zaehle, type Aussage, type Verwerfungen } from './aussagen.ts'

/** Die einzigen Dateien, die der Lauf schreibt. Alles andere verweigert `schreibeNurVorschlag`. */
export const VORSCHLAG_DATEI = 'data/proposals/aussagen.json'
export const STAND_DATEI = 'data/sammelartikel-stand.json'

/** Wie lange ein Vorschlag im Protokoll bleibt, gerechnet ab dem Veröffentlichungstag seines Artikels. */
export const BEHALTEN_TAGE = 60
/** Erster Lauf ohne Stand: so weit zurück wird gelesen. */
export const ERSTER_LAUF_TAGE = 21

export interface Vorschlag {
  id: string
  erstGesehen: string
  /** Gesetzt, wenn sich die Aussage nach dem ersten Sehen geändert hat (Artikel nachgepflegt). */
  geaendert?: string
  fingerabdruck: string
  /** Offen (nicht zugeordnet), Vorbehalt an der Zuordnung oder `deutsch: unklar` — braucht einen Menschen. Die Konfidenz steht getrennt am Ergebnis. */
  offenOderUnklar: boolean
  /** Ohne Handlungstext: fremde Sprachwerke gehören nicht ins Repo (nur ihre Länge). */
  ergebnis: Omit<Ergebnis, 'inhalt'> & { inhaltZeichen?: number }
}

export interface Stand {
  /** `modified_gmt` des jüngsten vollständig verarbeiteten Artikels, ISO mit „Z". */
  stand?: string
  letzterLauf?: string
  /** Bis dahin ruft der Lauf nichts ab (Sperre oder Zeitüberschreitung bei der Quelle). */
  pauseBis?: string
  /** Wie der letzte Lauf endete: `ok`, `pause`, `ausweichweg`, `robots`, `fehler`. */
  letzterAusgang?: string
}

/** Eine Aussage ist durch Artikel, Titel, Zusatz, Art und Anbieter bestimmt — ein Artikel nennt sie genau einmal. */
export function aussageId(a: { quelle: { url: string }; titel: string; zusatz?: string; art: string; plattformen: string[] }): string {
  return [a.quelle.url, a.titel, a.zusatz ?? '', a.art, [...a.plattformen].sort().join('+')].join('|')
}

/** Alles, was eine Aussage inhaltlich trägt — ohne Zeitstempel des Artikels, damit ein bloßes Nachspeichern nichts ändert. */
export function fingerabdruck(e: Vorschlag['ergebnis']): string {
  const { quelle, bestand: _bestand, ...rest } = e
  return createHash('sha1').update(JSON.stringify({ ...rest, quelle: { url: quelle.url, leser: quelle.leser } })).digest('hex').slice(0, 12)
}

const DISC_TV = new Set<string>(['disc', 'disc-verschoben', 'tv'])

/**
 * Disc- und TV-Zeilen, die der Bestand schon trägt (Release desselben Titels, derselben Plattform, desselben Tages, beim Fernsehen desselben Senders):
 * „bestätigt (Bestand)“. Eine solche Zeile nennt nie eine Sprache (`deutsch: unklar`) und braucht dafür keinen Menschen; ohne Treffer bleibt sie offen.
 */
export function bestaetigtDurchBestand(e: Pick<Ergebnis, 'art' | 'bestand'>): boolean {
  return DISC_TV.has(e.art) && e.bestand.status === 'bekannt'
}

export function brauchtMenschen(e: Pick<Ergebnis, 'art' | 'bestand' | 'offen' | 'deutsch' | 'zuordnung' | 'ausserhalb'>): boolean {
  if (e.ausserhalb) return false
  if (bestaetigtDurchBestand(e)) return false
  return Boolean(e.offen) || e.deutsch === 'unklar' || Boolean(e.zuordnung?.vorbehalt)
}

/**
 * Bereits gespeicherte Disc- und TV-Vorschläge gegen den heutigen Bestand neu abgleichen: Der Fingerabdruck schließt den Bestand aus,
 * ein Vorschlag würde sonst nie mehr neu bewertet. Anderes bleibt unverändert (dasselbe Objekt).
 */
export function frischeDiscTvAuf(liste: Vorschlag[], releases: BestandRelease): Vorschlag[] {
  return liste.map((v) => {
    const e = v.ergebnis
    if (!DISC_TV.has(e.art) || !e.zuordnung) return v
    const bestand = discTvBestand(e, e.zuordnung, releases)
    if (JSON.stringify(bestand) === JSON.stringify(e.bestand)) return v
    const ergebnis = { ...e, bestand }
    return { ...v, ergebnis, offenOderUnklar: brauchtMenschen(ergebnis) }
  })
}

/**
 * Bereits gespeicherte Vorschläge, deren Titel ein Ausschluss-Eintrag trifft (`data/ausserhalb-umfang.yaml`), von der falschen Zuordnung lösen:
 * Der Lauf liest alte Artikel nicht neu, „Sonic the Hedgehog“ (Artikel 1083096) stand sonst weiter bei der OVA von 1996. Schon ausgeschlossene
 * und andere Vorschläge bleiben dasselbe Objekt.
 */
export function frischeAusschlussAuf(liste: Vorschlag[], ausschluss: Ausserhalb[]): Vorschlag[] {
  return liste.map((v) => {
    const aus = ausschlussFuer(v.ergebnis.titel, ausschluss)
    if (!aus || v.ergebnis.ausserhalb === aus.art) return v
    const ergebnis = alsAusserhalb(v.ergebnis, aus.art)
    return { ...v, ergebnis, fingerabdruck: fingerabdruck(ergebnis), offenOderUnklar: false }
  })
}

function ohneInhalt(e: Ergebnis): Vorschlag['ergebnis'] {
  const { inhalt, ...rest } = e
  return { ...rest, ...(inhalt ? { inhaltZeichen: inhalt.length } : {}) }
}

export interface Zusammenfuehrung {
  liste: Vorschlag[]
  neu: Vorschlag[]
  geaendert: Vorschlag[]
}

/** Neue Aussagen kommen dazu, geänderte ersetzen ihre alte, Unverändertes bleibt bytegleich stehen. */
export function fuehreZusammen(alt: Vorschlag[], gelesen: Ergebnis[], heute: string): Zusammenfuehrung {
  const nachId = new Map(alt.map((v) => [v.id, v]))
  const neu: Vorschlag[] = []
  const geaendert: Vorschlag[] = []
  for (const e of gelesen) {
    const id = aussageId(e)
    const ergebnis = ohneInhalt(e)
    const abdruck = fingerabdruck(ergebnis)
    const vorher = nachId.get(id)
    if (!vorher) {
      const v: Vorschlag = { id, erstGesehen: heute, fingerabdruck: abdruck, offenOderUnklar: brauchtMenschen(e), ergebnis }
      nachId.set(id, v)
      neu.push(v)
    } else if (vorher.fingerabdruck !== abdruck) {
      const v: Vorschlag = { ...vorher, geaendert: heute, fingerabdruck: abdruck, offenOderUnklar: brauchtMenschen(e), ergebnis }
      nachId.set(id, v)
      geaendert.push(v)
    }
  }
  return { liste: [...nachId.values()], neu, geaendert }
}

/** Vorschläge, deren Artikel länger als `BEHALTEN_TAGE` zurückliegt, fallen aus dem Protokoll, außer ihr Tag kommt noch (`bleibtBisZumTermin`). */
export function beschneide(liste: Vorschlag[], heute: string): Vorschlag[] {
  const grenze = new Date(Date.parse(heute) - BEHALTEN_TAGE * 86_400_000).toISOString().slice(0, 10)
  return liste.filter((v) => v.ergebnis.quelle.veroeffentlicht >= grenze || bleibtBisZumTermin(v.ergebnis.quelle.veroeffentlicht, v.ergebnis.datum, heute))
}

/** ISO-Zeitpunkt, ab dem der nächste Lauf liest: der Stand, sonst `ERSTER_LAUF_TAGE` zurück. */
export function leseAb(stand: Stand, jetzt: Date): string {
  if (stand.stand) return stand.stand.endsWith('Z') ? stand.stand : `${stand.stand}Z`
  return new Date(jetzt.getTime() - ERSTER_LAUF_TAGE * 86_400_000).toISOString().replace(/\.\d+Z$/, 'Z')
}

export function inPause(stand: Stand, jetzt: Date): boolean {
  return Boolean(stand.pauseBis) && Date.parse(stand.pauseBis!) > jetzt.getTime()
}

/** Pause nach Sperre oder Zeitüberschreitung: `Retry-After` der Quelle, mindestens eine Stunde, höchstens ein Tag. */
export function pauseBis(jetzt: Date, retryAfterSekunden?: number): string {
  const s = Math.min(Math.max(retryAfterSekunden ?? 0, 3600), 86_400)
  return new Date(jetzt.getTime() + s * 1000).toISOString().replace(/\.\d+Z$/, 'Z')
}

/** Die Zusicherung: Dieser Lauf schreibt nur seine beiden Dateien — nie `data/curated/`, nie `ankuendigungen.yaml`. */
export function schreibeNurVorschlag(pfad: string): void {
  const p = pfad.replace(/\\/g, '/')
  if (p !== VORSCHLAG_DATEI && p !== STAND_DATEI) throw new Error(`Sammelartikel-Lauf darf ${p} nicht schreiben (nur ${VORSCHLAG_DATEI}, ${STAND_DATEI})`)
}

/** robots.txt: ist `pfad` für unsere Kennung erlaubt? Genauste Gruppe gewinnt, `Allow` schlägt bei gleicher Länge. */
export function robotsErlaubt(robots: string, pfad: string, agent = 'anime-kalender'): boolean {
  const gruppen: { agenten: string[]; regeln: { erlaubt: boolean; pfad: string }[] }[] = []
  let aktuell: (typeof gruppen)[number] | undefined
  let letzteWarAgent = false
  for (const roh of robots.split(/\r?\n/)) {
    const z = roh.replace(/#.*/, '').trim()
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(z)
    if (!m) continue
    const feld = m[1]!.toLowerCase()
    const wert = m[2]!.trim()
    if (feld === 'user-agent') {
      if (!aktuell || !letzteWarAgent) { aktuell = { agenten: [], regeln: [] }; gruppen.push(aktuell) }
      aktuell.agenten.push(wert.toLowerCase())
      letzteWarAgent = true
    } else if ((feld === 'allow' || feld === 'disallow') && aktuell) {
      letzteWarAgent = false
      if (wert) aktuell.regeln.push({ erlaubt: feld === 'allow', pfad: wert })
    } else letzteWarAgent = false
  }
  const a = agent.toLowerCase()
  const eigene = gruppen.filter((g) => g.agenten.some((x) => x !== '*' && a.includes(x)))
  const gruppe = eigene.length ? eigene : gruppen.filter((g) => g.agenten.includes('*'))
  let beste: { erlaubt: boolean; laenge: number } | undefined
  for (const r of gruppen.length ? gruppe.flatMap((g) => g.regeln) : []) {
    if (!pfad.startsWith(r.pfad)) continue
    if (!beste || r.pfad.length > beste.laenge || (r.pfad.length === beste.laenge && r.erlaubt)) beste = { erlaubt: r.erlaubt, laenge: r.pfad.length }
  }
  return beste ? beste.erlaubt : true
}

/** Die Zeile für die Wochenwache: neue Vorschläge der letzten `tage` Tage, davon offen oder unklar. */
export function wachezeile(liste: Vorschlag[], heute: string, tage = 7): { neu: number; offenUnklar: number; text: string } {
  const grenze = new Date(Date.parse(heute) - tage * 86_400_000).toISOString().slice(0, 10)
  const neu = liste.filter((v) => v.erstGesehen > grenze)
  const offenUnklar = neu.filter((v) => v.offenOderUnklar).length
  return { neu: neu.length, offenUnklar, text: `Sammelartikel: ${neu.length} neue Aussagen, davon ${offenUnklar} offen/unklar` }
}

/** Abgangsmeldungen („verlassen bald den Katalog", „entfernt …"): „Verfügbar bis" ist kein Start, der Leser kennt es nicht. */
export const ABGANG = /\b(?:verlassen|verlässt|entfernt|entfernen|abgänge?|verschwinden|verschwindet|läuft aus)\b/i

/** Auslassungen des laufenden Prozesses (Grund → Anzahl): Jeder Aufruf von `aussagenAusArtikel` ohne eigenen Zähler zählt hier hinein. */
export const verwerfungenDesLaufs: Verwerfungen = {}

/** Inhalt der Vorschlagsdatei: Kopf, die Auslassungen des Laufs (`verworfen`) und die Aussagen. */
export function vorschlagsdatei(
  kopf: { format: number; stand: string; hinweis: string },
  aussagen: Vorschlag[],
  verworfen: Verwerfungen = verwerfungenDesLaufs,
): { format: number; stand: string; hinweis: string; verworfen: Verwerfungen; aussagen: Vorschlag[] } {
  return { ...kopf, verworfen, aussagen }
}

/** Protokollzeile zu den Auslassungen. */
export function verworfenZeile(verworfen: Verwerfungen = verwerfungenDesLaufs): string {
  return `Nicht übernommen (Grund → Anzahl): ${Object.keys(verworfen).length ? JSON.stringify(verworfen) : 'nichts'}`
}

/** Ein Artikel → Aussagen. Nur Artikel in der Form eines Sammelartikels (mindestens zwei Aussagen) zählen; Abgangsmeldungen nie. */
export function aussagenAusArtikel(
  zeilenText: string,
  kopf: { url: string; veroeffentlicht: string; aktualisiert?: string; ueberschrift: string },
  zaehler: Verwerfungen = verwerfungenDesLaufs,
): Aussage[] {
  if (ABGANG.test(kopf.ueberschrift)) {
    zaehle(zaehler, 'artikel-abgang-uebersprungen')
    return []
  }
  const aussagen = aussagenAusAnime2You(zeilenText.split('\n').map((z) => z.trim()).filter(Boolean), kopf, zaehler)
  if (aussagen.length === 1) zaehle(zaehler, 'artikel-mit-einer-aussage-verworfen')
  return aussagen.length >= 2 ? aussagen : []
}
