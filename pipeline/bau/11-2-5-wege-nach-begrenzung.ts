import { jwBefund } from './11-2-10-jw-fremde-folgen.ts'
import { type IstTot } from '../lib/adresse-tot.ts'
import { log } from '../lib/util.ts'
import { type Title } from '../../shared/types.ts'
import { entfernteVerweise, ergaenzeWegeOhneWeg, type JwAngebot, type JwEintrag } from './11-2-2-wege-ohne-weg.ts'
import { neinHandbelege } from '../lib/dub-confirmed.ts'
import { fremdeAmazonSeite, rueckfallGrund, staffelFuehrt, type Staffel } from '../lib/jw-staffel-des-titels.ts'
import { eigeneStaffelnFuerSeite, reihenVon, waehleStaffelnImBau, type Reihen } from './11-2-9-folgenlage.ts'
import { crKatalogNeinAusDateien } from '../lib/cr-katalog-nein.ts'
import { folgestaffelBilanz, folgestaffelZeile, mitFolgestaffelEintraegen, neueFolgestaffelIds, wegeZahlen } from './11-2-6-folgestaffel-eintraege.ts'

/** Kennungen der Titel, die gerade mindestens einen Stream tragen. */
export function titelMitStream(titles: ReadonlyMap<number, Title>): Set<number> {
  return new Set([...titles.values()].filter((t) => (t.streams ?? []).length).map((t) => t.id))
}

/**
 * **Die Runde „ohne jeden Weg“ noch einmal für Titel, die ihren Stream erst nach ihr verloren haben.**
 *
 * `ergaenzeWegeOhneWeg` legt Bezugswege nur an, wo kein Stream steht, den sie ersetzen müsste. Bei Titeln nur aus aniSearch stand dort ein vom
 * Namen geratener Crunchyroll-Weg, den `begrenzeWegeAufBelege` danach entfernt: Re:Zero „Bünde aus Eis“ und Attack on Titan: The Last Attack
 * blieben ohne den Crunchyroll-Amazon-Kanal, den JustWatch mit deutschem Ton führt (11.11.2026). Der zweite Durchgang betrifft nur Titel,
 * die davor einen Stream hatten und jetzt keinen mehr.
 *
 * Die Folgestaffel-Einträge (`mitFolgestaffelEintraegen`) gelten hier wie in der ersten Runde: Eine Folgestaffel mit geratenem Stream verliert ihn erst in der Begrenzung.
 *
 * Ein Titel mit eigenem Weg bekommt auch hier nur, was fehlt (N111). Dafür gehen die Nein-Handbelege und die entfernten Verweise (Datei und dieser Lauf)
 * mit: Ein Nein zu Prime gilt dem Amazon-Kanal, den `entferneBezugswegeTrotzNein` unter seiner Plattform nicht findet.
 */
export function ergaenzeWegeNachBegrenzung({ titles, hatteStream, tmdbMehrdeutig, istTot, alleChecks = [], verweiseEntfernt = [] }: {
  titles: Map<number, Title>
  hatteStream: ReadonlySet<number>
  tmdbMehrdeutig: Set<string>
  istTot: IstTot
  alleChecks?: Parameters<typeof neinHandbelege>[0]
  verweiseEntfernt?: readonly { titleId: number; plattform: string }[]
}) {
  const verloren = new Map([...titles].filter(([id, t]) => hatteStream.has(id) && !(t.streams ?? []).length))
  const verworfen: StaffelVerworfen = { angebote: 0, titel: new Set() }
  const basis = mitStaffelTreffer(jwBefund(titles), titles, verworfen)
  log(staffelVerworfenZeile('nach der Begrenzung', verworfen))
  log(kaufVerworfenZeile('nach der Begrenzung', verworfen))
  log(staffelOffenZeile('nach der Begrenzung', verworfen))
  const jw = mitFolgestaffelEintraegen(basis, titles)
  const vorher = wegeZahlen(neueFolgestaffelIds(basis, jw).filter((id) => verloren.has(Number(id))), titles)
  const entfernt = new Set([...entfernteVerweise(), ...verweiseEntfernt.map((v) => `${v.titleId}|${v.plattform}`)])
  ergaenzeWegeOhneWeg({ titles: verloren, jw, crNein: crKatalogNeinAusDateien(), handNein: neinHandbelege(alleChecks), tmdbMehrdeutig, istTot, entfernt })
  log(folgestaffelZeile('nach der Begrenzung', folgestaffelBilanz(vorher, titles)))
}

/**
 * Bei einer Serie mit mehreren Staffeln gilt ein digitales Angebot nur, wenn JustWatch es unter einer Staffel führt, die der Titel sein kann
 * (`moeglicheStaffeln`, Staffelnummer aus `staffelDesTitels`): Das gemischte Gesamtfeld `angebote` nennt es auch, wenn es nur an einer anderen Staffel hängt (Goblin Slayer 101165: der
 * Aniverse-Kanal steht nur unter Staffel 2, der Titel ist Staffel 1). Ist die Staffel nicht bestimmbar, genügt jede: leere Sonderstaffeln mit
 * 1 bis 6 Folgen und Lücken der Staffelliste widerlegen nichts (Naruto, FLCL, Cardcaptor Sakura, M.A.S.K.: Prüfer 3463). Kauf und Leihe, auch der
 * Disc-Händler, stehen bei JustWatch nie unter einer Staffel (Stand 11.11.2026: `staffeln[].angebote` kennt nur FLATRATE, ADS und FREE, 0 von 6.530
 * Einträgen BUY oder RENT): Ihr Fehlen dort ist keine Auskunft.
 */
export function mitStaffelTreffer(jw: Record<string, JwEintrag>, titles: ReadonlyMap<number, Title>, verworfen?: StaffelVerworfen, nurFolgenbereich = false): Record<string, JwEintrag> {
  const out: Record<string, JwEintrag> = {}
  const reihen = reihenVon(titles)
  for (const [id, roh] of Object.entries(jw)) {
    if ((roh.staffeln ?? []).length < 2) {
      out[id] = roh
      continue
    }
    const titel = titles.get(Number(id))
    const e = ohneFremdeSeiten(id, roh, titel, reihen, verworfen)
    const { alle, moegliche, bestimmt, folgestaffel, lage } = waehleStaffelnImBau(e, titel, reihen)
    /* Die späteren Runden (Abo, Kauf, Verlinkung) ändern nur, wo der Folgenbereich die Staffel bestimmt: Eine Serienseite trägt oft alle Staffeln, ein Weg, den die erste Runde nach Nummer verwirft, bleibt dort, was er war. */
    if (nurFolgenbereich && !lage) {
      out[id] = e
      continue
    }
    /* Ohne ein JustWatch-Angebot ist der Rückfall folgenlos (nichts, was eine Staffel bestimmen könnte): Die Zeile zählt nur, was Wirkung hat. */
    if (verworfen && titel && !!e.angebote?.length && istOffenerRueckfall(bestimmt, alle, reihen.nummer(titel))) {
      (verworfen.offen ??= new Set()).add(id)
      const grund = rueckfallGrund(e, titel.episodes, reihen.nummer(titel))
      if (grund) (verworfen.pruefen ??= new Map()).set(id, grund)
    }
    /* Kauf und Leihe bleiben, außer bei einer Folgestaffel: dort gelten sie der ganzen Serie, nicht dieser Staffel. */
    const istKauf = (a: JwAngebot) => a.art === 'BUY' || a.art === 'RENT'
    const fuehrt = (ss: Staffel[], a: JwAngebot) => (istKauf(a) ? !folgestaffel : ss.some((s) => staffelFuehrt(s, a)))
    const angebote = e.angebote ?? []
    out[id] = { ...e, angebote: angebote.filter((a) => fuehrt(moegliche, a)) }
    const weg = bestimmt ? angebote.filter((a) => !istKauf(a) && fuehrt(alle, a) && !fuehrt(moegliche, a)).length : 0
    const kauf = folgestaffel ? angebote.filter(istKauf).length : 0
    if (verworfen && (weg || kauf)) {
      verworfen.angebote += weg
      verworfen.kauf = (verworfen.kauf ?? 0) + kauf
      verworfen.titel.add(id)
    }
  }
  return out
}

/** Amazon-Angebote ohne die Seiten anderer Staffeln (`fremdeAmazonSeite`); das gilt in jeder Runde, auch wo die Staffel sonst offen bleibt. */
function ohneFremdeSeiten(id: string, e: JwEintrag, titel: Title | undefined, reihen: Reihen, verworfen?: StaffelVerworfen): JwEintrag {
  if (!titel || !e.angebote?.length) return e
  const eigene = eigeneStaffelnFuerSeite(e, titel, reihen)
  const angebote = e.angebote.filter((a) => !fremdeAmazonSeite(e, a.url, eigene))
  if (angebote.length === e.angebote.length) return e
  if (verworfen) (verworfen.seiten ??= new Set()).add(id)
  return { ...e, angebote }
}

/** Die Baulog-Zeile zu den Amazon-Seiten anderer Staffeln. */
export function staffelSeitenZeile(phase: string, v: StaffelVerworfen): string {
  const ids = [...(v.seiten ?? [])].sort((a, b) => Number(a) - Number(b))
  return `Amazon-Seite einer anderen Staffel (${phase}): ${ids.length} Titel ohne dieses Angebot${ids.length ? `: ${ids.join(', ')}` : ''}`
}

/** Eine Folgestaffel (Nummer über 1) ohne bestimmte JustWatch-Staffel bei mehreren möglichen: Sie behält alle Staffeln, und der Bau meldet sie als „nicht eindeutig“. */
export function istOffenerRueckfall(bestimmt: boolean, alle: Staffel[], nummer: number | undefined): boolean {
  return !bestimmt && alle.length > 1 && (nummer ?? 0) > 1
}

/** Zählt, was `mitStaffelTreffer` wegen der Staffel nicht übernimmt (Angebote, Kauf und Leihe einer Folgestaffel, Titel dazu), damit der Bau es meldet statt still zu verwerfen. */
export type StaffelVerworfen = { angebote: number; titel: Set<string>; kauf?: number; offen?: Set<string>; pruefen?: Map<string, string>; seiten?: Set<string> }

/** Die Prüfliste zu den offenen Folgestaffeln (Kennung und Grund, `rueckfallGrund`), damit ein Handbeleg sie entscheiden kann; keine Datenänderung. */
export function staffelPruefZeile(phase: string, v: StaffelVerworfen): string {
  const liste = [...(v.pruefen ?? [])].sort(([a], [b]) => Number(a) - Number(b)).map(([id, grund]) => `${id} (${grund})`)
  return `JustWatch-Staffel offen, zu prüfen (${phase}): ${liste.length} Titel${liste.length ? `: ${liste.join('; ')}` : ''}`
}

/** Die Baulog-Zeile zu den Folgestaffeln, deren JustWatch-Staffel offen blieb (sie behalten alle Staffeln). */
export function staffelOffenZeile(phase: string, v: StaffelVerworfen): string {
  return `JustWatch-Staffel einer Folgestaffel nicht eindeutig (${phase}): ${v.offen?.size ?? 0} Titel behalten alle Staffeln`
}

/** Die Baulog-Zeile dazu. */
export function staffelVerworfenZeile(phase: string, v: StaffelVerworfen): string {
  return `JustWatch-Angebote einer anderen Staffel (${phase}): ${v.angebote} bei ${v.titel.size} Titeln nicht übernommen`
}

/** Die Baulog-Zeile zu Kauf und Leihe, die bei einer Folgestaffel nicht übernommen wurden (sie gelten der ganzen Serie). */
export function kaufVerworfenZeile(phase: string, v: StaffelVerworfen): string {
  return `JustWatch-Kauf-/Leihangebote der ganzen Serie bei Folgestaffeln (${phase}): ${v.kauf ?? 0} nicht übernommen`
}
