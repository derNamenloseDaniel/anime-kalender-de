// Attrappe für globalThis.fetch im Prozesstest pipeline/check-anime2you-weiche.ts: ein Feed mit einem Artikel nur aus Disc-Tabellen (17 Reihen, eine mehr
// als Claudes Grenze je Artikel zulässt) und einem Streaming-Artikel. `A2Y_NUR_DISC=1` lässt den Streaming-Artikel weg.
const eintrag = (id, titel) => `<item><title>${titel}</title><link>https://www.anime2you.de/news/${id}/x/</link><pubDate>Wed, 09 Dec 2026 18:05:00 +0100</pubDate><description>x</description></item>`
const zelle = (t) => `<td>${t}</td>`
const reihe = (n) => `<tr>${zelle(`Testserie – Vol. ${n} (Limited Edition)`)}${zelle('25.03.')}${zelle('Blu-ray')}</tr>`
const reihen = Array.from({ length: 17 }, (_, i) => reihe(i + 1)).join('')
const seite = (rumpf) => `<html><body><article>${rumpf}</article></body></html>`
const disc = seite(`<p>Amazon hat neue Blu-rays von »Testserie« im Sortiment.</p><p>KSM Anime:</p><table><tr>${zelle('Titel')}${zelle('Termin')}${zelle('Format')}</tr>${reihen}</table><p>© Testkomitee</p>`)
const stream = seite('<p>Crunchyroll erweitert sein Programm um zwei Anime mit deutscher Sprachausgabe.</p>')
const items = [eintrag(900001, '17 Blu-ray-Neuheiten bei Amazon vorbestellbar'), ...(process.env.A2Y_NUR_DISC === '1' ? [] : [eintrag(900002, 'Zwei Neuzugänge auf Crunchyroll')])]

globalThis.fetch = async (url) => {
  const adresse = String(url)
  if (adresse.includes('/news/900001/')) return new Response(disc, { status: 200 })
  if (adresse.includes('/news/900002/')) return new Response(stream, { status: 200 })
  if (adresse.includes('/feed/')) return new Response(`<rss><channel>${adresse.includes('paged=') ? '' : items.join('')}</channel></rss>`, { status: 200 })
  return new Response('nicht gefunden', { status: 404 })
}
