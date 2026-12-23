/**
 * Der Antwortkasten eines Titels, wie der Besucher ihn sieht: gerendert mit der Verdrahtung des Panels (`usePanelAntwort`, `AntwortBereich`), nicht
 * nachgebaut. Gelesen wird das fertige HTML: je Bereich (`data-bereich`) die Angaben (eine Rasterzelle je Anbieter), darin die Optionen mit Link und
 * Kalenderknopf. Ändert die Oberfläche den Aufbau, wird `tools/daten-detektiv-regeln-meldungen.test.ts` rot, statt dass die Regeln still 0 melden.
 */
import { createElement as h, type ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import '../../web/src/lib/i18n-spaet.ts'
import { AntwortBereich } from '../../web/src/components/detail/antwort-bereich.tsx'
import { usePanelAntwort } from '../../web/src/components/detail/panel-antwort.ts'
import type { Gruppe } from '../../web/src/components/detail/stream-pillen.ts'
import { translate } from '../../web/src/lib/i18n.tsx'
import { merkbareTermine } from '../../shared/logic.ts'
import { istNurUntertitel } from '../../shared/nur-deutsch.ts'
import type { Release, Title } from '../../shared/types.ts'
import { jeTitel, type SeitenBestand } from './seite-hilfen.ts'
import { sichtVon } from './seite-sicht.ts'

/** Ein Link in der Angabe eines Anbieters; eine einzelne Pille hat genau eine Option. */
export interface Option {
  href?: string
  kalenderknopf: boolean
}

export interface Angabe {
  /** Woran der Besucher den Anbieter erkennt: sein Zeichen (Datei), ohne Zeichen der Name. */
  anbieter: string
  name: string
  optionen: Option[]
}

export interface Bereich {
  gruppe: Gruppe | 'sonst'
  angaben: Angabe[]
}

/** Die Bereiche im Kasten eines Titels. Die Regeln nehmen die Sicht als Parameter, damit der Test einen alten Fehler einspielen kann. */
export type KastenSicht = (t: Title) => Bereich[]

const FAVORITEN = new Set<number>()
const VERBINDUNG = { verbunden: false }
const nichts = (): void => undefined

function Kasten({ b, title, nurUntertitel }: { b: SeitenBestand; title: Title; nurUntertitel: Release[] }) {
  const s = sichtVon(b)
  const releases = s.releasesVon(title.id)
  const gemeinsam = { title, releases, today: s.heute, jetzt: s.jetzt, favorites: FAVORITEN, verbindung: VERBINDUNG, t: translate }
  const antwort = usePanelAntwort({ ...gemeinsam, nurUntertitel, synopsis: undefined })
  return h(AntwortBereich, { ...antwort, ...gemeinsam, onToggleFavorite: nichts, discAusgaben: [] } satisfies ComponentProps<typeof AntwortBereich>)
}

/** Rendert den Kasten eines Titels (Stream-Seite, ohne nachgeladene Folgenliste). */
export function kastenHtmlVon(b: SeitenBestand): (t: Title) => string {
  const nurUntertitel = jeTitel(b.releases.filter(istNurUntertitel))
  return (t) => renderToStaticMarkup(h(Kasten, { b, title: sichtVon(b).panelTitel(t), nurUntertitel: nurUntertitel.get(t.id) ?? [] }))
}

const ZEICHEN = /anbieter\/([\w-]+)\.svg/
const ERSTER_TEXT = />([^<>]+)</
const LINK = /<a href="([^"]*)"/

/** Die Vorlesetexte des Kalenderknopfs (`MerkenKnopf`): mit und ohne Anbieter. */
const KNOPF = [translate('detail.merkenAnbieter', { anbieter: '' }), translate('detail.merkenTitel')].map((text) => `aria-label="${text}`)

const klartext = (html: string): string => html.replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')

function optionVon(html: string): Option {
  const href = LINK.exec(html)?.[1]
  return { href: href && klartext(href), kalenderknopf: KNOPF.some((k) => html.includes(k)) }
}

function angabeVon(html: string): Angabe {
  const [kopf, ...optionen] = html.split('data-option')
  const name = klartext(ERSTER_TEXT.exec(kopf!)?.[1] ?? '')
  return { anbieter: ZEICHEN.exec(kopf!)?.[1] ?? name, name, optionen: (optionen.length ? optionen : [kopf!]).map(optionVon) }
}

/** Liest die Bereiche aus dem HTML; der Kasten endet mit `</section>`, dahinter stehen Folgenliste und Ankündigung. */
export function bereicheVon(html: string): Bereich[] {
  const [kasten] = html.split('</section>')
  return kasten!.split('data-bereich="').slice(1).map((teil) => {
    const ende = teil.indexOf('"')
    return { gruppe: teil.slice(0, ende) as Bereich['gruppe'], angaben: teil.slice(ende).split('style="z-index:').slice(1).map(angabeVon) }
  })
}

const KAESTEN = new WeakMap<SeitenBestand, KastenSicht>()

/** Die Kästen eines Bestands, je Titel einmal gerendert: DD-45 und DD-46 lesen dieselben. */
export function kastenVon(b: SeitenBestand): KastenSicht {
  const da = KAESTEN.get(b)
  if (da) return da
  const html = kastenHtmlVon(b)
  const je = new Map<number, Bereich[]>()
  const neu: KastenSicht = (t) => {
    if (!je.has(t.id)) je.set(t.id, bereicheVon(html(t)))
    return je.get(t.id)!
  }
  KAESTEN.set(b, neu)
  return neu
}

/** Termine des Titels, an denen noch etwas aussteht; Discs stehen im eigenen Reiter. */
export const ausstehende = (b: SeitenBestand, t: Title): Release[] => {
  const s = sichtVon(b)
  return s.releasesVon(t.id).filter((r) => r.releaseType !== 'disc' && merkbareTermine(r, s.heute).length > 0)
}

/** Wie viele Angaben der Kasten höchstens hat (Wege, Bezugswege, Termine). Unter zwei kann kein Anbieter doppelt stehen, der Kasten wird dann nicht gerendert. */
export const hoechstensAngaben = (b: SeitenBestand, t: Title): number =>
  (t.streams?.length ?? 0) + (t.ausgabenOhneDe?.length ?? 0) + (t.watchLinks ?? []).filter((w) => w.kind === 'stream').length + sichtVon(b).releasesVon(t.id).filter((r) => r.releaseType !== 'disc').length
