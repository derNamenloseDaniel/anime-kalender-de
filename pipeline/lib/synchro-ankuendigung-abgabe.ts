/**
 * **Anime2You-Vorschläge „deutsche Synchro angekündigt, ohne Tag“ in `data/synchro-ankuendigungen.yaml`** (02.12.2026, Petals of Reincarnation:
 * KSM nannte Studio und „2027“, der Vorschlag blieb liegen). Kommt aus `anime2you-extraktion.ts --belege`; die Datei geht wie die Handbelege
 * über `quellen-pr.sh` als Pull Request raus. Jeder Vorschlag der Klasse (`istOhneTagFall`) wird Satz: Eintrag oder Verwurf mit Grund,
 * damit `pipeline/check-synchro-ohne-tag.ts` nichts liegen sieht; ein Verwurf, der auf den Katalog wartet, kann später ein Eintrag ersetzen. Angehängt wird nur, Kopf und vorhandene Sätze bleiben wörtlich stehen.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { synchroOhneTagGiltBis } from '../../shared/ankuendigung.ts'
import { PLATFORMS, type PlatformId } from '../../shared/types.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { nenntSynchro, ordneTitelZu, type KatalogTitel } from './synchro-beleg-auswahl.ts'
import {
  SYNCHRO_ANKUENDIGUNGEN_DATEI,
  synchroAnkuendigungenLaden,
  vorschlagSchluessel,
  wartetAufKatalog,
  type SynchroEintrag,
  type SynchroVerwurf,
} from './synchro-ankuendigungen.ts'

type Vorschlag = Pick<GespeicherterVorschlag, 'titel' | 'art' | 'sprache' | 'datum' | 'zitat' | 'plattform' | 'anbieter' | 'quelle' | 'veroeffentlicht'>
/** Was das Urteil liest; Art, Sprache und Tag prüft vorher `istOhneTagFall`. */
type Eingabe = Pick<Vorschlag, 'titel' | 'zitat' | 'plattform' | 'anbieter' | 'quelle' | 'veroeffentlicht'>
type Katalog = (KatalogTitel & { ankuendigung?: unknown })[]

/** Die Klasse: Disc oder Ankündigung, deutsche Sprache, kein Tag. Leser und Wächter fragen hier. */
export const istOhneTagFall = (v: Pick<Vorschlag, 'art' | 'sprache' | 'datum'>): boolean =>
  (v.art === 'disc' || v.art === 'ankuendigung') && v.sprache.startsWith('deutsch') && !v.datum

const MONATE = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember'
/** „18. Dezember 2026“, „18.12.“: das Zitat nennt doch einen Tag — dann ist es ein Termin, kein Fall ohne Tag. */
const TAG = new RegExp(`\\b\\d{1,2}\\.\\s*(?:\\d{1,2}\\.|(?:${MONATE})\\b)`, 'i')
/**
 * „Start: 9. Januar 2027 (OmU)“, „Start: Januar 2027 (OmU)“: der Tag gehört der Untertitelfassung, nicht der Synchro (Anime2You 1086051, 15.12.2026:
 * „Hinweis: Termin der deutschen Synchronfassung noch offen“). Solche Stellen zählen weder als Tag noch als Zeitraum der Synchro.
 */
const OMU_TAG = new RegExp(
  `(?:\\d{1,2}\\.\\s*\\d{1,2}\\.(?:\\s*\\d{2,4})?|(?:\\d{1,2}\\.\\s*)?(?:${MONATE})(?:\\s+\\d{4})?)\\s*\\((?:OmU|OmdU|Simulcast)\\)`,
  'gi',
)
const ohneOmuTag = (zitat: string): string => zitat.replace(OMU_TAG, ' ')
/** Der Zeitraum wörtlich: „Frühjahr 2027“, „1. Halbjahr 2027“, „Januar 2027“, „2027“. */
const ZEITRAUM = new RegExp(`(?:(?:Anfang|Mitte|Ende|Frühjahr|Frühling|Sommer|Herbst|Winter|\\d\\.\\s*(?:Halbjahr|Quartal)|${MONATE})\\s+)?20\\d\\d`)

/**
 * Der Zeitraum aus dem Termin-Kontext: hinter „Release:“, sonst das ganze Zitat, Titel in »…« nie („»Gundam 2020« Disc-Release: 2027“).
 * Nennt der Kontext zwei verschiedene Jahre, ist der Zeitraum nicht belegt: kein Feld, die Ankündigung gilt dann ein Jahr ab Quelle.
 */
export function zeitraumAus(zitat: string): string | undefined {
  const rein = ohneOmuTag(zitat)
  const kontext = (rein.split(/Release:/i)[1] ?? rein).replace(/»[^«]*«/g, '')
  if (new Set(kontext.match(/20\d\d/g)).size > 1) return undefined
  return kontext.match(ZEITRAUM)?.[0]
}

/**
 * Eintrag oder Grund, in der Reihenfolge der Prüfung: Tag, Synchro im Zitat, Titel, schon Deutsch, schon angekündigt (mit Tag oder,
 * am Tag des Artikels noch geltend, ohne Tag in `frueher`: sonst gäbe ein zweiter Artikel eine zweite Meldung), Anbieter.
 */
export function urteileOhneTag(v: Eingabe, katalog: Katalog, frueher: readonly SynchroEintrag[] = []): Omit<SynchroEintrag, 'titel' | 'quelle' | 'stand'> | { verworfen: string } {
  if (TAG.test(ohneOmuTag(v.zitat))) return { verworfen: 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)' }
  if (!nenntSynchro(v.zitat)) return { verworfen: 'Zitat nennt keine deutsche Synchro' }
  const t = ordneTitelZu(v.titel, katalog, v.plattform ?? undefined)
  if (typeof t === 'string') return { verworfen: t }
  if ((t.streams ?? []).some((s) => s.dub === true)) return { verworfen: `Titel ${t.id} hat schon eine deutsche Fassung` }
  if ((t as Katalog[number]).ankuendigung) return { verworfen: `Titel ${t.id} hat schon eine Ankündigung (data/ankuendigungen.yaml)` }
  const stand = v.veroeffentlicht.slice(0, 10)
  const schon = frueher.find((e) => e.anilistId === t.id && stand <= synchroOhneTagGiltBis(e.zeitraum, e.stand))
  if (schon) return { verworfen: `Titel ${t.id} hat schon eine Ankündigung ohne Tag (${schon.quelle})` }
  const anbieter = v.anbieter ?? (v.plattform ? PLATFORMS[v.plattform as PlatformId]?.name : undefined)
  if (!anbieter) return { verworfen: 'kein Anbieter genannt' }
  const zeitraum = zeitraumAus(v.zitat)
  return { anilistId: t.id, anbieter, ...(zeitraum ? { zeitraum } : {}), zitat: v.zitat }
}

/**
 * Ein wartender Verwurf als Vorschlag, sobald der echte Vorschlag nach `AUFBEWAHREN_TAGE` aus dem Anime2You-Bestand fiel: Titel, Zitat und Weg stehen am
 * Verwurf, der Tag der Quelle ist `stand`. Ohne Zitat bleibt er liegen (`nenntSynchro` findet nichts), der Wächter meldet ihn.
 */
const ausVerwurf = (s: SynchroVerwurf): Eingabe => ({
  titel: s.titel,
  quelle: s.quelle,
  zitat: s.zitat ?? '',
  anbieter: s.anbieter ?? null,
  plattform: s.plattform ?? null,
  veroeffentlicht: s.stand,
})

/** Zitat und Weg am wartenden Verwurf, damit `ausVerwurf` ihn auch ohne den Vorschlag neu bewerten kann. */
const mitEingaben = (v: Eingabe): Pick<SynchroVerwurf, 'zitat' | 'anbieter' | 'plattform'> => ({
  zitat: v.zitat,
  ...(v.anbieter ? { anbieter: v.anbieter } : {}),
  ...(v.plattform ? { plattform: v.plattform } : {}),
})

export interface OhneTagErgebnis {
  neu: SynchroEintrag[]
  verworfen: SynchroVerwurf[]
}

/**
 * Hängt jeden noch nicht geführten Vorschlag der Klasse an die Datei unter `wurzel` an (Schlüssel Artikel + Titel, auch innerhalb des Laufs nur einmal).
 * Ein Verwurf, der auf den Katalog wartet (`wartetAufKatalog`), wird neu bewertet, auch wenn sein Vorschlag schon aus dem Bestand fiel (`ausVerwurf`);
 * nur ein Eintrag wird angehängt und ersetzt ihn.
 * Danach liest der Lader die Datei; bricht er ab, kommt der alte Stand zurück und der Fehler geht weiter.
 */
export function gibSynchroAnkuendigungenAb(o: { vorschlaege: Vorschlag[]; wurzel: string; katalog: Katalog }): OhneTagErgebnis {
  const pfad = resolve(o.wurzel, SYNCHRO_ANKUENDIGUNGEN_DATEI)
  const alt = existsSync(pfad) ? readFileSync(pfad, 'utf8') : ''
  const vorher = synchroAnkuendigungenLaden(o.wurzel)
  const wartend = new Set(vorher.verworfen.filter((s) => wartetAufKatalog(s.verworfen)).map(vorschlagSchluessel))
  const bekannt = new Set([...vorher.eintraege, ...vorher.verworfen].map(vorschlagSchluessel).filter((k) => !wartend.has(k)))
  const erg: OhneTagErgebnis = { neu: [], verworfen: [] }
  const ausDatei = vorher.verworfen.map(ausVerwurf) // endgültige Verwürfe stehen in `bekannt` und fallen unten heraus
  for (const v of [...o.vorschlaege.filter(istOhneTagFall), ...ausDatei]) {
    if (bekannt.has(vorschlagSchluessel(v))) continue
    bekannt.add(vorschlagSchluessel(v))
    const kopf = { titel: v.titel, quelle: v.quelle, stand: v.veroeffentlicht.slice(0, 10) }
    const urteil = urteileOhneTag(v, o.katalog, [...vorher.eintraege, ...erg.neu])
    if (!('verworfen' in urteil)) erg.neu.push({ ...kopf, ...urteil })
    else if (!wartend.has(vorschlagSchluessel(v))) erg.verworfen.push({ ...kopf, verworfen: urteil.verworfen, ...(wartetAufKatalog(urteil.verworfen) ? mitEingaben(v) : {}) })
  }
  const saetze = [...erg.neu, ...erg.verworfen]
  if (!saetze.length) return erg
  writeFileSync(pfad, `${alt}${alt && !alt.endsWith('\n') ? '\n' : ''}${yaml.dump(saetze, { lineWidth: -1, quotingType: '"' })}`, 'utf8')
  try {
    synchroAnkuendigungenLaden(o.wurzel)
  } catch (fehler) {
    writeFileSync(pfad, alt, 'utf8')
    throw fehler
  }
  return erg
}

/** Vorschläge der Klasse ohne Satz in der Datei (weder Eintrag noch Verwurf): was der Wächter `check-synchro-ohne-tag.ts` meldet. */
export function offeneOhneTag(vorschlaege: Vorschlag[], saetze: { eintraege: SynchroEintrag[]; verworfen: SynchroVerwurf[] }): Vorschlag[] {
  const gefuehrt = new Set([...saetze.eintraege, ...saetze.verworfen].map(vorschlagSchluessel))
  return vorschlaege.filter((v) => istOhneTagFall(v) && !gefuehrt.has(vorschlagSchluessel(v)))
}

/** Abschnitt für `belege.md`: was neu angekündigt ist und was mit welchem Grund liegen bleibt. */
export function ohneTagBericht(erg: OhneTagErgebnis): string {
  if (!erg.neu.length && !erg.verworfen.length) return ''
  return [
    '',
    `### Synchro angekündigt ohne Tag: ${erg.neu.length} neu, ${erg.verworfen.length} verworfen`,
    ...erg.neu.map((e) => `- ${e.titel} (${e.anilistId}): ${e.anbieter}${e.zeitraum ? `, ${e.zeitraum}` : ''} — ${e.quelle}`),
    ...erg.verworfen.map((e) => `- ${e.titel}: verworfen, ${e.verworfen} — ${e.quelle}`),
    '',
  ].join('\n')
}
