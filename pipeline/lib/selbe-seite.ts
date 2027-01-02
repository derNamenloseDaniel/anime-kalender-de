import { adressKern } from '../../shared/adresse-kern.ts'
import { amazonTitelAdresse } from './amazon-adresse.ts'
import { gtiDerAdresse } from './amazon-gti.ts'
import { dubKey, ladefehlerNein, urteilVon, verschmelze, type DubCheck } from './dub-confirmed.ts'
import { gruppiereJeKennung } from './je-kennung.ts'
import type { GtiBelegt } from './prime-gleiche-gti.ts'
import { kanalSchluessel } from './kanal-titel.ts'
import { vergleicheBelege } from './staerkste-seite.ts'

/** Ein Beleg mit allem, woran seine Amazon-Seite zu erkennen ist, einmal je Zeile gerechnet. */
interface Seite {
  beleg: DubCheck
  kern: string
  /** Die zweite Adresse derselben Filmseite. */
  auch?: string
  gti?: string
}

function seiteVon(beleg: DubCheck, gti: GtiBelegt): Seite {
  const auch = beleg.filmAuchUnter && adressKern(amazonTitelAdresse(beleg.filmAuchUnter))
  return { beleg, kern: adressKern(beleg.url), auch, gti: gtiDerAdresse(beleg.url!, gti) }
}

/**
 * Meinen zwei Belege nachweislich dieselbe Seite? Amazons gti entscheidet, wo sie für beide Adressen belegt ist. Sonst zählt die zweite
 * Adresse aus der Notiz, aber nur bei Filmen: Bei Serien steht dort oft die Adresse einer anderen Staffel (26 von 46 prüfbaren Fällen, 02.01.2027).
 */
const selbeSeite = (a: Seite, b: Seite): boolean => (a.gti && b.gti ? a.gti === b.gti : a.auch === b.kern || b.auch === a.kern)

/** Sagt die Zeile weder etwas über den Ton noch über das Angebot? Eine Kanal-Seite ohne zweite Quelle oder ein reiner Adressbeleg. */
const ohneUrteil = (c: DubCheck): boolean => c.dub === undefined && c.available === undefined && !c.dubRanges?.length

/**
 * Das jüngste Urteil unter den Zeilen einer Seite. Keins, wenn am selben Tag Ja und Nein stehen oder eine gleich alte oder jüngere
 * Kanal-Messung das Gegenteil gelesen hat. Eine gesperrte Staffelseite gilt nur ihrer Adresse und gibt ihr Urteil nicht weiter.
 */
function geltendesUrteil(zeilen: DubCheck[]): DubCheck | undefined {
  const urteile = zeilen.filter((c) => !ohneUrteil(c) && !ladefehlerNein(c)).sort(vergleicheBelege)
  const erstes = urteile[0]
  const urteil = erstes && urteilVon(erstes)
  if (!erstes || !urteil || erstes.staffelseiteGesperrt) return undefined
  const gegenteil = urteil === 'ja' ? 'nein' : 'ja'
  const seither = (c: DubCheck): boolean => (c.checkedAt ?? '') >= (erstes.checkedAt ?? '')
  const umstritten = urteile.some((c) => seither(c) && urteilVon(c) !== urteil) || zeilen.some((c) => seither(c) && c.kanalMessung === gegenteil)
  return umstritten ? undefined : erstes
}

/** Die Zeile mit dem Urteil ihrer Seite, nach den Regeln für zwei Zeilen derselben Adresse; sie behält ihre Adresse und trägt die Marke `urteilDerSeite`. */
function mitUrteilDerSeite(zeile: DubCheck, urteil: DubCheck | undefined): DubCheck {
  if (!urteil || urteilVon(urteil) === urteilVon(zeile)) return zeile
  /* Eine Kanal-Zeile behält bei einem Ja ihre Notiz (Kanal, Zugang). Ein Nein bringt seine mit: Darin steht, ob es nur eine Sperre ist. */
  const note = ohneUrteil(zeile) && urteilVon(urteil) === 'ja' ? zeile.note : urteil.note
  return { ...verschmelze(urteil, zeile), url: zeile.url, note, urteilDerSeite: true }
}

/**
 * **Ein Urteil gilt für jede belegte Adresse derselben Seite** (02.01.2027, acht Ghibli-Filme). Das Ja stand unter B0CXXJ73ND, der Weg unter
 * B0CXXG53QX, derselben Seite. Dort lag nur eine Kanal-Meldung ohne Urteil, also „Sprache offen“.
 *
 * Das jüngste Urteil der Seite bekommt jede Zeile desselben Titels ohne eigenes und jede, deren älteres das Gegenteil sagt. Keine Zeile kommt
 * dazu, und welche Adresse der Weg zeigt, entscheiden weiter die Belege mit eigenem Urteil. `gesperrt`: die gesperrten Staffelseiten, die der Lader schon herausgenommen hat.
 */
export function uebertrageUrteile(belege: DubCheck[], gesperrt: readonly DubCheck[], gti: GtiBelegt): DubCheck[] {
  const ersatz = new Map<DubCheck, DubCheck>()
  for (const desTitels of gruppiereJeKennung([...belege, ...gesperrt], (c) => (c.url ? dubKey(c.anilistId, c.platform) : undefined)).values()) {
    if (new Set(desTitels.map(urteilVon)).size < 2) continue // alle einig, nichts zu übertragen
    const seiten = desTitels.map((c) => seiteVon(c, gti))
    for (const s of seiten) {
      const zeilen = seiten.filter((x) => x === s || selbeSeite(s, x)).map((x) => x.beleg)
      if (zeilen.length > 1) ersatz.set(s.beleg, mitUrteilDerSeite(s.beleg, geltendesUrteil(zeilen)))
    }
  }
  return belege.map((c) => ersatz.get(c) ?? c)
}

/** Fragt, ob das Urteil eines Wegs von einer anderen Adresse derselben Seite stammt. */
export function urteilStammtVonDerSeite(belege: readonly DubCheck[]): (titelId: number, url: string) => boolean {
  const uebertragen = new Set(belege.filter((c) => c.urteilDerSeite).map((c) => kanalSchluessel(c.anilistId, c.url)))
  return (titelId, url) => uebertragen.has(kanalSchluessel(titelId, url))
}
