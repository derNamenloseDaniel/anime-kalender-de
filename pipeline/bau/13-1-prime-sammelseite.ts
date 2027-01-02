import type { FranchiseMember } from '../../shared/franchise-typ.ts'
import type { StreamLink, Title, WatchLink } from '../../shared/types.ts'
import { SUCHADRESSE } from '../lib/amazon-adresse.ts'
import type { IstTot } from '../lib/adresse-tot.ts'
import { adressGleich, adressKern, ladeHandbelege, neinHandbelege, roheHandbelege, wegVerneint, type DubCheck } from '../lib/dub-confirmed.ts'
import { adresseVerneint } from '../lib/prime-meldung-riegel.ts'
import { primeGti, type GtiBelegt } from '../lib/prime-gleiche-gti.ts'
import { messungJeSeite, titelDerSammelseite, type Abschnitt, type SammelBeleg, type SeitenTon } from '../lib/prime-sammelseite.ts'
import { gezeigteSeiten } from '../lib/prime-seite-andere-staffel.ts'
import { log, readJson } from '../lib/util.ts'
import { kanalImNamen } from './13-1-weg-adresse-bezugsweg.ts'
import { vermerkeGeteilteAdressen } from './geteilte-adressen.ts'

/** Was eine Runde mit den Titeln getan hat, denen auf einer Sammelseite der Weg fehlte; jeder landet in genau einem Zähler. */
export interface SammelseitenBilanz {
  /** „Titel Seite von–bis“ je neuem Weg, mit „deutsch“, wo der Ton gemessen ist. */
  neu: string[]
  /** Der Titel zeigt dasselbe Angebot schon unter einer anderen Adresse. */
  schonGezeigt: number
  /** Zwei Prime-Wege stehen schon, mehr legt auch `09-3-0` nicht an. */
  voll: number
  /** Handbeleg oder Linkprüfung spricht gegen den Weg. */
  verneint: number
  /** Auf der Seite sind nicht alle Folgen deutsch: Was ein weiterer Titel dort zu hören bekommt, ist nicht gemessen. */
  ohneDeutsch: number
}

export interface SammelseitenQuellen {
  /** Die Reihen samt Teilen ohne deutsche Fassung (`franchises.json`). */
  reihen: readonly (readonly FranchiseMember[])[]
  /** Die Zeilen aus `data/dub-confirmed.yaml`, unverschmolzen. */
  belege: readonly SammelBeleg[]
  /** Dieselben Belege, wie sie der Lader herausgibt (für das Nein am Titel). */
  checks: DubCheck[]
  gtiBelegt: GtiBelegt
  istTot: IstTot
}

interface Quelle {
  weg: StreamLink
  am: string
  ton: SeitenTon
  abschnitte: Abschnitt[]
}

const istPrimeWeg = (s: StreamLink): boolean => s.platform === 'primevideo' && !s.entferntAm

const seiteDesWegs = (s: StreamLink): string => gezeigteSeiten({ id: 0, streams: [s] })[0] ?? ''

type Angebot = Pick<StreamLink, 'zugang' | 'imPrimeAbo'> & { kanaele: string[] }

const angebotDesWegs = (s: StreamLink): Angebot => ({
  zugang: s.zugang,
  imPrimeAbo: s.imPrimeAbo,
  kanaele: [s.kanal, ...(s.kanaele ?? [])].flatMap((k) => k?.toLowerCase() ?? []),
})

const angebotDesBezugswegs = (w: WatchLink): Angebot[] => {
  const kanal = w.kind === 'stream' ? kanalImNamen(w.name) : undefined
  return kanal ? [{ zugang: w.zugang, kanaele: [kanal.toLowerCase()] }] : []
}

/** Nennt `da` schon, was `neu` nennen würde: denselben Kauf, das Prime-Abo oder jeden seiner Kanäle? Ein Abo ohne Angabe gilt als dasselbe. */
function nenntSchon(da: Angebot, neu: Angebot): boolean {
  if (da.zugang === 'kauf' || neu.zugang === 'kauf') return da.zugang === neu.zugang
  if (da.imPrimeAbo || !da.kanaele.length) return true
  return !neu.imPrimeAbo && neu.kanaele.every((k) => da.kanaele.includes(k))
}

/** Steht dasselbe Angebot schon am Titel: unter dieser Adresse, derselben Ausgabe (gti) oder mit gleichem Zugang? */
function schonGezeigt(t: Title, neu: StreamLink, gtiBelegt: GtiBelegt): boolean {
  const gti = primeGti(neu, gtiBelegt)
  const gleich = (w: { url: string }): boolean => adressGleich(w.url, neu.url) || (gti !== undefined && primeGti(w, gtiBelegt) === gti)
  const wege = t.streams.filter(istPrimeWeg)
  const bezugswege = t.watchLinks ?? []
  if ([...wege, ...bezugswege].some(gleich)) return true
  return [...wege.map(angebotDesWegs), ...bezugswege.flatMap(angebotDesBezugswegs)].some((da) => nenntSchon(da, angebotDesWegs(neu)))
}

/** Die Prime-Wege, deren Seite nach der Folgensumme mehrere Titel der Reihe umfasst; zuerst die mit gemessenem Ton, dann die jüngsten. */
function sammelseiten(titles: readonly Title[], { belege, reihen }: SammelseitenQuellen): Quelle[] {
  const messungen = messungJeSeite(belege)
  const reiheVon = new Map(reihen.flatMap((r) => r.map((t) => [t.id, r] as const)))
  const quellen = titles.flatMap((t) =>
    t.streams.filter((s) => istPrimeWeg(s) && s.dub !== false && !SUCHADRESSE.test(s.url)).flatMap((weg) => {
      const m = messungen.get(seiteDesWegs(weg))
      if (!m || !t.episodes || m.folgen <= t.episodes) return []
      const abschnitte = titelDerSammelseite(t.id, m.folgen, m.am, reiheVon.get(t.id) ?? [])
      return abschnitte ? [{ weg, am: m.am, ton: m.ton, abschnitte }] : []
    }),
  )
  return quellen.sort((a, b) => Number(b.ton === 'deutsch') - Number(a.ton === 'deutsch') || b.am.localeCompare(a.am))
}

/** Der Weg für einen weiteren Titel derselben Seite: Adresse, Zugang und Kanäle der Seite, sein Abschnitt, und Deutsch nur, wo es gemessen ist. */
function wegFuer({ weg, ton }: Quelle, { von, bis }: Abschnitt): StreamLink {
  const neu: StreamLink = { platform: weg.platform, url: weg.url, teilBereich: { von, bis } }
  if (weg.seite) neu.seite = weg.seite
  if (weg.zugang) neu.zugang = weg.zugang
  if (weg.kanal) neu.kanal = weg.kanal
  if (weg.kanaele) neu.kanaele = [...weg.kanaele]
  if (weg.imPrimeAbo) neu.imPrimeAbo = weg.imPrimeAbo
  if (ton === 'deutsch') Object.assign(neu, { dub: true, dubRanges: [{ from: 1, to: bis - von + 1, dub: true }] })
  return neu
}

/**
 * **Eine Prime-Seite mit zwei Staffeln ist der Weg zu beiden** (02.01.2027, The Devil Is a Part-Timer! II – Teil 2 und The Asterisk War II: kein
 * Weg zu dieser Seite, obwohl die Folgen dort beim anderen Teil liegen). Bei Crunchyroll (`09-4-2-1`) und Netflix gab es diese Weitergabe, bei
 * Prime nicht: `09-3-0` legt einen Weg nur an dem Titel an, den die Meldung nennt.
 *
 * Welche Titel die Seite umfasst, sagt `titelDerSammelseite`. Der Folgenbereich steht als `teilBereich` am neuen Weg. Ohne gemessenen Ton bleibt
 * die Sprache offen; den Kanal-Weg beurteilt danach `kanalErbtVomAnbieter` wie jeden anderen.
 */
export function gibPrimeSammelseitenWeiter(titles: readonly Title[], quellen: SammelseitenQuellen): SammelseitenBilanz {
  const { checks, gtiBelegt, istTot } = quellen
  const jeId = new Map(titles.map((t) => [t.id, t]))
  const nein = neinHandbelege(checks)
  const z: SammelseitenBilanz = { neu: [], schonGezeigt: 0, voll: 0, verneint: 0, ohneDeutsch: 0 }
  for (const quelle of sammelseiten(titles, quellen)) {
    for (const abschnitt of quelle.abschnitte) {
      const t = jeId.get(abschnitt.id)
      if (!t || t.streams.includes(quelle.weg)) continue // ein Teil nur aus dem Katalog hat keine eigene Seite im Bestand
      const neu = wegFuer(quelle, abschnitt)
      if (schonGezeigt(t, neu, gtiBelegt)) z.schonGezeigt++
      else if (quelle.ton === 'gemischt' || quelle.ton === 'ohne') z.ohneDeutsch++
      else if (t.streams.filter(istPrimeWeg).length >= 2) z.voll++
      else if (istTot(neu.url) || wegVerneint(nein, t.id, 'primevideo', neu.url) || adresseVerneint(checks, t.id, 'primevideo', neu.url)) z.verneint++
      else {
        t.streams.push(neu)
        z.neu.push(`${t.id} ${seiteDesWegs(neu)} ${abschnitt.von}–${abschnitt.bis}${neu.dub ? ' deutsch' : ''}`)
      }
    }
  }
  if (z.neu.length) vermerkeGeteilteAdressen(titles)
  return z
}

/**
 * Die Prüftage der weitergegebenen Wege mit Deutsch als `titel|adressKern`, wie `handQuelle` (`beleg-art.ts`) sie je Titel führt: Die ganze Seite
 * ist gemessen, nur der Beleg nennt den anderen Titel. Ohne diesen Eintrag hieße der Weg „an dieser Seite nicht geprüft“.
 */
export function belegteSammelseiten(titles: readonly Title[], belege: readonly SammelBeleg[]): Map<string, string> {
  const messungen = messungJeSeite(belege)
  const geteilt = titles.flatMap((t) => (t.streams ?? []).filter((s) => istPrimeWeg(s) && s.teilBereich && s.dub === true && !s.dubAbgeleitet).map((s) => ({ t, s, m: messungen.get(seiteDesWegs(s)) })))
  return new Map(geteilt.flatMap(({ t, s, m }) => (m?.ton === 'deutsch' ? [[`${t.id}|${adressKern(s.url)}`, m.am] as const] : [])))
}

/**
 * Der Bau-Schritt mit den Dateien des Repos; läuft nach den Kanälen und Zugängen (`13-1`) und vor dem Ton der Kanal-Wege. Die Reihen sind die des
 * vorigen Baus: Nur dort stehen auch die Teile ohne deutsche Fassung, und dieser Lauf schreibt sie erst danach (`13-4`).
 */
export function gibPrimeSammelseitenImBauWeiter(titles: readonly Title[], istTot: IstTot): void {
  const reihen = Object.values(readJson<Record<string, FranchiseMember[]>>('public/data/franchises.json', {}))
  const gtiBelegt = readJson<GtiBelegt>('data/amazon-gti-belegt.json', {})
  const z = gibPrimeSammelseitenWeiter(titles, { reihen, belege: roheHandbelege(), checks: ladeHandbelege(), gtiBelegt, istTot })
  log(
    `Prime-Sammelseiten: ${z.neu.length} Titel bekommen den Weg ihrer Geschwisterstaffel (${z.neu.join(', ') || 'keiner'}); ` +
      `nicht weitergegeben: ${z.schonGezeigt} mit demselben Angebot, ${z.ohneDeutsch} von einer Seite nicht ganz auf Deutsch, ${z.voll} mit zwei Prime-Wegen, ${z.verneint} verneint oder tot`,
  )
}
