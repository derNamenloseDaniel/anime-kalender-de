import type { NewsEintrag } from '../../shared/types.ts'
import { titelZiel } from '../../shared/teilen.ts'
import { newsSatz } from '../../web/src/lib/news-text.ts'

/**
 * **Die Nachrichtenseite als RSS 2.0** (18.09.2026, Feature-Vergleich: animeschedule.net).
 *
 * Für Feedreader und Discord-Webhooks, die RSS lesen. Ein Eintrag je Titel und Tag,
 * wie auf der Seite; die Sätze kommen aus `newsSatz()`, also derselbe Wortlaut.
 */
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Voller Name einer Meldung: ein Teil, der die Reihe schon nennt oder einen Doppelpunkt trägt, steht allein; sonst „Reihe: Teil“. */
export function newsName(titel: string, teil?: string): string {
  if (!teil) return titel
  return teil.toLowerCase().startsWith(titel.toLowerCase()) || teil.includes(': ') ? teil : `${titel}: ${teil}`
}

/** Name und Satz; trägt der Name selbst einen Doppelpunkt, trennt ein Gedankenstrich statt eines zweiten. */
export function newsZeile(name: string, satz: string): string {
  return `${name}${name.includes(': ') ? ' –' : ':'} ${satz}`
}

/**
 * `titelId`: eigene Kennung je AniList-Kennung. Die XML-Datei übersetzt der Seitenbau nicht (er fasst nur `.json` an).
 * `mitSeite`: AniList-Kennungen des Hauptbestands; nur diese Titel haben `/t/<ak>/`. Eine Meldung kann auch einen Titel ohne Synchro nennen (zurückgezogene Ankündigung).
 */
export function newsRss(eintraege: NewsEintrag[], siteUrl: string, titelId: (anilist: number) => number, mitSeite: ReadonlySet<number>, max = 60): string {
  const basis = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`
  /*
    **Abgelöste Meldungen gehören nicht in den Feed.** Auf der Seite stehen sie
    durchgestrichen mit Hinweis; ein Feedreader kann das nicht darstellen und
    meldete einen Termin, der so nicht mehr gilt.
  */
  const aktuell = eintraege
    .map((e) => ({ ...e, meldungen: e.meldungen.filter((m) => !m.ersetzt && !m.zurueckgezogen) }))
    .filter((e) => e.meldungen.length)
  const items = aktuell.slice(0, max).map((e) => {
    const tag = e.am.slice(0, 10)
    const saetze = e.meldungen.map((m) => (m.teil ? newsZeile(newsName(e.titel, m.teil), newsSatz(m, tag)) : newsSatz(m, tag)))
    const ersterSatz = newsSatz(e.meldungen[0]!, tag)
    const titel = newsZeile(newsName(e.titel, e.meldungen[0]!.teil), ersterSatz)
    const link = `${basis}${titelZiel(titelId(e.titelId), mitSeite.has(e.titelId), 'news')}`
    /* 12 Uhr Berliner Zeit: Die Meldungen tragen nur einen Tag, keine Uhrzeit. */
    const datum = new Date(`${e.am.slice(0, 10)}T10:00:00Z`).toUTCString()
    return [
      '<item>',
      `<title>${esc(`${titel}${saetze.length > 1 ? ` (+${saetze.length - 1})` : ''}`)}</title>`,
      `<link>${esc(link)}</link>`,
      `<guid isPermaLink="false">${esc(`${e.am.slice(0, 10)}-${e.titelId}`)}</guid>`,
      `<pubDate>${datum}</pubDate>`,
      `<description>${esc(saetze.join('\n'))}</description>`,
      '</item>',
    ].join('')
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>',
    '<title>Anime-Kalender DE – News</title>',
    `<link>${esc(basis)}#/news</link>`,
    `<atom:link href="${esc(basis)}data/feeds/news.xml" rel="self" type="application/rss+xml"/>`,
    '<description>Neue deutsche Synchros, Folgen, Starttermine, Disc- und Kinostarts</description>',
    '<language>de-de</language>',
    ...items,
    '</channel></rss>',
    '',
  ].join('\n')
}
