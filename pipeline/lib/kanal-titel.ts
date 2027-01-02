/**
 * Ein Kanal-Titel belegt keine deutsche Synchro (Daniel, 11.10.2026: Hell Mode stand mit „Auf Deutsch, Prime Video
 * ✓ Deutsch“ da, bei ADN gibt es den Titel nur mit Untertiteln).
 *
 * Bei einem Kanal-Abo (ADN, aniverse, Crunchyroll über Prime) zeigt Amazon die Sprachen des Kanals, nicht die der Folge
 * (Kill Blue: Amazon 12 deutsche Folgen, ADN und Netflix je 4). Die Erweiterung schreibt solche Meldungen mit der Warnung
 * „Kanal-Titel“ in die Notiz. Das Urteil `dub: true` darin ist Amazons Angabe und damit kein Beleg; es wird beim Lesen
 * weggelassen und die Zeile mit `kanalOhneBeleg` gekennzeichnet. Sie bleibt als Adressbeleg (Seite, Kanal, Zugang) und
 * damit die Pille auf „🇩🇪 ?“ stehen. Auch jede andere Stelle, die aus derselben Amazon-Angabe ein Ja ableitet
 * (Urteil aus Stufe 3), lässt diese Adressen aus.
 *
 * Eine zweite, unabhängige Quelle hebt das auf: das Feld `zweiteQuelle` (dasselbe wie beim Nein).
 */
import { amazonTitelAdresse } from './amazon-adresse.ts'
import { adressKern, urteilVon, type DubCheck } from './dub-confirmed.ts'
import { hatDeutschenTon } from '../../shared/sprachen-ton.ts'

/** Trägt der Beleg die Kanal-Warnung der Erweiterung? */
export const istKanalTitel = (c: Pick<DubCheck, 'note'>): boolean => /Kanal-Titel/.test(c.note ?? '')

/** Der Beleg ohne Amazons Sprachangabe, wenn sie auf einem Kanal-Titel ohne zweite Quelle steht; sonst unverändert. */
export function ohneKanalSprache(c: DubCheck): DubCheck {
  if (!istKanalTitel(c) || c.zweiteQuelle) return c
  const sagtDeutsch = c.dub === true || Boolean(c.dubRanges?.some((r) => r.dub))
  if (!sagtDeutsch) return c
  const { dub: _dub, dubRanges: _bereiche, ...rest } = c
  return { ...rest, kanalOhneBeleg: true }
}

/** Schlüssel „Titel|Adresskern": eine Seite kann mehreren Titeln gehören, betroffen ist nur der Titel mit dem Kanal-Beleg. */
export const kanalSchluessel = (titelId: number, url: string | undefined): string => `${titelId}|${adressKern(url)}`

/**
 * Die Schlüssel (Titel und Amazon-Adresse), deren deutsche Tonspur nur Amazons Angabe auf einem Kanal-Titel ist, dazu je Eintrag die gelesene Seite:
 * Ein Weg aus den Rohfolgen trägt die Seite als Adresse, und die kann von der Adresse des Belegs abweichen (153 von 673 Merklisten-Einträgen, 19.10.2026).
 */
export function kanalAdressenOhneBeleg(checks: DubCheck[]): Set<string> {
  const kanal = checks.filter((c) => c.kanalOhneBeleg && c.dub !== true && c.url)
  return new Set(kanal.flatMap((c) => [kanalSchluessel(c.anilistId, c.url), `${c.anilistId}|${belegSeitenKern(c)}`]))
}

/**
 * Die Adressen, an denen das Urteil aus Stufe 3 (je Titel und Anbieter, ohne Adresse) kein Ja setzen darf: Kanal-Seiten ohne Beleg und Seiten,
 * an denen wir selbst **kein** Deutsch gelesen haben (`kanalMessung: nein`). Das Ja stammt dann von einer anderen Seite desselben Anbieters
 * (Yu-Gi-Oh! 5D’s: Prime-Ausgabe deutsch, Crunchyroll-Kanal Japanisch und Englisch, 22.12.2026). Der Weg bleibt und sagt „🇩🇪 ?“.
 */
export function kanalAdressenOhneUrteil(checks: DubCheck[]): Set<string> {
  const nein = checks.filter((c) => c.kanalMessung === 'nein' && c.dub !== true && c.url)
  return new Set([...kanalAdressenOhneBeleg(checks), ...nein.map((c) => kanalSchluessel(c.anilistId, c.url))])
}

/**
 * Wie `kanalAdressenOhneBeleg`, aber nur Seiten ohne jede eigene Aussage zu genau dieser Adresse (weder Ja noch Nein noch „nicht verfügbar“).
 * Das Nein kann in einer anderen Zeile stehen: Zur selben Adresse zählt es, wenn es gleich alt oder jünger ist
 * (There’s No Freaking Way, 28.12.2026: stumme Zeile aus `kanal-seiten.json` neben dem Handbeleg `dub: false`).
 */
export function kanalAdressenOhneAussage(checks: DubCheck[]): Set<string> {
  const neinAm = new Map<string, string>()
  for (const c of checks) {
    if (!c.url || (c.dub !== false && c.available !== false)) continue
    const k = kanalSchluessel(c.anilistId, c.url)
    const am = c.checkedAt ?? ''
    if (am >= (neinAm.get(k) ?? '')) neinAm.set(k, am)
  }
  const stumm = checks.filter((c) => c.kanalOhneBeleg && c.dub === undefined && c.available === undefined && c.url)
  const offen = stumm.filter((c) => {
    const nein = neinAm.get(kanalSchluessel(c.anilistId, c.url))
    return nein === undefined || nein < (c.checkedAt ?? '')
  })
  return new Set(offen.map((c) => kanalSchluessel(c.anilistId, c.url)))
}

const kanalMengen = new WeakMap<DubCheck[], Set<string>>()

/** `kanalAdressenOhneBeleg()` einmal je Belegliste: Der Bau fragt es je Weg und je Rohmeldung. */
function kanalMenge(checks: DubCheck[]): Set<string> {
  if (!kanalMengen.has(checks)) kanalMengen.set(checks, kanalAdressenOhneBeleg(checks))
  return kanalMengen.get(checks)!
}

/**
 * Rückfall von `belegFuer()` (09-1-belege.ts), wenn kein Beleg die Adresse nennt: bei einem einzigen Weg der jüngste Beleg als Korrektur,
 * ab zwei Wegen keiner. Eine Kanal-Zeile ohne Aussage hält ihre Adresse: Das Nein einer fremden Adresse gilt für sie nicht
 * (Goblin Slayer II, JoJo Diamond is Unbreakable, 12.10.2026). Dasselbe gilt für eine Amazon-Suchadresse: Das Nein zu einer genannten
 * Seite sagt nichts über die Suche (Ragna Crimson, 12.11.2026: das Nein zu B0F1XK58VQ entfernte die Suche, B0D75XMMB1 ging mit verloren).
 * Und für „diese Seite ist in der Region gesperrt“ bei jeder anderen Adresse (Fairy Tail, 01.01.2027: die Sperre von B0BZZQ2HGZ entfernte
 * B0CHQFTP1B, wo es die Staffeln 2–9 zu kaufen gibt).
 */
export function belegOhneGenaueAdresse(liste: DubCheck[], anzahlWege: number, alleChecks: DubCheck[], titelId: number, url: string | undefined): DubCheck | undefined {
  if (url && kanalMenge(alleChecks).has(kanalSchluessel(titelId, url))) return undefined
  if (anzahlWege > 1) return undefined
  const suche = !!url && /amazon\.[a-z.]+\/s\?/i.test(url)
  const uebertragbar = liste.filter((c) => !sperrtNurAndereSeite(c, url)).filter((c) => !c.urteilDerSeite)
  return suche ? uebertragbar.find((c) => !(c.url && (c.available === false || c.dub === false))) : uebertragbar[0]
}

/**
 * Ein Nein, das nur die Sperre der gelesenen Seite misst (`regionsperre=` in der Notiz der Erweiterung), nicht den Ton und nicht den Anbieter.
 * Sagt eine zweite Quelle „kein Deutsch“, gilt das Nein weiter für den Anbieter (Kakushite! Makina-san!!, JustWatch). Nennt der Beleg `url` als
 * zweite Adresse derselben Seite (`auchUnter`), meint die Sperre auch sie (A Certain Magical Index: The Miracle of Endymion).
 */
const sperrtNurAndereSeite = (c: DubCheck, url: string | undefined): boolean =>
  Boolean(c.url) && !(c.auchUnter && adressKern(amazonTitelAdresse(c.auchUnter)) === adressKern(url)) && !c.zweiteQuelle && urteilVon(c) === 'nein' && (c.note ?? '').includes('regionsperre=')

/** Die Seite, die die Notiz eines Belegs ausdrücklich nennt („Amazon-Seite <ASIN>“). */
export const notizSeite = (c: Pick<DubCheck, 'note'>): string | undefined => /Amazon-Seite ([A-Za-z0-9]+)/.exec(c.note ?? '')?.[1]

/** Die Amazon-Seite, die ein Beleg beschreibt: die genannte, sonst seine Adresse. */
export function belegSeitenKern(c: Pick<DubCheck, 'note' | 'url'>): string {
  const asin = notizSeite(c)
  if (asin) return adressKern(`https://www.amazon.de/dp/${asin}`)
  return adressKern(c.url)
}

/** Die Schlüssel (Titel und gelesene Seite), deren Deutsch nur Amazons Angabe auf einem Kanal-Titel ist. */
export function kanalSeitenOhneBeleg(checks: DubCheck[]): Set<string> {
  return new Set(checks.filter((c) => c.kanalOhneBeleg && c.dub !== true && c.url).map((c) => `${c.anilistId}|${belegSeitenKern(c)}`))
}

const kanalSeitenMengen = new WeakMap<DubCheck[], Set<string>>()

function kanalSeitenMenge(checks: DubCheck[]): Set<string> {
  if (!kanalSeitenMengen.has(checks)) kanalSeitenMengen.set(checks, kanalSeitenOhneBeleg(checks))
  return kanalSeitenMengen.get(checks)!
}

/** Ist diese Rohfolgen-Gruppe eine Kanal-Seite? Je gelesener Seite; nur ohne gelesene Seite zählt die Prüflisten-Adresse, eine Suchadresse dann nie. */
function istKanalGruppe(titelId: number, gruppe: { seite?: string | null; url: string }, alleChecks: DubCheck[]): boolean {
  if (gruppe.seite) return kanalSeitenMenge(alleChecks).has(`${titelId}|${adressKern(amazonTitelAdresse(gruppe.seite))}`)
  if (/amazon\.[a-z.]+\/s\?/i.test(gruppe.url)) return false
  return kanalMenge(alleChecks).has(kanalSchluessel(titelId, gruppe.url))
}

/**
 * Belegt eine gemeldete Folgenliste (`prime-zugeordnet.json`) Deutsch? `undefined`: keine Folge nennt Deutsch. `false`: Deutsch steht da, aber auf
 * einer Kanal-Seite (`gruppe`, null bei anderen Anbietern) — Amazon führt dort je Folge die Sprachen des Kanals, die Rohmeldung ist dieselbe
 * Angabe wie der Handbeleg. Unter einer Kanal-Adresse liegen auch Seiten ohne Kanal, deshalb zählt die gelesene Seite, nicht die Prüflisten-Adresse.
 * Der Verweis selbst bleibt (Adresse, Kanal), nur das Häkchen entfällt.
 */
export function rohDeutsch(folgen: { sprachen: string[] }[], titelId: number, gruppe: { seite?: string | null; url: string } | null, alleChecks: DubCheck[]): boolean | undefined {
  if (!folgen.some((f) => hatDeutschenTon(f.sprachen))) return undefined
  return !(gruppe && istKanalGruppe(titelId, gruppe, alleChecks))
}

/**
 * Sagt eine Kanal-Meldung nichts Neues? Ohne Ja, ohne Folgenbefund (`eigene` = Zahl der Bereiche), auf einer bekannten Adresse ohne eigene
 * Amazon-Kennung: `fetch-pruefungen.ts` lässt sie aus, sie würde nur einen jüngeren Beleg verdecken.
 */
export function kanalOhneAussage(
  weg: unknown,
  gruppe: { befund?: string; notiz?: string | null }[],
  echteAdresse: unknown,
  bekannt: boolean,
  eigene: number,
): boolean {
  return (
    !weg &&
    !gruppe.some((x) => x.befund === 'dub') &&
    !echteAdresse &&
    bekannt &&
    !eigene &&
    gruppe.some((x) => /Kanal-Titel/.test(x.notiz ?? ''))
  )
}

/**
 * Adresskerne, auf denen ein Kanal-Ja steht, das der Lader weggelassen hat: Eine neue Messung dort wird geschrieben, auch ein Nein.
 * Eine jüngere Nein-Messung hat das Ja abgelöst (`verschmelze()` behält `kanalOhneBeleg` des älteren Eintrags): Die Adresse zählt dann
 * nicht mehr, sonst schriebe jede weitere Nein-Meldung einen neuen Block ohne neue Aussage (12.10.2026).
 */
export function kanalJaAdressKerne(checks: DubCheck[], nachmessung: ReadonlySet<string> = new Set()): Set<string> {
  const ja = checks.filter((c) => c.kanalOhneBeleg && c.url && c.kanalMessung !== 'nein')
  /*
    **Eine offene Nachmessung (`kanal: true` in `erneut-melden.yaml`) zählt wie ein Kanal-Ja** (06.12.2026): Railgun S trug eine
    `zweiteQuelle`, deshalb stand die Adresse nicht in der Menge, `kanalOhneAussage()` ließ das Nein aus, und die Meldung wurde
    abgehakt, ohne die Wiedervorlage zu schließen. Die Wiedervorlage fragt ausdrücklich nach dieser Adresse; ihre Antwort, auch ein
    Nein, wird geschrieben. Eine jüngere Nein-Messung löst sie ab wie oben.
  */
  const gefragt = checks.filter((c) => c.url && istKanalTitel(c) && c.kanalMessung !== 'nein' && nachmessung.has(nachmessungsSchluessel(c.anilistId, c.platform)))
  return new Set([...ja, ...gefragt].map((c) => adressKern(c.url)))
}

/** Schlüssel „Titel|Anbieter“ einer offenen Kanal-Nachmessung. */
export const nachmessungsSchluessel = (titelId: number, plattform: string | undefined): string => `${titelId}|${plattform}`

/** Die offenen Kanal-Nachmessungen („Titel|Anbieter“) aus den Einträgen von `data/erneut-melden.yaml`: offen heißt, kein Beleg trägt `checkedAt >= seit` (wie in `tools/verdacht.mjs`). */
export function offeneKanalNachmessungen(liste: { anilistId?: number; platform?: string; seit?: string; kanal?: boolean }[], checks: DubCheck[]): Set<string> {
  const offen = liste.filter(
    (w) =>
      w.kanal &&
      w.anilistId !== undefined &&
      !checks.some((c) => c.anilistId === w.anilistId && c.platform === w.platform && String(c.checkedAt ?? '') >= String(w.seit ?? '')),
  )
  return new Set(offen.map((w) => nachmessungsSchluessel(w.anilistId!, w.platform)))
}

/**
 * Überholt eine jüngere Kanal-Messung mit Folgen ein älteres „nicht verfügbar“ derselben Adresse? Dann fällt nur `available: false` weg:
 * Der Weg entsteht als Adressbeleg (🇩🇪 ?), nie als Synchro-Ja; ein `dub: false` der älteren Zeile bleibt ein Nein. Die jüngere Zeile trägt nie `dub` (der Lader hat es gestrichen, `ohneKanalSprache`).
 */
export function kanalJaUeberholtNein(alt: DubCheck, neu: DubCheck): boolean {
  if (!neu.kanalOhneBeleg || neu.kanalMessung !== 'ja' || neu.available === false) return false
  return alt.available === false && (alt.checkedAt ?? '') < (neu.checkedAt ?? '')
}
