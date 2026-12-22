/**
 * Seiten-Detektiv, Rundgang vom 22.12.2026: Pillen und Zeilen des Titelpanels gegen Kalender und Kasten (DD-37 bis DD-39, DD-41).
 * Gerechnet mit den Funktionen der Oberfläche (`variantenVon`, `erstausgabeAlsNeuigkeit`, `seitDatumFuerPille`, `kanalQuelle`, `folgenAuskunft`).
 */
import { erstausgabeAlsNeuigkeit } from '../../web/src/components/detail/antwort-regeln.ts'
import { seitDatumFuerPille } from '../../web/src/components/detail/chips-regeln.ts'
import { discAusgabenVon } from '../../web/src/components/detail/disc-ausgaben.ts'
import { istKommend, variantenVon } from '../../web/src/components/detail/disc-varianten.ts'
import { folgenAuskunft } from '../../web/src/components/detail/folgen-angabe.ts'
import { kanalQuelle } from '../../web/src/components/detail/prime-kanal.ts'
import { translate } from '../../web/src/lib/i18n.tsx'
import { anzeigeName } from '../../shared/titles.ts'
import { anbieterName, type Release, type StreamLink, type Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'
import { sichtVon, type Antwort } from './seite-sicht.ts'

const fund = (t: Title, schluessel: string, text: string): Treffer => ({ schluessel, text: `${titelName(t)}${text}`, ort: `/t/${t.slug}/` })

/** Derselbe Tag? „2027-03-00“ (nur der Monat bekannt) passt zu jedem Tag des Monats. */
export const gleicherTag = (a: string, b: string): boolean => a === b || ((a.endsWith('-00') || b.endsWith('-00')) && a.slice(0, 7) === b.slice(0, 7))

/** DD-37: Eine kommende Disc steht im Kalender an einem anderen Tag als in der Zeile des Disc-Reiters, die zu diesem Termin gehört. */
export function discZeileGegenKalender(b: Bestand): Regel {
  const s = sichtVon(b)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    const discs = s.releasesVon(t.id).filter((r) => r.releaseType === 'disc')
    if (!discs.some((r) => istKommend(r.schedule.firstEpisodeDate, s.heute))) continue
    for (const v of variantenVon(discAusgabenVon(b.discAusgaben?.[t.id] ?? [], discs, t), anzeigeName(t))) {
      const kalender = v.release?.schedule.firstEpisodeDate
      if (!kalender || !istKommend(kalender, s.heute)) continue
      geprueft++
      const zeile = [...new Set(Object.values(v.datumJe))]
      if (!zeile.some((d) => gleicherTag(d, kalender))) treffer.push(fund(t, v.release!.slug, `, ${v.name}: Kalender ${kalender}, Disc-Reiter ${zeile.join(' / ') || 'ohne Tag'}`))
    }
  }
  return regel('DD-37', 'Disc: Kalender und Disc-Reiter nennen verschiedene Tage', 'Besucher trägt sich einen Verkaufstag ein, den das Panel anders nennt', geprueft, treffer)
}

const deutscheWege = (t: Title): StreamLink[] => (t.streams ?? []).filter((w) => w.dub === true)

/** DD-38: „Erscheint erstmals in deutscher Sprachausgabe“ trägt einen späteren Tag als das „seit“ einer Pille mit deutscher Synchro. */
export function erstausgabeNachPille(b: Bestand): Regel {
  const s = sichtVon(b)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    const releases = s.releasesVon(t.id)
    if (!erstausgabeAlsNeuigkeit(t, s.heute, releases)) continue
    geprueft++
    const erst = t.deErstausgabe!.von!
    const frueher = deutscheWege(t).map((w) => ({ w, seit: seitDatumFuerPille(t, w.platform, releases, w.kanal) })).find((x) => x.seit && x.seit < erst)
    if (frueher) treffer.push(fund(t, String(t.id), `: Neuigkeiten „erstmals auf Deutsch“ am ${erst}, Pille ${anbieterName(frueher.w.platform)} „seit ${frueher.seit}“`))
  }
  return regel('DD-38', '„Erstmals auf Deutsch“ liegt nach dem Start bei einem Anbieter', 'Panel nennt zwei verschiedene deutsche Erststarts', geprueft, treffer)
}

/** Der früheste Tag, an dem ein Anbieter den Titel laut Kalender auf Deutsch hat (ohne Disc). */
const ersterTag = (releases: Release[], platform: string): string | undefined =>
  releases.filter((r) => r.platform === platform && r.releaseType !== 'disc' && !r.sprache).map((r) => r.schedule.firstEpisodeDate).sort()[0]

/**
 * DD-39: Ein Prime-Kanal führt den Bestand seines Anbieters (`kanalQuelle`), seine Pille sagt aber „seit“ einem Tag vor dem Start der deutschen Folgen dort.
 * Das ist der Tag der Untertitel-Fassung. Folge auch: Die Datenbank führt die laufende Serie unter „Schon erschienen“ (DD-34).
 */
export function kanalVorAnbieter(b: Bestand): Regel {
  const s = sichtVon(b)
  const treffer = new Map<string, Treffer>()
  const geprueft = new Set<string>()
  for (const t of b.titles) {
    const releases = s.releasesVon(t.id)
    for (const w of deutscheWege(t)) {
      const quelle = kanalQuelle(w, t.streams)
      const seit = quelle && seitDatumFuerPille(t, w.platform, releases, w.kanal)
      const start = quelle && ersterTag(releases, quelle.platform)
      if (!seit || !start) continue
      const schluessel = `${t.id}|${w.platform}`
      geprueft.add(schluessel)
      if (seit < start) treffer.set(schluessel, fund(t, schluessel, `: ${anbieterName(w.platform)} (${w.kanal}) „seit ${seit}“, deutsche Folgen bei ${anbieterName(quelle.platform)} erst ab ${start}`))
    }
  }
  return regel('DD-39', 'Kanal-Pille „seit“ vor dem Start der deutschen Folgen', 'Pille datiert die deutsche Fassung auf den Start mit Untertiteln', geprueft.size, [...treffer.values()])
}

/** Wie viele Folgen eine Pille nennt: „12 Fg.“, „Fg. 1–4, 7“, auch mit „≈“; `undefined` bei jeder anderen Angabe („neue Folge …“, „nur Fg. 1“, „Fg. ab 3“). */
export function folgenDerPille(text: string): number | undefined {
  const kurz = /^(?:≈ )?(\d+) Fg\.$/.exec(text)
  if (kurz) return Number(kurz[1])
  const bereiche = /^(?:≈ )?Fg\. (\d+(?:–\d+)?(?:, \d+(?:–\d+)?)*)$/.exec(text)?.[1]
  return bereiche?.split(', ').reduce((summe, teil) => {
    const [von, bis] = teil.split('–').map(Number)
    return summe + (bis ?? von!) - von! + 1
  }, 0)
}

/** Die Zahl deutscher Folgen, die der Kasten nennt; `undefined`, wenn er keine nennt. */
function folgenDesKastens(a: Antwort): number | undefined {
  if (a?.art === 'laeuft' || a?.art === 'teilweise') return a.raus
  return a?.art === 'fertig' ? a.gesamt : undefined
}

/** DD-41: Eine Pille nennt mehr deutsche Folgen als der Kasten darüber („4 von 12 Folgen auf Deutsch“ über „Fg. 1–12“). */
export function pilleMehrAlsKasten(b: Bestand): Regel {
  const s = sichtVon(b)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles.map(s.panelTitel)) {
    const kasten = folgenDesKastens(s.antwortVon(t))
    if (!kasten) continue
    const releases = s.releasesVon(t.id)
    /* Ein Anbieter, eine Pille: das erste Release zählt (`useReleaseSichten`). */
    const releaseJePlattform = new Map([...releases].reverse().map((r) => [r.platform as string, r]))
    const auskunft = folgenAuskunft({ releases, title: t, t: translate, releaseJePlattform, today: s.heute, jetzt: s.jetzt })
    for (const w of deutscheWege(t)) {
      const zahl = folgenDerPille(auskunft(w))
      if (zahl === undefined) continue
      geprueft++
      if (zahl > kasten) treffer.push(fund(t, `${t.id}|${w.platform}`, `: Kasten zählt ${kasten} deutsche Folgen, Pille ${anbieterName(w.platform)} „${auskunft(w)}“`))
    }
  }
  return regel('DD-41', 'Pille nennt mehr deutsche Folgen als der Kasten', 'Besucher weiß nicht, ob alle Folgen auf Deutsch da sind', geprueft, treffer)
}
