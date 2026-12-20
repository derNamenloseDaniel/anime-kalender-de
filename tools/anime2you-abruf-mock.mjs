// Attrappe für globalThis.fetch im Prozesstest pipeline/check-anime2you-abruf.ts (Modus in AK_A2Y_MODUS).
import { appendFileSync } from 'node:fs'
const modus = process.env.AK_A2Y_MODUS
const leer = '<rss><channel></channel></rss>'
const eintrag = '<rss><channel><item><title>Netflix: Neue Serie</title><link>https://www.anime2you.de/a1/</link><description>Die Serie ist ab sofort bei Netflix zu sehen.</description></item></channel></rss>'
const hinweisAlt = '<rss><channel><item><title>Netflix: Neue Serie</title><link>https://www.anime2you.de/a2/</link><pubDate>Mon, 01 Jun 2020 10:00:00 +0000</pubDate><description>Die Serie ist ab sofort bei Netflix mit deutscher Synchronisation zu sehen.</description></item></channel></rss>'

// Sammelartikel „… Blu-ray-Termine … verschoben“ (Modus `sammel-tabelle`, pipeline/check-anime2you-sammel-tabelle.ts): vier Meldungen im Disc-Feed, zwei mit Tabelle, zwei ohne. Eigene Kennungen 9100001 bis 9100004.
const sammelMeldung = (nr, titel) =>
  `<item><title>${titel}</title><link>https://www.anime2you.de/news/${nr}/probe/</link><pubDate>Sat, 19 Dec 2026 16:15:00 +0000</pubDate><description>Händler haben die Blu-ray-Termine verschoben. Wir fassen zusammen.</description></item>`
const sammelFeed = `<rss><channel>${[
  sammelMeldung(9100001, 'Zwei Blu-ray-Termine von Probe Alpha verschoben'),
  sammelMeldung(9100002, 'Zwei Blu-ray-Termine von Probe Beta verschoben'),
  sammelMeldung(9100003, 'Drei Blu-ray-Termine von Probe Gamma verschoben'),
  sammelMeldung(9100004, 'Vier Blu-ray-Termine von Probe Delta verschoben'),
].join('')}</channel></rss>`
const zeile = (titel, alt, neu) => `<tr><td>${titel}</td><td>${alt}</td><td>${neu}</td></tr>`
const sammelArtikel = (zeilen) => `<html><body><article><p>Wir fassen zusammen.</p>${zeilen ? `<table><tr><th>Titel</th><th>Alt</th><th>Neu</th></tr>${zeilen}</table>` : ''}</article></body></html>`
const sammelSeiten = {
  9100001: sammelArtikel(zeile('Probe Alpha – Vol. 1 (Limited Edition)', '11.12.', '18.12.') + zeile('Probe Alpha – Vol. 2 (Limited Edition)', '18.12.', '15.01.')),
  9100002: sammelArtikel(zeile('Probe Beta – Staffel 1 (Komplettbox)', '20.11.', '11.12.') + zeile('Probe Beta Film', '05.02.', '05.03.')),
  9100003: sammelArtikel(''),
  9100004: sammelArtikel(''),
}

// Modus `sammel-spaet` (N-822): ein Sammelartikel von heute (Kennung 9100005), dessen Seite erst im Lauf mit AK_A2Y_TABELLE=1 ihre Tabelle trägt; jeder Artikelabruf steht in AK_A2Y_LOG.
const spaetFeed = () =>
  `<rss><channel><item><title>Zwei Blu-ray-Termine von Probe Epsilon verschoben</title><link>https://www.anime2you.de/news/9100005/probe/</link><pubDate>${new Date().toUTCString()}</pubDate><description>Händler haben die Blu-ray-Termine verschoben. Wir fassen zusammen.</description></item></channel></rss>`

globalThis.fetch = async (url) => {
  const adresse = String(url)
  const antwort = (status, text) => new Response(text, { status })
  if (modus === 'sammel-spaet') {
    if (adresse.includes('/disc-news/feed/')) return antwort(200, spaetFeed())
    if (!adresse.includes('/news/9100005/')) return adresse.includes('/feed/') ? antwort(200, leer) : antwort(403, 'Artikel gesperrt')
    appendFileSync(process.env.AK_A2Y_LOG, `${adresse}\n`)
    return antwort(200, sammelArtikel(process.env.AK_A2Y_TABELLE === '1' ? zeile('Probe Epsilon – Vol. 1 (Limited Edition)', '11.12.', '18.12.') : ''))
  }
  if (modus === 'sammel-tabelle') {
    if (adresse.includes('/disc-news/feed/')) return antwort(200, sammelFeed)
    const seite = sammelSeiten[/\/news\/(\d+)\//.exec(adresse)?.[1]]
    if (seite) return antwort(200, seite)
    return adresse.includes('/feed/') ? antwort(200, leer) : antwort(403, 'Artikel gesperrt')
  }
  if (!adresse.includes('/feed/')) return antwort(403, 'Artikel gesperrt')
  if (modus === 'netz') throw new Error('Netz weg')
  if (modus === 'alle403') return antwort(403, 'Forbidden')
  if (modus === 'teil403' && adresse.includes('/disc-news/')) return antwort(403, 'Forbidden')
  if (modus === 'artikel403' && adresse.includes('/streaming-news/')) return antwort(200, eintrag)
  // Sprachhinweis ohne Tag, Veröffentlichung weit in der Vergangenheit: der Vorrat muss ihn verwerfen (pipeline/check-anime2you-bleibt.ts).
  if (modus === 'sprachhinweis-alt' && adresse.includes('/streaming-news/')) return antwort(200, hinweisAlt)
  return antwort(200, leer)
}
