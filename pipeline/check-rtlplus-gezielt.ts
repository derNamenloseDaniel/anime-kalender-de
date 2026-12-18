/**
 * Zusicherungen zu `lib/rtlplus-gezielt.ts` (17.12.2026, Heidi und Wickie bei RTL+): Präfix-Abgleich findet Zusätze wie „-classics“,
 * die Seite muss gegen den Titel bestehen (Folgentitel, sonst Jahr und Folgenlänge), Neuauflagen und Hörbücher fallen heraus, die Suche
 * liest die neuesten Teilkarten zuerst und hört auf, wenn alles gefunden ist. Dazu: der Tiefendurchlauf ersetzt einen geprüften Fund nicht.
 * Ohne Netz (Attrappe für `hole`). Läuft in `check:logic`.
 */
import { gezielteSuche, kern, offeneTitel, type OffenerTitel, pruefeSeite, rtlFolgentitel, rtlKopfzeile, sitemapKandidaten } from './lib/rtlplus-gezielt.ts'
import { uebernimmKandidaten } from './lib/rtlplus-gattung.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const R = 'https://plus.rtl.de/'
/* Wie die echten Seiten vom 17.12.2026: Kopfzeile im Text, Folgentitel als `clip_title` im eingebetteten Zustand (mit \"). */
const seite = (kopf: string, folgen: string[], beschreibung = 'Streame Heidi online') =>
  `<meta name="description" content="${beschreibung}"><p>${kopf}</p><script>self.__next_f.push("${folgen.map((f) => `\\"clip_title\\":\\"${f}\\"`).join(',')}")</script>`
const HEIDI_FOLGEN = ['Der geheimnisvolle Großvater', 'Großvaters Hütte', 'Auf der Weide', 'Der Besuch', 'Der Schneesturm', 'Ein Brief von Tante Dete']
const heidi: OffenerTitel = { id: 2225, namen: ['Heidi', 'Alps no Shoujo Heidi'], jpYear: 1974, deVon: '1977-05-28', runtimeMin: 26, folgen: [...HEIDI_FOLGEN, 'Wo ist Piep?'] }
const classics = seite('Serie • Kinder • 1975 • 23 Min.', HEIDI_FOLGEN)
const neuauflage = seite('Serie • Kinder • 2019 • 21 Min.', ['Angriff auf das Baumhaus', 'Die Mutprobe', 'Der erste Tag auf der Alm'])

pruefe('kern: Akzente, ß und Zeichen fallen weg', kern('Wickie und die starken Männer') === 'wickieunddiestarkenmanner' && kern('Großvater') === 'grossvater')
pruefe('Kopfzeile: Jahr und Folgenlänge', JSON.stringify(rtlKopfzeile(classics)) === '{"jahr":1975,"minuten":23}' && JSON.stringify(rtlKopfzeile('<p>keine</p>')) === '{}')
pruefe('Folgentitel aus clip_title, ohne Doppelte', rtlFolgentitel(seite('', ['A1', 'A1', 'B2'])).join('|') === 'A1|B2', rtlFolgentitel(seite('', ['A1', 'A1', 'B2'])))

/* Seitenurteil */
const urteil = pruefeSeite(classics, heidi)
pruefe('Heidi Classics besteht über die Folgentitel', urteil.passt && urteil.beleg.startsWith('Folgentitel 6 von 6') && urteil.jahr === 1975, urteil)
pruefe('Heidi 3D (2015/2019) fällt über die Folgentitel heraus', !pruefeSeite(neuauflage, heidi).passt, pruefeSeite(neuauflage, heidi))
pruefe('Folgentitel: drei Treffer von zehn reichen nicht (Anteil unter der Hälfte)', !pruefeSeite(seite('Serie • Kinder • 1975 • 23 Min.', [...HEIDI_FOLGEN.slice(0, 3), 'X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7']), heidi).passt)
pruefe('Folgentitel: zwei Treffer von vier reichen nicht (unter drei Treffern)', !pruefeSeite(seite('Serie • Kinder • 1975 • 23 Min.', [...HEIDI_FOLGEN.slice(0, 2), 'X1', 'X2']), heidi).passt)
pruefe('Ohne Folgenliste: Jahr im Fenster und passende Länge bestehen', pruefeSeite(classics, { ...heidi, folgen: [] }).passt)
pruefe('Ohne Folgenliste: Jahr der Neuauflage fällt heraus', !pruefeSeite(neuauflage, { ...heidi, folgen: [] }).passt)
pruefe('Ohne Folgenliste: Wickie 1974 mit Seitenjahr 1972 liegt im Fenster (jpYear − 2)', pruefeSeite(seite('Serie • Kinder • 1972 • 23 Min.', []), { ...heidi, folgen: [] }).passt)
pruefe('Ohne Folgenliste: Jahr eins vor dem Fenster fällt heraus', !pruefeSeite(seite('Serie • Kinder • 1971 • 23 Min.', []), { ...heidi, folgen: [] }).passt)
pruefe('Ohne Folgenliste: deutsche Erstausgabe + 1 ist das Ende des Fensters', pruefeSeite(seite('Serie • Kinder • 1978 • 23 Min.', []), { ...heidi, folgen: [] }).passt && !pruefeSeite(seite('Serie • Kinder • 1979 • 23 Min.', []), { ...heidi, folgen: [] }).passt)
pruefe('Ohne Folgenliste: CGI-Folgen mit 12 Min. fallen über die Länge heraus', !pruefeSeite(seite('Serie • Kinder • 1975 • 12 Min.', []), { ...heidi, folgen: [] }).passt)
pruefe('Ohne Folgenliste und ohne Jahr: kein Urteil zugunsten', !pruefeSeite(seite('', []), { ...heidi, folgen: [] }).passt)
pruefe('Hörbuch fällt heraus, auch mit passendem Jahr', !pruefeSeite(seite('Serie • Kinder • 1975 • 23 Min.', HEIDI_FOLGEN, 'Jetzt Heidi hören ► Weitere Hörbücher'), heidi).passt)
pruefe('Ein Treffer von drei reicht nicht (Anteil ≥ 1/2, mindestens 3)', !pruefeSeite(seite('', ['Der Besuch', 'Fremde Folge', 'Andere Folge']), heidi).passt)
pruefe('Zwei von zwei reichen, wenn die Seite nur zwei nennt', pruefeSeite(seite('', ['Der Besuch', 'Auf der Weide']), heidi).passt)
pruefe('Drei von sechs reichen (Hälfte)', pruefeSeite(seite('', ['Der Besuch', 'Auf der Weide', 'Der Schneesturm', 'Fremd eins', 'Fremd zwei', 'Fremd drei']), heidi).passt)

/* Sitemap-Kandidaten: Präfix mit Zusatz, kein Treffer mitten im Slug, kurze Kerne zählen nicht. */
const karte = (...pfade: string[]) => `<urlset>${pfade.map((p) => `<url><loc>${R}${p}</loc></url>`).join('')}</urlset>`
const k = sitemapKandidaten(karte('heidi-classics-p_269133', 'heidi-p_7599', 'wer-hat-heidi-getotet-p_93576', 'heidi-folge-1-v_1'), [heidi])
pruefe('Kandidaten: Zusatz „-classics“ und der gleichnamige Slug, nicht „wer-hat-heidi“, keine Folgenseite', JSON.stringify(k.get(2225)) === JSON.stringify([`${R}heidi-classics-p_269133`, `${R}heidi-p_7599`]), k.get(2225))
pruefe('Kandidaten: Namen unter fünf Zeichen treffen nichts', sitemapKandidaten(karte('oni-p_1'), [{ ...heidi, namen: ['Oni'] }]).size === 0)

/* Offene Titel */
const offen = offeneTitel(
  [
    { id: 1, titleDe: 'Leerer Weg', streams: [{ platform: 'rtlplus', url: '' }] },
    { id: 2, titleDe: 'Handbeleg ohne Weg', streams: [] },
    { id: 3, titleDe: 'Hat Seite', streams: [{ platform: 'rtlplus', url: '' }, { platform: 'rtlplus', url: `${R}x-p_1` }] },
    { id: 4, titleDe: 'Abgedeckt', streams: [{ platform: 'rtlplus', url: '' }] },
    { id: 5, titleDe: 'Nur Joyn leer', streams: [{ platform: 'joyn', url: '' }] },
  ],
  new Set([2]),
  new Set([4]),
  (id) => (id === 1 ? ['F1'] : []),
)
pruefe('Offen: leerer RTL+-Weg und RTL+-Handbeleg ohne Adresse; nicht mit Seite, abgedeckt oder anderer Anbieter', offen.map((t) => t.id).join() === '1,2' && offen[0]!.folgen[0] === 'F1', offen)

/* Ablauf mit Attrappe: neueste Karte zuerst, Abbruch nach dem Fund, Neuauflage verworfen, Abruffehler einer Seite kippt nichts. */
const seiten: Record<string, string> = {
  [`${R}programs.sitemap.xml`]: `<sitemapindex>${[0, 1, 2].map((i) => `<sitemap><loc>${R}programs.${i}.sitemap.xml</loc></sitemap>`).join('')}</sitemapindex>`,
  [`${R}programs.2.sitemap.xml`]: karte('heidi-p_7599', 'heidi-kaputt-p_5', 'heidi-classics-p_269133'),
  [`${R}programs.1.sitemap.xml`]: karte('heidi-alt-p_9'),
  [`${R}programs.0.sitemap.xml`]: karte(),
  [`${R}heidi-p_7599`]: neuauflage,
  [`${R}heidi-classics-p_269133`]: classics,
}
const geholt: string[] = []
const meldungen: string[] = []
const funde = await gezielteSuche([heidi], {
  hole: async (url) => {
    geholt.push(url)
    if (!(url in seiten)) throw new Error('HTTP 500')
    return seiten[url]!
  },
  pause: async () => {},
  melde: (z) => meldungen.push(z),
  heute: '2026-12-17',
  maxKarten: 40,
  maxSeiten: 5,
})
const fund = funde.get(2225)
pruefe('Ablauf: Heidi Classics gefunden, mit Beleg, Jahr und Tag', fund?.url === `${R}heidi-classics-p_269133` && fund.slug === 'heidi-classics-p_269133' && fund.beleg.startsWith('Folgentitel') && fund.jahr === 1975 && fund.gefundenAm === '2026-12-17' && fund.gattung === 'video', fund)
pruefe('Ablauf: neueste Karte zuerst, nach dem Fund keine weitere Karte', geholt[1] === `${R}programs.2.sitemap.xml` && !geholt.includes(`${R}programs.1.sitemap.xml`), geholt)
pruefe('Ablauf: Neuauflage und Abruffehler stehen namentlich im Protokoll', meldungen.some((m) => m.includes('heidi-p_7599') && m.includes('verworfen')) && meldungen.some((m) => m.includes('heidi-kaputt-p_5') && m.includes('Abruf gescheitert')), meldungen)
const knapp = await gezielteSuche([heidi], { hole: async (u) => seiten[u] ?? '', pause: async () => {}, melde: () => {}, heute: 'x', maxKarten: 40, maxSeiten: 1 })
pruefe('Ablauf: Seitenbudget je Titel gilt (nur die Neuauflage gelesen)', !knapp.has(2225))
const leer: string[] = []
await gezielteSuche([heidi], { hole: async (u) => (u.endsWith('programs.2.sitemap.xml') ? karte('heidi-p_7599') : (seiten[u] ?? karte())), pause: async () => {}, melde: (z) => leer.push(z), heute: 'x', maxKarten: 1, maxSeiten: 5 })
pruefe('Ablauf: Kartenbudget gilt, ohne Fund eine Meldung „ohne Seite“', leer.some((z) => z.includes('ohne Seite (2225') && z.includes('in 1 Teilkarten')), leer)

/* Tiefendurchlauf: ein geprüfter Fund wird nicht durch einen Slug-Treffer ersetzt. */
const bestand = { 2225: { url: `${R}heidi-classics-p_269133`, gattung: 'video' as const, beleg: 'Folgentitel 12 von 12' } }
const tief = await uebernimmKandidaten(bestand, new Map([['2225', [{ url: `${R}heidi-p_7599`, slug: 'heidi-p_7599', titel: 'Heidi' }]]]), async () => neuauflage, async () => {}, () => {}, '2026-12-17', {})
pruefe('Tiefendurchlauf: geprüfter Fund bleibt', tief.bestand[2225]?.url === `${R}heidi-classics-p_269133`, tief.bestand)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-rtlplus-gezielt: ok')
