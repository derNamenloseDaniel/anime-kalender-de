/**
 * **Anime2You-Tabellen und TV-Guide → Aussagen** (Scheibe 2 des Auftrags „Anime2You automatisch lesen“, 05.12.2026,
 * `daniel-zum-abarbeiten/berichte/anime2you-automatisch-2026-12-05.md`). Drei Formen, die der Blockleser
 * (`aussagen-anime2you.ts`) nicht kennt:
 *
 *   LEONINE Anime:                                          ← Kopf mit Verlag
 *   Titel Termin Format                                     ← Disc-Tabelle
 *   Neon Genesis Evangelion (Special Edition) 05.02. Blu-ray
 *
 *   Crunchyroll:
 *   Titel Alt Neu                                           ← Verschiebungsliste
 *   Sailor Moon – Staffel 2 (Limited Steelbook Edition) 06.11. 20.11.
 *
 *   Hell’s Paradise                                         ← TV-Guide: Titel, darunter die Zeile
 *   ProSieben FUN · Folge 7-8 · Montag um 20:55 Uhr
 *
 * Nur was in der Zeile steht, wird Aussage: keine erfundene Uhrzeit, keine Folgenzahl, keine Sprache. Der Tag des
 * TV-Guides kommt aus „KW 44/2026“ der Überschrift plus Wochentag und trägt `datumBedeutung: 'abgeleitet-kw'`.
 * Jeder Weg, auf dem eine Zeile nicht zur Aussage wird, steht mit Grund im Zähler (`Verwerfungen`).
 *
 * Zellen: Der Leser nimmt die Zeile als eine Textzeile („Titel 05.02. Blu-ray“, so liegen die Volltexte im Repo). Steht
 * jede Zelle auf einer eigenen Zeile (Kopf „Titel“ / „Termin“ / „Format“), liest er je drei Zeilen als eine Reihe.
 */
import { datumAus, konfidenz, zaehle, type Aussage, type Verwerfungen } from './aussagen.ts'

export interface ArtikelKopf { url: string; veroeffentlicht: string; ueberschrift: string }

const TAGE = 'Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag'
const WOCHENTAGE = TAGE.split('|')
const DATUM = String.raw`\d{1,2}\.\d{1,2}\.(?:\d{4})?`
const DISC_KOPF = /^Titel\s*Termin\s*Format$/
const VERSCHOBEN_KOPF = /^Titel\s*Alt\s*Neu$/
const DISC_ZEILE = new RegExp(String.raw`^(.+?)\s+(${DATUM})\s+(\S.{0,28})$`)
const VERSCHOBEN_ZEILE = new RegExp(String.raw`^(.+?)\s+(${DATUM}|\d{4})\s+(${DATUM}|\d{4})$`)
/** Verlagskopf der Tabelle; beendet zugleich die vorige Tabelle. */
const VERLAG = /^([^»«·]{2,60}):$/
/** Zeilen hinter der Tabelle (Fußnote, Urheberhinweis, Affiliate-Satz). */
const TABELLENENDE = /^(?:Hinweis:|©|i\s)/
/** Eine Reihe, die der Anbieter im TV-Guide über den Titel setzt — kein Titel. */
const KATEGORIE = /^(?:Pay-TV-Premiere|Free-TV-Premiere|Free-TV|Pay-TV|Neue Folge|Letzte Folge|Serienstart|Premiere|Highlight|Hinweis|Wiederholung)$/i
const TV_ZEILE = new RegExp(String.raw`^([^·]+?) · (?:(.+?)\s*(?:·|am)\s*|Ab\s+)?(${TAGE})\s+um\s+(\d{1,2}:\d{2})\s*Uhr\s*$`)
const KW = /\bKW\s*(\d{1,2})\s*\/\s*(\d{4})\b/
/** Tageslimit: ein Tag ohne Jahr im Text, der mehr als so viele Tage vor dem Artikel läge, gilt als unsicher (Jahresprobe, Bericht 05.12.). */
const JAHRESPROBE_TAGE = 60

/** Sender, die Anime2You in Überschriften nennt; längere Namen zuerst („TOGGO plus“ vor „TOGGO“). */
const SENDER = ['ProSieben MAXX', 'ProSieben FUN', 'TOGGO plus', 'TOGGO', 'RTLZWEI', 'RTL ZWEI', 'NITRO', 'Kabel Eins', 'ProSieben', 'SAT.1', 'Sky', 'ANIXE', 'Disney Channel', 'Nickelodeon']

/** Ganzes Wort, nicht Teilwort („Sky“ in „Whisky“). */
export function senderAusUeberschrift(ueberschrift: string): string | undefined {
  return SENDER.find((s) => new RegExp(String.raw`(?<![\p{L}\d])${s.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)}(?![\p{L}\d])`, 'iu').test(ueberschrift))
}

/** Montag der ISO-Kalenderwoche als ISO-Tag (Woche 1 enthält den 4. Januar). */
export function montagDerKw(kw: number, jahr: number): string {
  const vierter = new Date(Date.UTC(jahr, 0, 4))
  const montag1 = Date.UTC(jahr, 0, 4 - ((vierter.getUTCDay() + 6) % 7))
  return new Date(montag1 + (kw - 1) * 7 * 86_400_000).toISOString().slice(0, 10)
}

function plusTage(iso: string, tage: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + tage * 86_400_000).toISOString().slice(0, 10)
}

/** „Neon Genesis Evangelion (Special Edition)“, „Kaiju No.8 – Staffel 2 (Komplettbox)“ → Titel und alles, was dahinter steht. */
export function titelUndZusatz(roh: string): { titel: string; zusatz?: string } {
  const m = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(roh)
  const teile = (m ? m[1]! : roh).split(/\s+[–-]\s+/).map((t) => t.trim())
  const titel = teile[0]!
  const zusatz = teile.slice(1)
  if (m) {
    if (!zusatz.length && /^(?:Staffel|Season|Part|Teil|Cour)\b/i.test(m[2]!)) zusatz.push(m[2]!)
    else if (zusatz.length) zusatz[zusatz.length - 1] += ` (${m[2]})`
    else zusatz.push(m[2]!)
  }
  return { titel, ...(zusatz.length ? { zusatz: zusatz.join(' – ') } : {}) }
}

interface Tag { iso?: string; abgeleitet: boolean }

/** „05.02.“ → ISO; nur ein Jahr („2027“) oder ein Tag mehr als 60 Tage vor dem Artikel ohne Jahr im Text bleibt ohne Tag, gezählt. */
function tagAus(text: string, veroeffentlicht: string, z: Verwerfungen | undefined, art: string): Tag {
  if (/^\d{4}$/.test(text)) { zaehle(z, `${art}-nur-jahr`); return { abgeleitet: false } }
  const iso = datumAus(text, veroeffentlicht)
  if (!iso) { zaehle(z, `${art}-datum-ungueltig`); return { abgeleitet: false } }
  const ohneJahr = !/\d{4}/.test(text)
  if (ohneJahr && Date.parse(iso) < Date.parse(veroeffentlicht.slice(0, 10)) - JAHRESPROBE_TAGE * 86_400_000) {
    zaehle(z, `${art}-jahr-unsicher`)
    return { abgeleitet: true }
  }
  return { iso, abgeleitet: ohneJahr }
}

function discAussage(modus: 'disc' | 'verschoben', m: RegExpExecArray, kopf: ArtikelKopf, verlag: string | undefined, zeile: string, z: Verwerfungen | undefined): Aussage {
  const { titel, zusatz } = titelUndZusatz(m[1]!)
  const art = modus === 'disc' ? 'disc' : 'disc-verschoben'
  const neu = tagAus(m[modus === 'disc' ? 2 : 3]!, kopf.veroeffentlicht, z, art)
  let alt = modus === 'verschoben' ? tagAus(m[2]!, kopf.veroeffentlicht, z, `${art}-alt`) : undefined
  const gruende: string[] = []
  let datum = neu.iso
  /* Beide Jahre aus dem Artikeltag ergänzt und der „neue“ Termin liegt vor dem alten: eines der Jahre stimmt nicht, welches, steht nicht im Artikel. */
  if (alt?.iso && datum && alt.abgeleitet && neu.abgeleitet && datum < alt.iso) {
    zaehle(z, 'disc-verschoben-jahre-widersprechen-sich')
    gruende.push(`Jahre widersprechen sich (alt ${alt.iso}, neu ${datum}): Tage nicht übernommen`)
    datum = undefined
    alt = { abgeleitet: true }
  }
  if (neu.abgeleitet && datum) gruende.push('Jahr aus dem Artikeltag ergänzt')
  if (modus === 'verschoben' && !alt?.iso) gruende.push('alter Termin ohne belegten Tag')
  const a: Aussage = {
    quelle: { url: kopf.url, veroeffentlicht: kopf.veroeffentlicht, leser: 'anime2you-tabelle' },
    titel,
    ...(zusatz ? { zusatz } : {}),
    art,
    plattformen: ['disc'],
    ...(verlag ? { verlag } : {}),
    ...(datum ? { datum, datumBedeutung: 'genannt' as const } : {}),
    ...(alt?.iso ? { altDatum: alt.iso } : {}),
    ...(modus === 'disc' ? { format: m[3]!.trim() } : {}),
    deutsch: 'unklar',
    konfidenz: 0,
    gruende,
    zitat: zeile,
  }
  a.konfidenz = konfidenz(a, gruende)
  return a
}

function tvAussage(m: RegExpExecArray, titelZeile: string, zeile: string, kopf: ArtikelKopf, z: Verwerfungen | undefined): Aussage {
  const omu = /\s*\(OmU\)\s*$/i.test(titelZeile)
  const gruende: string[] = []
  const kw = KW.exec(kopf.ueberschrift)
  let datum: string | undefined
  if (kw) datum = plusTage(montagDerKw(Number(kw[1]), Number(kw[2])), WOCHENTAGE.indexOf(m[3]!))
  else zaehle(z, 'tv-ohne-kalenderwoche')
  if (datum) gruende.push(`Tag abgeleitet: KW ${kw![1]}/${kw![2]} und ${m[3]}`)
  else gruende.push('Tag nicht ableitbar: keine Kalenderwoche in der Überschrift')
  gruende.push(omu ? 'Titel trägt „(OmU)“' : 'deutscher Sender, aber keine Fassung genannt')
  const folge = m[2]?.trim() || undefined
  const a: Aussage = {
    quelle: { url: kopf.url, veroeffentlicht: kopf.veroeffentlicht, leser: 'anime2you-tabelle' },
    titel: titelZeile.replace(/\s*\(OmU\)\s*$/i, '').trim(),
    art: 'tv',
    plattformen: ['tv'],
    sender: m[1]!.trim(),
    ...(folge ? { folge } : {}),
    ...(datum ? { datum, datumBedeutung: 'abgeleitet-kw' as const } : {}),
    deutsch: omu ? 'nein' : 'unklar',
    zeit: m[4]!.padStart(5, '0'),
    konfidenz: 0,
    gruende,
    zitat: `${titelZeile}\n${zeile}`,
  }
  a.konfidenz = konfidenz(a, gruende)
  return a
}

/** Ein Artikel kann dieselbe Aussage zweimal tragen (Titel und Zusatz gleich): die erste bleibt, die zweite ergänzt ihr Zitat und zählt. */
function ohneDoppelte(liste: Aussage[], z: Verwerfungen | undefined): Aussage[] {
  const nach = new Map<string, Aussage>()
  for (const a of liste) {
    const k = `${a.titel}|${a.zusatz ?? ''}|${a.art}`
    const erste = nach.get(k)
    if (!erste) {
      nach.set(k, a)
      continue
    }
    zaehle(z, `${a.art}-doppelt-im-artikel`)
    erste.zitat += `\n${a.zitat}`
  }
  return [...nach.values()]
}

export function aussagenAusTabellen(zeilen: string[], kopf: ArtikelKopf, z?: Verwerfungen): Aussage[] {
  const raus: Aussage[] = []
  let verlag: string | undefined
  let modus: 'disc' | 'verschoben' | undefined
  let zellen = false
  for (let i = 0; i < zeilen.length; i++) {
    const zeile = zeilen[i]!
    const dreiKopf = zeile === 'Titel' && /^(?:Termin|Alt)$/.test(zeilen[i + 1] ?? '') && /^(?:Format|Neu)$/.test(zeilen[i + 2] ?? '')
    const fusioniert = dreiKopf ? `Titel ${zeilen[i + 1]} ${zeilen[i + 2]}` : zeile
    if (DISC_KOPF.test(fusioniert) || VERSCHOBEN_KOPF.test(fusioniert)) {
      modus = DISC_KOPF.test(fusioniert) ? 'disc' : 'verschoben'
      zellen = dreiKopf
      verlag = VERLAG.exec(zeilen[i - 1] ?? '')?.[1]?.trim()
      if (!verlag) zaehle(z, 'tabelle-ohne-verlagskopf')
      if (dreiKopf) i += 2
      continue
    }
    if (VERLAG.test(zeile)) { modus = undefined; continue }
    if (modus) {
      if (TABELLENENDE.test(zeile)) { modus = undefined; continue }
      const text = zellen ? zeilen.slice(i, i + 3).join(' ') : zeile
      const m = (modus === 'disc' ? DISC_ZEILE : VERSCHOBEN_ZEILE).exec(text)
      if (!m) { zaehle(z, `${modus === 'disc' ? 'disc' : 'disc-verschoben'}-zeile-unlesbar`); continue }
      raus.push(discAussage(modus, m, kopf, verlag, text, z))
      if (zellen) i += 2
      continue
    }
    if (!zeile.includes(' · ') || !/Uhr/.test(zeile)) continue
    const m = TV_ZEILE.exec(zeile)
    const davor = zeilen[i - 1]
    if (!m) { zaehle(z, 'tv-zeile-unlesbar'); continue }
    if (!davor || davor.includes(' · ') || KATEGORIE.test(davor) || davor.length > 120) { zaehle(z, 'tv-zeile-ohne-titel'); continue }
    raus.push(tvAussage(m, davor, zeile, kopf, z))
  }
  return ohneDoppelte(raus, z)
}
