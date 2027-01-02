import { PLATFORMS, type NewsMeldung, type PlatformId } from '@shared/types.ts'
import { translate as t } from './i18n.tsx'
import { weekdayName } from '@shared/time.ts'
import { ankuendigungsWort } from '@shared/news-typen.ts'
import { omuDatumText, synchroOhneTagWas } from '@shared/ankuendigung.ts'
import { folgenProWoche } from '@shared/folgenrhythmus.ts'
import { taktKurz, taktSatz } from '@shared/takt-text.ts'
import { endeKurz } from '@shared/preisaktion.ts'
import { gruppeVon, type NewsGruppe } from './news-gruppen.ts'

/**
 * **Der Satz zu einer Meldung — für die Nachrichtenseite und den RSS-Feed.**
 *
 * Stand bis zum 18.09.2026 nur in `NewsView.tsx`. Der RSS-Feed braucht denselben
 * Wortlaut; zwei Fassungen derselben Sätze laufen auseinander.
 */

/**
 * **Nur die ersten zehn Zeichen sind das Datum.** Manche Meldungen tragen einen vollen
 * Zeitstempel („2026-08-30T15:00:00.000Z"); das Zerlegen an „-" machte daraus
 * „30T15:00:00.000Z.08.2026".
 */
export function datumKurz(iso: string): string {
  if (iso.length === 7) return omuDatumText(iso)
  const [j, m, t] = iso.slice(0, 10).split('-')
  return `${t}.${m}.${j}`
}

/** „19:00" → „19 Uhr", „18:30" → „18:30 Uhr". */
export function uhrzeitKurz(zeit: string): string {
  return zeit.endsWith(':00') ? `${Number(zeit.slice(0, 2))} Uhr` : `${zeit} Uhr`
}

export function anbieterDerMeldung(m: Pick<NewsMeldung, 'platform' | 'anbieter' | 'kanal'>): string {
  const name = m.platform ? (PLATFORMS[m.platform as PlatformId]?.name ?? m.platform) : (m.anbieter ?? '')
  return m.kanal ? `${name} (${m.kanal})` : name
}

/** „Neu bei Prime Video": Den Titel gab es anderswo schon auf Deutsch, neu ist nur der Anbieter (Daniel, 27.12.2026: oft liest man nur die Pille). */
const neuBei = (m: NewsMeldung): string => {
  const anbieter = anbieterDerMeldung(m)
  return anbieter ? t('news.neuBei', { anbieter }) : t('news.art.neuBei')
}

/** Die Beschriftung der Art-Pille; „Neu auf Deutsch" nur bei der ersten deutschen Fassung. */
export const artLabel = (m: NewsMeldung): string =>
  gruppeVon(m) === 'neuBei' ? neuBei(m) : t(m.omu === 'synchro-erwartet' ? 'news.art.synchroErwartet' : m.frueher ? 'news.art.wieder' : m.art === 'angekuendigt' && m.weiterer ? 'news.art.angekuendigtNeuerAnbieter' : (`news.art.${m.art}` as never))

/**
 * **Beide Daten offen nennen** (Daniel, 05.10.2026): Der Eintrag trägt den Tag, an dem wir die Meldung veröffentlichen; war die Quelle älter, steht ihr Tag dabei —
 * „… — laut anime2you.de vom 21.08." —, statt den Eintrag zurückzudatieren. Gilt für Termin-Meldungen, wenn die Quelle ein früheres Veröffentlichungsdatum nennt.
 */
function lautQuelle(m: NewsMeldung, am?: string): string {
  if (!am || (m.art !== 'angekuendigt' && m.art !== 'disc' && m.art !== 'kino')) return ''
  const frueh = (m.belege ?? []).filter((b) => b.veroeffentlichtAm && b.veroeffentlichtAm < am && !b.tagOffen).sort((a, b) => a.veroeffentlichtAm!.localeCompare(b.veroeffentlichtAm!))[0]
  return frueh ? ` ${t('news.lautQuelle', { quelle: frueh.name, datum: datumKurz(frueh.veroeffentlichtAm!) })}` : ''
}

/** Die Beschriftung für mehrere Meldungen einer Gruppe: ein Anbieter mit Namen, mehrere als Zahl. */
export function gruppenLabel(gruppe: NewsGruppe, meldungen: NewsMeldung[]): string {
  if (gruppe !== 'neuBei') return t(`news.art.${gruppe}`)
  const anbieter = new Set(meldungen.map(neuBei))
  return anbieter.size === 1 ? [...anbieter][0]! : t('news.neuBeiMehreren', { n: anbieter.size })
}

/** Der ausführliche Satz — auf der Seite im aufgeklappten Bereich, im Feed als Eintrag; mit `am` (Tag des Eintrags) nennt er das ältere Quelldatum. */
export function newsSatz(m: NewsMeldung, am?: string): string {
  const anbieter = anbieterDerMeldung(m)
  const datum = m.datum ? datumKurz(m.datum) : ''
  switch (m.art) {
    case 'neu':
      if (m.jahre && anbieter) return t(m.discSeitText ? 'news.neuNachJahrenStream' : 'news.neuNachJahren', { jahre: m.jahre, anbieter, disc: m.discSeitText ?? '' })
      if (m.weiterer) return t('news.auchBei', { anbieter })
      if (m.frueher) return t(m.frueher === 'gleich' ? 'news.wiederBei' : 'news.jetztBei', { anbieter })
      return anbieter ? t('news.neu', { anbieter }) : t('news.neuOhne')
    case 'folgen':
      return m.von === m.bis || m.bis === undefined
        ? t('news.folge', { von: m.von ?? '', anbieter })
        : t('news.folgen', { von: m.von ?? '', bis: m.bis, anbieter })
    case 'angekuendigt':
      /* **Der Satz bleibt kurz**. Der Vermerk (`hinweis`) steht seitdem als
         eigene, leisere Zeile daneben — in der Übersicht kurz, im Aufgeklappten ausführlich. */
      if (m.omu && !m.datum) return t('news.synchroOhneTag', { was: synchroOhneTagWas(m) })
      if (m.omu === 'synchro-erwartet') return t('news.omuErwartet', { datum, anbieter }) + lautQuelle(m, am)
      if (m.omu === 'synchro-offen-reihe') return t('news.omuOffenReihe', { datum, anbieter }) + lautQuelle(m, am)
      if (m.omu) return t('news.omuAngekuendigt', { anbieter }) + lautQuelle(m, am)
      if (m.platform === 'tv' && m.datum) return t(m.premiere ? 'news.angekuendigtTvPremiere' : 'news.angekuendigtTv', { sender: m.anbieter ? ` bei ${m.anbieter}` : '', tag: weekdayName(m.datum), datum }) + lautQuelle(m, am)
      if (m.von) return t(m.bis && m.bis !== m.von ? 'news.angekFolgen' : 'news.angekFolge', { von: m.von, bis: m.bis ?? '', datum, anbieter }) + lautQuelle(m, am)
      if (m.schonKaufbar) return t('news.angekAbo', { datum, anbieter }) + lautQuelle(m, am)
      if (m.jahre && anbieter) return t(m.discSeitText ? 'news.angekNachJahrenStream' : 'news.angekNachJahren', { jahre: m.jahre, datum, anbieter, disc: m.discSeitText ?? '' }) + lautQuelle(m, am)
      return t('news.angekuendigt', { datum, anbieter }) + lautQuelle(m, am)
    case 'rhythmus':
      return t('news.angekRhythmus', { datum, anbieter, zahl: folgenProWoche(m.proWoche ?? [0, 0]) })
    case 'takt':
      return taktSatz(m)
    case 'offiziell':
      return t(`news.offiziell.${m.kategorie ?? 'termin'}` as never)
    case 'aktion':
      return t('news.aktion', { anbieter: m.anbieter ?? '', bis: m.bisZeit ? endeKurz(m.bisZeit) : '', ausgabe: m.ausgabe ?? '' })
    case 'disc':
      return t(m.ausgabe ? 'news.discAusgabe' : 'news.disc', { datum, ausgabe: m.ausgabe ?? '' }) + lautQuelle(m, am)
    case 'kino':
      return t('news.kino', { datum }) + lautQuelle(m, am)
    case 'verspaetet':
      return t('news.verspaetet', { von: m.von ?? '', datum, wie: ankuendigungsWort(m.angekuendigtBelegt) })
    case 'nachgetragen':
      return m.zeit && m.datum
        ? t('news.nachgetragenZeit', { von: m.von ?? 1, tag: weekdayName(m.datum), datum, zeit: uhrzeitKurz(m.zeit), anbieter })
        : t('news.nachgetragen', { von: m.von ?? 1, datum, anbieter })
    case 'nachgereicht': {
      const erwartet = aufzaehlen((m.erwartet ?? []).map((d) => (m.erwartet!.length > 1 ? datumKurz(d).slice(0, 6) : datumKurz(d))))
      const wie = ankuendigungsWort(m.angekuendigtBelegt)
      const p = m.planmaessig
      const plan = p?.length ? (p.length > 1 ? t('news.planMehrere', { von: p[0]!, bis: p.at(-1)! }) : t('news.planEine', { n: p[0]! })) : ''
      const mehrere = m.bis !== undefined && m.bis !== m.von
      if (plan) return t(mehrere ? 'news.nachgereichtMehrereMitPlan' : 'news.nachgereichtMitPlan', { von: m.von ?? '', bis: m.bis ?? '', plan, erwartet, wie })
      return mehrere
        ? t('news.nachgereichtMehrere', { von: m.von ?? '', bis: m.bis ?? '', erwartet, wie })
        : t('news.nachgereicht', { von: m.von ?? '', erwartet, wie })
    }
  }
}

/** Die Kurzform für die Übersichtszeile — Stichworte, kein Satz. */
export function newsKurz(m: NewsMeldung): string {
  const anbieter = anbieterDerMeldung(m)
  const datum = m.datum ? datumKurz(m.datum) : ''
  switch (m.art) {
    case 'neu':
      if (m.weiterer) return t('news.kurz.auchBei')
      return anbieter ? t('news.kurz.neu', { anbieter }) : t('news.art.neu')
    case 'folgen':
    case 'nachgereicht':
      return m.bis !== undefined && m.bis !== m.von
        ? t('news.kurz.folgen', { von: m.von ?? '', bis: m.bis, anbieter })
        : t('news.kurz.folge', { von: m.von ?? '', anbieter })
    case 'angekuendigt':
      if (m.omu && !m.datum) return t('news.kurz.synchroOhneTag', { was: synchroOhneTagWas(m) })
      if (m.omu === 'synchro-erwartet') return t('news.kurz.omuErwartet', { datum, anbieter })
      if (m.omu === 'synchro-offen-reihe') return t('news.kurz.omuOffenReihe', { datum, anbieter })
      if (m.von && m.platform !== 'tv') return t(m.bis && m.bis !== m.von ? 'news.kurz.angekFolgen' : 'news.kurz.angekFolge', { von: m.von, bis: m.bis ?? '', datum, anbieter })
      return t('news.kurz.angekuendigt', { datum, anbieter: (m.platform === 'tv' && m.anbieter) || anbieter })
    case 'rhythmus':
      return t('news.kurz.angekRhythmus', { zahl: folgenProWoche(m.proWoche ?? [0, 0]), datum, anbieter })
    case 'takt':
      return taktKurz(m)
    case 'offiziell':
      return t(`news.offiziell.${m.kategorie ?? 'termin'}` as never)
    case 'aktion':
      return t('news.kurz.aktion', { anbieter: m.anbieter ?? '', bis: m.bisZeit ? endeKurz(m.bisZeit) : '' })
    case 'disc':
      return t(m.ausgabe ? 'news.kurz.discAusgabe' : 'news.kurz.disc', { datum, ausgabe: m.ausgabe ?? '' })
    case 'kino':
      return t('news.kurz.kino', { datum })
    case 'verspaetet':
      return t('news.kurz.verspaetet', { von: m.von ?? '', datum })
    case 'nachgetragen':
      return t('news.kurz.nachgetragen', { von: m.von ?? 1, datum, anbieter })
  }
}

/** „16.09., 23.09. und 30.09." */
function aufzaehlen(teile: string[]): string {
  return teile.length > 1 ? `${teile.slice(0, -1).join(', ')} und ${teile.at(-1)}` : (teile[0] ?? '')
}
