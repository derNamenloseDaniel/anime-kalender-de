/**
 * DD-56 (Issue 7938): Eine Meldung sagt „neu“ oder „endlich“, die Geschichte des Titels belegt aber einen früheren deutschen Stream.
 * Hält `news.json` gegen `geschichte.json`; das Urteil ist dasselbe, mit dem der Bau die Meldung berichtigt (`lib/titel-geschichte.ts`).
 *
 * DD-61 (Issue 8043): Der jüngste Eintrag der Geschichte je Titel und Anbieter widerspricht den Wegen des Bestands. Zurück oder gestartet,
 * aber kein Weg mit deutschem Ton (höchstens `FRISCH_TAGE` alt, Älteres wird nur gezählt); oder abgegangen, der Bestand zeigt weiter Deutsch.
 * Verglichen wird dasselbe Angebot: Ein Kanal-Eintrag braucht einen Weg, der den Kanal nennt; ein Abgang ohne Kanal widerspricht Kanal-Wegen nicht.
 */
import { fruehererStreamBelegt, sagtErstmals } from '../../pipeline/lib/titel-geschichte.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'
import { PLATFORMS, type GeschichteEintrag, type StreamLink, type Title } from '../../shared/types.ts'

export function erstmalsTrotzGeschichte(b: Bestand): Regel {
  const belegt = fruehererStreamBelegt(b.geschichten ?? {})
  const titel = new Map(b.titles.map((t) => [t.id, t]))
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const e of b.news)
    for (const m of e.meldungen) {
      if (!sagtErstmals(m)) continue
      geprueft++
      if (!belegt(e, m)) continue
      const id = m.teilId ?? e.titelId
      const t = titel.get(id)
      treffer.push({
        schluessel: `${id}|${e.am}|${m.art}`,
        text: `${t ? titelName(t) : e.titel}: Meldung vom ${e.am} sagt „neu“ oder „Nach N Jahren“, die Geschichte belegt einen früheren deutschen Stream`,
        ...(t ? { ort: `/t/${t.slug}/` } : {}),
      })
    }
  return regel('DD-56', 'Meldung sagt „neu“ trotz früherem deutschem Stream', 'Besucher liest „erstmals“ oder „endlich“ zu etwas, das es schon gab', geprueft, treffer)
}

export const FRISCH_TAGE = 90

/** Je Anbieter der jüngste Eintrag, der etwas über das Angebot sagt; eine Disc und eine Messung sagen nicht „da“ oder „weg“. */
function juengsteJeAnbieter(eintraege: GeschichteEintrag[]): GeschichteEintrag[] {
  const je = new Map<string, GeschichteEintrag>()
  for (const e of eintraege) {
    if (!e.platform || (e.art !== 'lief' && e.art !== 'rueckkehr' && e.art !== 'abgang')) continue
    const bisher = je.get(e.platform)
    if (!bisher || e.am > bisher.am) je.set(e.platform, e)
  }
  return [...je.values()]
}

/** Hat eine Messung genau diesen Eintrag widerlegt? Dann hat der Bestand recht, ohne Weg zu sein. */
const istWiderlegt = (eintraege: GeschichteEintrag[], e: GeschichteEintrag): boolean =>
  eintraege.some((m) => m.art === 'messung' && m.platform === e.platform && m.widerlegt === e.am)

/**
 * Gehört der Weg zum selben Angebot wie der Eintrag? Mit Kanal nur ein Weg, der ihn nennt (ohne Groß- und Kleinschreibung). Ein Abgang ohne
 * Kanal meint das Angebot des Anbieters selbst: Ein Weg nur über Kanäle gehört nicht dazu.
 */
function selbesAngebot(s: StreamLink, e: GeschichteEintrag): boolean {
  if (s.platform !== e.platform) return false
  const kanaele = [s.kanal, ...(s.kanaele ?? [])].filter(Boolean).map((k) => k!.toLowerCase())
  if (e.kanal) return kanaele.includes(e.kanal.toLowerCase())
  return e.art !== 'abgang' || !kanaele.length || Boolean(s.imPrimeAbo)
}

const tageSeit = (am: string, heute: string): number => Math.round((Date.parse(heute) - Date.parse(am)) / 864e5)

/** DD-61: Geschichte und Bestand widersprechen sich je Titel und Anbieter. */
export function geschichteGegenBestand(b: Bestand): Regel {
  const geschichten = b.geschichten ?? {}
  const treffer: Treffer[] = []
  let geprueft = 0
  let aeltere = 0
  for (const t of [...b.titles, ...b.ohneSynchro, ...b.cartoons] as Title[]) {
    const eintraege = geschichten[t.id]
    if (!eintraege) continue
    for (const e of juengsteJeAnbieter(eintraege)) {
      /* Ein Tag in der Zukunft ist nur angekündigt: Noch kann nichts widersprechen. */
      if (e.am > b.heute || istWiderlegt(eintraege, e)) continue
      geprueft++
      const deutsch = (t.streams ?? []).some((s) => s.dub === true && selbesAngebot(s, e))
      const weg = e.art === 'abgang'
      /* Am Tag des Abgangs selbst läuft der Titel noch. */
      if (weg ? !deutsch || e.am === b.heute : deutsch) continue
      if (!weg && tageSeit(e.am, b.heute) > FRISCH_TAGE) {
        aeltere++
        continue
      }
      const anbieter = `${PLATFORMS[e.platform!].name}${e.kanal ? ` (${e.kanal})` : ''}`
      const wann = `${e.etwa ? 'etwa ' : ''}${e.am}`
      treffer.push({
        schluessel: `${t.id}|${e.platform}`,
        text: weg
          ? `${titelName(t)}: Die Geschichte sagt „bei ${anbieter} seit ${wann} weg“, der Bestand zeigt dort weiter deutschen Ton`
          : `${titelName(t)}: Die Geschichte sagt „am ${wann} bei ${anbieter} auf Deutsch“, der Bestand hat dort keinen Weg mit deutschem Ton`,
        ort: `/t/${t.slug}/`,
      })
    }
  }
  const folge = 'Panel erzählt von einem deutschen Stream, den die Wege nicht zeigen, oder die Wege einen, den es nicht mehr gibt'
  const ergebnis = regel('DD-61', 'Geschichte widerspricht dem Bestand', folge, geprueft, treffer)
  return aeltere ? { ...ergebnis, hinweis: `${aeltere} ältere Einträge (über ${FRISCH_TAGE} Tage) ohne Weg, nur gezählt` } : ergebnis
}
