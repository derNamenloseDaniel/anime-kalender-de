import { istSammelKern } from '../../shared/adresse-kern.ts'
import { adressKern, urteilVon, type DubCheck } from './dub-confirmed.ts'
import { ersetztBeleg } from './staerkste-seite.ts'

type SeitenBeleg = DubCheck & { url: string }

/** Nennt der Beleg eine Seite des Titels? Ohne Adresse oder an einer Such- oder Startseite gilt er dem ganzen Anbieter. */
const nenntSeite = (c: DubCheck): c is SeitenBeleg => Boolean(c.url) && !istSammelKern(adressKern(c.url))

/**
 * Der Knopf „Prime führt diesen Titel nicht“ (`nichtBeiPrimeMelden` in `extension/amazon.js`) meldet unter der Adresse, die in unserer Liste stand.
 * Steht dort eine Seite statt der Suche, meint das Nein trotzdem den Anbieter (Captain Tsubasa Staffel 2, 163024: B0CM3H8VQS, 15.11.2026).
 */
const TITEL_FEHLT_BEIM_ANBIETER = /den Titel gibt es bei Prime Video nicht|^Suche auf Prime Video: kein/

const neinZumAnbieter = (c: DubCheck): boolean => urteilVon(c) === 'nein' && (!nenntSeite(c) || TITEL_FEHLT_BEIM_ANBIETER.test(c.note ?? ''))

/**
 * Nimmt ein Nein zum ganzen Anbieter dem Beleg seinen Weg? Nur, wenn der Beleg nicht jünger ist; gegen ein Ja an echter Seite zählt das Nein
 * an einer Adresse nicht (für Suchen dieselbe Regel wie `neinHandbelege`).
 */
function giltGegen(nein: DubCheck, c: SeitenBeleg): boolean {
  if ((nein.checkedAt ?? '') < (c.checkedAt ?? '')) return false
  return !nein.url || c.dub !== true
}

/**
 * Der Handbeleg, dessen Seite der Weg wird: aus allen Belegen eines Titels bei einem Anbieter der beste, der einen Weg trägt (02.01.2027).
 * Eine gesperrte, nicht verfügbare oder tote Seite scheidet aus und verdrängt keine andere (Super Wings Staffel 2: B0H43XDZTD gesperrt,
 * B0FR6LJJH8 mit 49 Folgen, beide am 26.11.2026 gelesen). Eine Seite ohne deutschen Ton steht hinter jeder anderen, sonst gilt `ersetztBeleg`:
 * der jüngere. Ein Ja geht einer jüngeren Kanal-Seite nicht vor: Deren Weg käme sonst nirgends her, die Ja-Seite bringt die Meldung mit
 * (Yu-Gi-Oh! GX, Plus-Sized Elf). Ein Nein zum ganzen Anbieter sperrt alles, was nicht jünger ist (`giltGegen`).
 */
export function besterWegBeleg(belege: DubCheck[], istTot: (url: string) => boolean): SeitenBeleg | undefined {
  const anbieterNein = belege.filter(neinZumAnbieter)
  let bester: SeitenBeleg | undefined
  for (const c of belege) {
    if (c.available === false || !nenntSeite(c) || istTot(c.url) || anbieterNein.some((n) => giltGegen(n, c))) continue
    const nurEinNein = bester !== undefined && (bester.dub === false) !== (c.dub === false)
    if (nurEinNein ? c.dub !== false : ersetztBeleg(bester, c)) bester = c
  }
  return bester
}
