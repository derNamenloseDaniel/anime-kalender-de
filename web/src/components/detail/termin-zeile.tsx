import type { ReactNode } from 'react'
import { anbieterName, PLATFORMS, type Release } from '@shared/types.ts'
import { formatDate } from '@shared/time.ts'
import { mediumAus } from '@shared/disc-medium.ts'
import { expandEvents, zaehltAlsDa } from '@shared/logic.ts'
import { useLang, type Translate } from '../../lib/i18n.tsx'
import type { TvAngabe } from '../../lib/tv-angabe.ts'
import { AnbieterIcon } from '../../lib/anbieter-icon.tsx'
import { PremiereFaehnchen, zeigtPremiere } from './premiere-faehnchen.tsx'
import { MerkenKnopf } from './merken.tsx'
import { AbBlase, DubStatus, Pille, type AbAngabe } from './pille.tsx'
import { erschieneneSpanne } from './folgen-spanne.ts'
import { PROSIEBEN_MAXX_ROT, TOGGO_ORANGE } from './pillen.tsx'
import { terminZiel } from './pillen-ziel.ts'
import { istSuchadresse } from '@shared/pillen-ziel.ts'
import { abBlasenAngabe, seitAbText } from './seit-datum.ts'
import { kurzeAusgabe } from './disc-ausgabe.ts'
import { TvKarte } from './tv-karte.tsx'

type TvText = TvAngabe | undefined

/**
 * Eine Ausgabe, die es noch nicht gibt — mit Erinnerungsknopf.
 *
 * Daniel am 25.08.2026: "in die kaufen pills kennzeichnen das es datum in
 * zukunft ist, und kalender eintrag fuer erinnerung klickbar anzeigen, ausserdem
 * kaufen (vorbestellen) bereich extra fuer kauf titel in zukunft, dann muss es
 * nicht in jedem pill stehen."
 *
 * Deshalb steht "vorbestellen" **einmal** ueber der Reihe und nicht in jeder
 * Pille. Der Kalenderknopf sitzt in der Pille, weil er zum einzelnen Termin
 * gehoert; er fuehrt auf denselben Google-Eintrag wie der Knopf im Terminblock.
 */
/**
 * Streicht aus dem Namen einer Ausgabe den Serientitel, der ohnehin daneben steht.
 *
 * „DAN DA DAN (Staffel 2) – Vol. 3" wird zu „Vol. 3". Geschnitten wird nur ein
 * Vorspann, der wirklich dem Titel entspricht — und nur, wenn danach noch etwas
 * übrig bleibt: Eine Ausgabe, die genauso heißt wie die Serie, behält ihren
 * Namen, sonst stünde dort nichts.
 */
function kuerzeUmTitel(name: string, titel?: string): string {
  if (!titel) return name
  const woerter = titel.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  if (!woerter.length) return name
  /*
    Geschnitten wird über **Wortgrenzen**, nicht zeichenweise. Der erste Anlauf
    zählte normalisierte Zeichen mit und lief aus dem Takt, sobald zwei
    Trennzeichen aufeinander folgten: „Attack on Titan Staffel 4 Teil 3" wurde
    zu „affel 4 Teil 3" (gemessen am 25.08.2026).
  */
  const trenner = '[^\\p{L}\\p{N}]+'
  /*
    `(?:…)?` und nicht `…?` — sonst steht dort `[^\p{L}\p{N}]+?`, ein **faules
    Plus** statt eines optionalen Trenners, und das Muster passt auf keinen
    einzigen Namen. Gemessen am 25.08.2026: sieben Prüffälle, null Kürzungen.
  */
  const muster = new RegExp(
    `^(?:${trenner})?` +
      woerter.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(trenner) +
      `(?:${trenner})?`,
    'iu',
  )
  const rest = name.replace(muster, '').trim()
  /*
    **Ein Rest, der für sich nichts sagt, ist keine Kürzung.** „Jujutsu Kaisen
    0" unter dem Titel „Jujutsu Kaisen" schrumpfte auf „0" — der Film heißt aber
    wirklich so, und „0" allein steht in der Pille als Rätsel. Reine Ziffern und
    alles unter drei Zeichen behalten deshalb den vollen Namen.
  */
  if (!rest || rest.length < 3 || /^\d+$/.test(rest)) return name
  return rest
}

/** Der Händlername aus der Adresse — „amazon.de" wird zu „Amazon". */
export function haendlerAus(url?: string): string {
  if (!url) return 'Shop'
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').split('.')[0]
    return host.charAt(0).toUpperCase() + host.slice(1)
  } catch {
    return 'Shop'
  }
}

/**
 * Führt die Pille zu einem Shop? aniSearch ist keiner: Ein Disc-Termin mit aniSearch-Ausgabe
 * (Dragon Ball Z Box 4, 26.09.2026) verlinkt dorthin, heißt aber weiter „Kaufausgabe". Eine Suche ist auch keiner (17.12.2026).
 */
function shopAdresse(release: Release): string | undefined {
  return [release.buyUrl, release.platformUrl].find((u) => u && !istSuchadresse(u) && !/anisearch\./i.test(u))
}

/** Ein Trennzeichen, das in keinem Text vorkommt — dann bleibt der Text ein Stück. */
const KEIN_TRENNER = '\u0001'

/** Ein Stream-Termin nennt den Anbieter wie jede Anbieterzeile — nicht den Serientitel, der im Kopf steht („Undefeated Bahamut Chronicle“ statt „ADN“, 16.09.2026). */
function kurzerNameVon(release: Release, titel: string | undefined, t: Translate): string {
  if (release.releaseType === 'disc') {
    /* Ohne Adresse kein Händler: „Shop“ versprach einen Klick, den es nicht gab (Dragon Ball Z, aniSearch kennt nur den Termin). */
    const shop = shopAdresse(release)
    return shop ? t('detail.kaufenBei', { shop: haendlerAus(shop) }) : t('detail.kaufausgabe')
  }
  /* Den Kanal nennt sein Zeichen (`PrimeZugaenge`), nicht der Name. */
  return anbieterName(release.platform, release.sender) ?? kuerzeUmTitel(release.name, titel)
}

/** Ein TOGGO-Sender trägt TOGGOs Orange, ProSieben MAXX sein Rot, sonst gilt die Farbe des Anbieters. */
function farbeVon(release: Release): string | undefined {
  if (/^TOGGO/i.test(release.sender ?? '')) return TOGGO_ORANGE
  if (/^ProSieben MAXX$/i.test(release.sender ?? '')) return PROSIEBEN_MAXX_ROT
  return PLATFORMS[release.platform]?.color
}

/** Wie weit eine laufende Wochenserie ist („Fg. 1–15“) — die erschienenen Folgen, ohne Gesamtzahl (Daniel, 04.10.2026). */
function fortschrittVon(release: Release, t: Translate): string {
  if (release.releaseType !== 'weekly' || release.platform === 'tv') return ''
  const events = expandEvents(release)
  const spanne = erschieneneSpanne(events)
  if (spanne) return t('detail.folgenBereich', { bereich: spanne })
  const raus = events.filter((e) => zaehltAlsDa(e)).length
  return raus > 0 ? t('detail.folgenFortschritt', { raus }) : ''
}

/** „ab“ oder „seit“ — ein nacktes Datum sagt beides nicht; bei TV-Sichtungen der nächste Sendetag, sonst die letzte Sichtung. */
export function terminTeil(release: Release, tvText: TvText | undefined, today: string, t: Translate): string | undefined {
  if (tvText) return tvText.text
  if (release.tvLetzteSichtung && release.platform !== 'tv') return t('detail.neuAm', { d: formatDate(release.tvLetzteSichtung) })
  if (release.tvLetzteSichtung) {
    const naechste = Object.values(release.schedule?.observed ?? {}).filter((d) => d >= today).sort()[0] ?? release.tvLetzteSichtung
    return t('detail.tvGesehen', { d: formatDate(naechste) })
  }
  return seitAbText(release.schedule?.firstEpisodeDate, today, t, release.schedule?.estimated)
}

/**
 * Das Abzeichen „ab ≈ 10.12.“ statt der grauen Zeile: ein künftiger Stream-Termin ohne deutsche Blase. TV-Termine (eigene Sendezeile)
 * und Discs (Datum in der Zeile hervorgehoben) bleiben, wie sie sind.
 */
export function terminAbBlase(release: Release, tvText: TvText | undefined, today: string, t: Translate, deutsch: boolean): AbAngabe | undefined {
  if (deutsch || tvText || release.tvLetzteSichtung || release.platform === 'tv' || release.releaseType === 'disc') return undefined
  return abBlasenAngabe(release.schedule?.firstEpisodeDate, today, t, release.schedule?.estimated)
}

/** Das Datum einer Disc farbig, der Rest bleibt grau; ohne Datum trennt der Platzhalter nichts. */
function Unterzeile({ text, zeit }: { text: string; zeit?: string }) {
  return (
    <>
      {text.split(zeit || KEIN_TRENNER).flatMap((teil, i) => [
        i ? (
          <span key={`z${i}`} className="font-semibold text-ak-tv">
            {zeit}
          </span>
        ) : null,
        teil,
      ])}
    </>
  )
}

/** Bei einer Disc steht das Erscheinungsdatum in der Farbe der TV-Termine, damit es aus der Zeile herausspringt. */
function discDatum(release: Release): string | undefined {
  const datum = release.schedule?.firstEpisodeDate
  return release.releaseType === 'disc' && datum ? formatDate(datum) : undefined
}

function terminName(release: Release, titel: string | undefined, t: Translate, premiere: boolean): ReactNode {
  const medium = mediumAus(release.edition)
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
      {medium && <span className="shrink-0 rounded bg-ak-flaeche-3 px-1 py-px text-t5 uppercase tracking-[.08em]">{medium}</span>}
      <span data-termin-name className={release.platform === 'tv' ? '' : 'truncate'}>{kurzerNameVon(release, titel, t)}</span>
      {premiere && <PremiereFaehnchen release={release} />}
    </span>
  )
}

/** Ein Termin als Anbieterzeile: Anbieter, Datum, Folge, mit Kalenderknopf; ein TV-Termin ist eine eigene Karte (`TvKarte`). */
export function TerminZeile({ release, titel, today, tvText, deutsch }: {
  release: Release
  titel?: string
  today: string
  /** Bei TV: Termin, laufende Sendung und ob es eine Premiere ist (`lib/tv-angabe.ts`). */
  tvText?: TvText
  /** Ein Prime-Kanal-Termin, dessen Anbieter Deutsch belegt: die Blase „Deutsch“ und dessen Folgen statt der Zählung des Termins. */
  deutsch?: { folgen: string }
}) {
  const { t } = useLang()
  const tv = release.platform === 'tv'
  const zweite = [release.publisher, kurzeAusgabe(release.edition)].filter(Boolean).join(' · ')
  const ab = terminAbBlase(release, tvText, today, t, Boolean(deutsch))
  const laut = release.gemeldet ? `${t('kal.laut', { quelle: release.gemeldet })}. ${t('kal.nichtBestaetigt')}` : ''
  const offen = release.sprache === 'offen' && !deutsch ? t('kal.synchroOffen') : ''
  const text = [offen, zweite, deutsch?.folgen || fortschrittVon(release, t), ab ? '' : terminTeil(release, tvText, today, t), laut].filter(Boolean).join(' · ')
  const name = terminName(release, titel, t, zeigtPremiere(release, tvText?.premiere))
  if (tv) return <TvKarte release={release} name={name} farbe={farbeVon(release)} today={today} tv={tvText} dazu={[offen, zweite, tvText ? '' : terminTeil(release, tvText, today, t), laut].filter(Boolean).join(' · ')} />
  return (
    <Pille
      name={name}
      anbieter={{ id: release.platform, kanal: release.kanal }}
      farbe={farbeVon(release)}
      ziel={terminZiel(release)}
      icon={release.releaseType !== 'disc' ? <AnbieterIcon was={release.platform} groesse={18} /> : undefined}
      unten={
        <span className="block">
          <Unterzeile text={text} zeit={discDatum(release)} />
        </span>
      }
      status={deutsch ? <DubStatus art="belegt" /> : ab ? <AbBlase ab={ab} /> : undefined}
      /* MerkenKnopf zeigt sich nur bei einem künftigen Termin (`merkbareTermine`). */
      aktion={<MerkenKnopf release={release} today={today} zeile />}
    />
  )
}
