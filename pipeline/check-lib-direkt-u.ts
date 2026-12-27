/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil U):
 * `lohntLesung` (anime2you-artikel), `leserZeile` (anime2you-leser), `alsIso` (anisearch-folgen-seite), `regelnFuer` (anisearch-robots),
 * `hatArchiv` (anisearch-archiv-vorrang), `istWebkanal` (cartoon-aufnahme), `cartoonSchluessel` (cartoon-cover-masse),
 * `jahrFolgen` (cartoon-handliste), `neueKennung` (cartoon-tote) und `eigenSchluessel` (eigene-cover-masse).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: Dateien liegen in einer Wegwerf-Wurzel unter `os.tmpdir()` (`AK_ROOT` und Arbeitsordner), die Suche von `neueKennung` ist eine eingespeiste Attrappe.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CartoonEintrag } from './lib/cartoons.ts'
import type { LeserLauf } from './lib/anime2you-leser.ts'
import type { TmdbSuchtreffer } from './lib/cartoon-handliste.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-u-'))
const arbeitsordner = process.cwd()
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { lohntLesung } = await import('./lib/anime2you-artikel.ts')
const { leserZeile } = await import('./lib/anime2you-leser.ts')
const { alsIso } = await import('./lib/anisearch-folgen-seite.ts')
const { regelnFuer } = await import('./lib/anisearch-robots.ts')
const { hatArchiv } = await import('./lib/anisearch-archiv-vorrang.ts')
const { istWebkanal } = await import('./lib/cartoon-aufnahme.ts')
const { cartoonSchluessel } = await import('./lib/cartoon-cover-masse.ts')
const { jahrFolgen } = await import('./lib/cartoon-handliste.ts')
const { neueKennung } = await import('./lib/cartoon-tote.ts')
const { eigenSchluessel } = await import('./lib/eigene-cover-masse.ts')

// ---------- anime2you-artikel: lohntLesung (Anzeige-Urteil: Deutschland-Bezug, Sprachbefund oder Anbieterwort im Kopf des Artikels) ----------
function pruefeLohntLesung(): void {
  // Ohne jeden Bezug: japanische Ankündigung, Figur, Trailer.
  gleich('lohntLesung: kein Bezug, kein Anbieter, Sprachbefund unklar → false', lohntLesung('Neuer Trailer zu Figur X', 'Ein japanischer Teaser.'), false)
  gleich('lohntLesung: Anbieterwort im Text (Crunchyroll) → true', lohntLesung('Anime Y startet', 'Läuft bei Crunchyroll.'), true)
  gleich('lohntLesung: Anbieterwort im Titel, Großschreibung egal (NETFLIX) → true', lohntLesung('NETFLIX meldet', 'Nichts.'), true)
  gleich('lohntLesung: Anbieter „ADN“ als eigenes Wort → true', lohntLesung('Anime T', 'Streamt auf ADN.'), true)
  gleich('lohntLesung: „adn“ mitten in einem Wort (Radnor) ist kein Anbieter → false', lohntLesung('Die Radnor-Chroniken', 'Nichts weiter.'), false)
  // Deutschland-Bezug ohne Anbieter und ohne Sprachbefund.
  gleich('lohntLesung: „Deutschland“ im Text trägt den Bezug, Sprachbefund bleibt unklar → true', lohntLesung('Anime Z', 'Die Serie erscheint in Deutschland im Herbst.'), true)
  // Sprachbefund ≠ unklar genügt allein.
  gleich('lohntLesung: Synchro bestätigt (Befund ja) → true', lohntLesung('Anime V', 'Die deutsche Synchro wurde bestätigt.'), true)
  gleich('lohntLesung: Synchro offen (Befund offen) → true', lohntLesung('Anime U', 'Ob es eine deutsche Synchro gibt, ist noch offen.'), true)
  gleich('lohntLesung: nur Originalton mit Untertiteln (Befund nein) → true, auch das ist eine Aussage zur Sprache', lohntLesung('Anime S', 'Nur im Originalton mit Untertiteln.'), true)
  // Der Nebenteil (Einkauf, Handlung) zählt nicht mit.
  gleich('lohntLesung: Anbieterwort erst hinter „Jetzt bestellen“ → false', lohntLesung('Anime W', 'Kurze Meldung.\nJetzt bestellen\nBlu-ray bei Amazon'), false)
  gleich('lohntLesung: dasselbe Wort ohne Nebenteil-Marke davor → true', lohntLesung('Anime W', 'Kurze Meldung.\nBlu-ray bei Amazon'), true)
  gleich('lohntLesung: Anbieterwort erst hinter „Handlung:“ → false', lohntLesung('Anime W', 'Kurze Meldung.\nHandlung:\nDie Helden sehen Netflix.'), false)
  gleich('lohntLesung: der Titel steht vor dem Abschnitt und zählt, auch wenn der Text nur Nebenteil ist', lohntLesung('Anime auf Netflix', 'Kurze Meldung.\nJetzt streamen\nNichts.'), true)
  // Jede Marke des Nebenteils schneidet ab (hinter ihr steht ein Anbieterwort), eingerückt hinter dem Zeilenumbruch ebenso.
  const marken = ['Jetzt bestellen', 'Jetzt vorbestellen', 'Jetzt streamen', 'Mehr zum Thema', 'Deutscher Trailer', 'Externer Inhalt', 'Teaser:', 'Trailer:', 'Visual:', 'Handlung:']
  for (const m of marken) gleich(`lohntLesung: Marke „${m}“ schneidet den Nebenteil ab → false`, lohntLesung('Anime Q', `Kurze Meldung.\n  ${m}\nBlu-ray bei Amazon`), false)
  gleich('lohntLesung: eine Marke mitten in der Zeile (ohne Umbruch davor) schneidet nicht', lohntLesung('Anime Q', 'Kurze Meldung. Handlung: Blu-ray bei Amazon'), true)
  // Jedes Anbieter- und Senderwort der Liste trägt allein (außer „prosieben“, das auch der Deutschland-Bezug kennt).
  const woerter = ['netflix', 'crunchyroll', 'prime video', 'disney+', 'adn', 'aniverse', 'wow', 'joyn', 'rtl+', 'paramount', 'sat.1', 'kabel eins', 'nickelodeon', 'blu-ray', 'dvd', 'steelbook', 'kinostart']
  for (const w of woerter) gleich(`lohntLesung: Anbieterwort „${w}“ allein → true`, lohntLesung('Anime P', `Meldung zu ${w} heute.`), true)
  gleich('lohntLesung: „wow“ nur als ganzes Wort („Showowned“ → false)', lohntLesung('Anime P', 'Showowned heute.'), false)
  gleich('lohntLesung: „dvd“ nur als ganzes Wort („dvdx“ → false)', lohntLesung('Anime P', 'Meldung zu dvdx heute.'), false)
  gleich('lohntLesung: „sat.1“ mit echtem Punkt („satx1“ → false)', lohntLesung('Anime P', 'Meldung zu satx1 heute.'), false)
}

// ---------- anime2you-leser: leserZeile (Protokollzeile eines Laufs) ----------
const lauf = (aenderung: Partial<LeserLauf>): LeserLauf => ({
  am: '2026-12-01',
  leser: 12,
  verglichen: 8,
  gleich: 6,
  abweichend: 2,
  nurLeser: 4,
  nurClaude: 3,
  quote: 0.25,
  belastbar: 5,
  widerspruch: 1,
  deutschJa: 7,
  ausgelassen: {},
  faelle: [],
  faelleGekappt: 0,
  ...aenderung,
})

function pruefeLeserZeile(): void {
  gleich(
    'leserZeile: im Schatten, Quote 25,0 %',
    leserZeile(lauf({}), new Set()),
    'Leser im Schatten: 12 Aussagen, 8 gegen Claude verglichen (gleich 6, abweichend 2, Quote 25.0 %), nur Leser 4, nur Claude 3, als Termin belastbar 5 (Widerspruch 1), deutsch ja 7',
  )
  gleich(
    'leserZeile: scharf und Quote offen (null), andere Zahlen',
    leserZeile(lauf({ leser: 30, verglichen: 3, gleich: 1, abweichend: 2, nurLeser: 9, nurClaude: 8, quote: null, belastbar: 6, widerspruch: 4, deutschJa: 11 }), new Set(['disc', 'tv'] as const)),
    'Leser SCHARF für disc, tv: 30 Aussagen, 3 gegen Claude verglichen (gleich 1, abweichend 2, Quote offen), nur Leser 9, nur Claude 8, als Termin belastbar 6 (Widerspruch 4), deutsch ja 11',
  )
  gleich('leserZeile: Quote 0 ist eine Zahl, nicht „offen“', leserZeile(lauf({ quote: 0 }), new Set()).includes('Quote 0.0 %)'), true)
  gleich('leserZeile: Quote auf eine Nachkommastelle gerundet (1/15 → 6.7 %)', leserZeile(lauf({ quote: 1 / 15 }), new Set()).includes('Quote 6.7 %)'), true)
}

// ---------- anisearch-folgen-seite: alsIso ----------
function pruefeAlsIso(): void {
  gleich('alsIso: „14. Jul 2016“', alsIso('14. Jul 2016'), '2016-07-14')
  gleich('alsIso: einstelliger Tag wird auf zwei Stellen gebracht', alsIso('1. Mär 2020'), '2020-03-01')
  gleich('alsIso: „Mar“ ohne Umlaut meint auch März', alsIso('7. Mar 2019'), '2019-03-07')
  gleich('alsIso: ausgeschriebener Monat zählt über die ersten drei Buchstaben', alsIso('5. Dezember 2021'), '2021-12-05')
  gleich('alsIso: Großbuchstaben (OKT)', alsIso('31. OKT 2018'), '2018-10-31')
  gleich('alsIso: Punkt hinter dem Monat (Mai.)', alsIso('3. Mai. 2019'), '2019-05-03')
  gleich('alsIso: geschütztes Leerzeichen (&nbsp;) als Trenner', alsIso('14.&nbsp;Jul&nbsp;2016'), '2016-07-14')
  gleich('alsIso: Leerraum drumherum wird abgeschnitten', alsIso('  14. Jul 2016  '), '2016-07-14')
  gleich('alsIso: letzter Tag des Jahres', alsIso('31. Dez 1999'), '1999-12-31')
  const monate: [string, string][] = [['Jan', '01'], ['Feb', '02'], ['Mär', '03'], ['Mar', '03'], ['Apr', '04'], ['Mai', '05'], ['Jun', '06'], ['Jul', '07'], ['Aug', '08'], ['Sep', '09'], ['Okt', '10'], ['Nov', '11'], ['Dez', '12']]
  for (const [kurz, nr] of monate) gleich(`alsIso: Monat „${kurz}“ → ${nr}`, alsIso(`9. ${kurz} 2017`), `2017-${nr}-09`)
  gleich('alsIso: englisches „May“ kennt die Tabelle nicht (aniSearch schreibt „Mai“)', alsIso('9. May 2017'), undefined)
  gleich('alsIso: Punkt hinter dem Tag fehlt („14 Jul 2016“)', alsIso('14 Jul 2016'), undefined)
  gleich('alsIso: Text hinter dem Jahr', alsIso('14. Jul 2016 Mo'), undefined)
  gleich('alsIso: Datum ohne Tag („Jul 2016“) wird verworfen', alsIso('Jul 2016'), undefined)
  gleich('alsIso: unbekannter Monat (Foo)', alsIso('14. Foo 2016'), undefined)
  gleich('alsIso: Jahr nur zweistellig', alsIso('14. Jul 16'), undefined)
  gleich('alsIso: dreistelliger Tag', alsIso('123. Jul 2016'), undefined)
  /* Seit der Kalenderprobe (istKalenderTag) fallen „123.“ und „16“ ohnehin durch; die Ziffernzahl zeigt sich nur an gültigen Zahlenwerten. */
  gleich('alsIso: dreistelliger Tag mit führender Null (im Kalender gültig)', alsIso('012. Jul 2016'), undefined)
  gleich('alsIso: Jahr nur dreistellig (im Kalender gültig)', alsIso('14. Jul 201'), undefined)
  gleich('alsIso: Text davor (nicht verankert gelesen)', alsIso('Am 14. Jul 2016'), undefined)
  gleich('alsIso: leerer Text', alsIso(''), undefined)
  gleich('alsIso: fehlender Text (undefined) wirft nicht', alsIso(undefined as unknown as string), undefined)
}

// ---------- anisearch-robots: regelnFuer ----------
const ROBOTS = [
  'User-agent: *',
  'Disallow: /privat',
  'Allow: /privat/offen # Kommentar',
  '',
  'User-agent: spezialbot',
  'Disallow: /alles',
  '',
  'User-agent: Mozilla',
  'User-agent: andere',
  'Disallow: /moz',
  'Sitemap: https://example.org/sitemap.xml',
  '',
].join('\r\n')

function pruefeRegelnFuer(): void {
  gleich(
    'regelnFuer: Browser-Kennung trifft „*“ und die Gruppe „mozilla“, in Dateireihenfolge, Kommentar und CRLF abgeschnitten',
    regelnFuer(ROBOTS, 'Mozilla/5.0 (X11) Chrome/126.0'),
    [
      { erlaubt: false, muster: '/privat' },
      { erlaubt: true, muster: '/privat/offen' },
      { erlaubt: false, muster: '/moz' },
    ],
  )
  gleich(
    'regelnFuer: fremde Kennung bekommt nur die Gruppe „*“',
    regelnFuer(ROBOTS, 'Fremdbot/1'),
    [
      { erlaubt: false, muster: '/privat' },
      { erlaubt: true, muster: '/privat/offen' },
    ],
  )
  gleich(
    'regelnFuer: Gruppenname wird klein verglichen (Kennung „SpezialBot“)',
    regelnFuer(ROBOTS, 'SpezialBot/2'),
    [
      { erlaubt: false, muster: '/privat' },
      { erlaubt: true, muster: '/privat/offen' },
      { erlaubt: false, muster: '/alles' },
    ],
  )
  gleich(
    'regelnFuer: zweiter Name derselben Gruppe („andere“) gilt ebenso',
    regelnFuer(ROBOTS, 'andere'),
    [
      { erlaubt: false, muster: '/privat' },
      { erlaubt: true, muster: '/privat/offen' },
      { erlaubt: false, muster: '/moz' },
    ],
  )
  gleich('regelnFuer: ohne Gruppe „*“ nur die eigene Gruppe', regelnFuer('User-agent: botx\nDisallow: /x', 'BotX'), [{ erlaubt: false, muster: '/x' }])
  gleich('regelnFuer: ohne Gruppe „*“ und ohne Treffer nichts', regelnFuer('User-agent: botx\nDisallow: /x', 'Anderer'), [])
  gleich('regelnFuer: Regeln vor der ersten User-agent-Zeile gehören niemandem', regelnFuer('Disallow: /frei\nUser-agent: *\nAllow: /a', 'Irgendwer'), [{ erlaubt: true, muster: '/a' }])
  gleich(
    'regelnFuer: Crawl-delay zwischen zwei User-agent-Zeilen beendet die Gruppe nicht (beide Namen gelten)',
    regelnFuer('User-agent: foobot\nCrawl-delay: 5\nUser-agent: barbot\nDisallow: /x', 'Foobot'),
    [{ erlaubt: false, muster: '/x' }],
  )
  gleich(
    'regelnFuer: nach einer Regel beginnt mit der nächsten User-agent-Zeile eine neue Gruppe',
    regelnFuer('User-agent: foobot\nDisallow: /a\nUser-agent: barbot\nDisallow: /b', 'Foobot'),
    [{ erlaubt: false, muster: '/a' }],
  )
  gleich('regelnFuer: Feldnamen in Großschreibung (DISALLOW, ALLOW)', regelnFuer('USER-AGENT: *\nDISALLOW: /d\nALLOW: /e', 'X'), [
    { erlaubt: false, muster: '/d' },
    { erlaubt: true, muster: '/e' },
  ])
  gleich('regelnFuer: leeres Disallow bleibt als Regel mit leerem Muster', regelnFuer('User-agent: *\nDisallow:', 'X'), [{ erlaubt: false, muster: '' }])
  gleich('regelnFuer: leerer Gruppenname gilt für niemanden', regelnFuer('User-agent:\nDisallow: /x', 'Mozilla'), [])
  gleich('regelnFuer: Zeilen ohne Doppelpunkt werden übergangen', regelnFuer('Unsinn ohne Feld\nUser-agent: *\nDisallow: /y', 'X'), [{ erlaubt: false, muster: '/y' }])
  gleich('regelnFuer: eingerückte Zeilen gelten (Leerraum vor dem Feldnamen)', regelnFuer('  User-agent: *\n\t Disallow: /i', 'X'), [{ erlaubt: false, muster: '/i' }])
  gleich('regelnFuer: leerer Text', regelnFuer('', 'X'), [])
}

// ---------- anisearch-archiv-vorrang: hatArchiv (Datei data/anisearch-raw/<Kennung>.html.gz relativ zum Arbeitsordner) ----------
function pruefeHatArchiv(): void {
  mkdirSync(join(wurzel, 'data', 'anisearch-raw'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'anisearch-raw', '123.html.gz'), 'x')
  writeFileSync(join(wurzel, 'data', 'anisearch-raw', '125.html'), 'x')
  process.chdir(wurzel)
  try {
    gleich('hatArchiv: Archivdatei liegt da → true', hatArchiv(123), true)
    gleich('hatArchiv: andere Kennung ohne Datei → false', hatArchiv(124), false)
    gleich('hatArchiv: nur eine ungepackte .html derselben Kennung zählt nicht → false', hatArchiv(125), false)
    gleich('hatArchiv: Kennung 12 ist nicht Kennung 123 (kein Teilname) → false', hatArchiv(12), false)
  } finally {
    process.chdir(arbeitsordner)
  }
}

// ---------- cartoon-aufnahme: istWebkanal ----------
function pruefeIstWebkanal(): void {
  for (const n of ['YouTube', 'youtube.com', 'Twitch', 'TikTok', 'Vimeo', 'Dailymotion']) gleich(`istWebkanal: „${n}“ ist ein Webkanal`, istWebkanal(n), true)
  for (const n of ['Netflix', 'Disney Channel', 'ABC', 'Toggo']) gleich(`istWebkanal: „${n}“ ist ein Sender, kein Webkanal`, istWebkanal(n), false)
  gleich('istWebkanal: Wort nur mittendrin („The YouTube Channel“) zählt nicht, es wird am Anfang verglichen', istWebkanal('The YouTube Channel'), false)
  gleich('istWebkanal: führendes Leerzeichen verhindert den Treffer', istWebkanal(' youtube'), false)
  gleich('istWebkanal: kein Netzwerk (undefined) → false', istWebkanal(undefined), false)
  gleich('istWebkanal: leeres Netzwerk → false', istWebkanal(''), false)
}

// ---------- Schlüssel der Maße-Tabellen ----------
function pruefeSchluessel(): void {
  gleich('cartoonSchluessel: Vorsatz „cartoon:“ vor dem Pfad', cartoonSchluessel('/abc.jpg'), 'cartoon:/abc.jpg')
  gleich('cartoonSchluessel: anderer Pfad, Pfad unverändert', cartoonSchluessel('/x-Y_1.jpg'), 'cartoon:/x-Y_1.jpg')
  gleich('cartoonSchluessel: leerer Pfad', cartoonSchluessel(''), 'cartoon:')
  gleich('eigenSchluessel: Vorsatz „eigen:“ vor der Datei', eigenSchluessel('anisearch/126.webp'), 'eigen:anisearch/126.webp')
  gleich('eigenSchluessel: andere Datei, Datei unverändert', eigenSchluessel('anisearch/9.webp'), 'eigen:anisearch/9.webp')
  gleich('eigenSchluessel: leere Datei', eigenSchluessel(''), 'eigen:')
  gleich('die beiden Schlüsselräume kollidieren nicht (gleicher Name, anderer Vorsatz)', cartoonSchluessel('/a.jpg') === eigenSchluessel('/a.jpg'), false)
}

// ---------- cartoon-handliste: jahrFolgen ----------
function pruefeJahrFolgen(): void {
  gleich('jahrFolgen: ohne Treffer (undefined) beides „?“', jahrFolgen(undefined), 'Jahr/Folgen ?/?')
  gleich('jahrFolgen: Jahr aus dem Erstausstrahlungstag, Folgenzahl dabei', jahrFolgen({ first_air_date: '2016-07-14', number_of_episodes: 26 }), 'Jahr/Folgen 2016/26')
  gleich('jahrFolgen: Folgenzahl fehlt (die Suche liefert sie nicht) → „?“', jahrFolgen({ first_air_date: '2020-01-02' }), 'Jahr/Folgen 2020/?')
  gleich('jahrFolgen: Jahr fehlt → „?“', jahrFolgen({ number_of_episodes: 12 }), 'Jahr/Folgen ?/12')
  gleich('jahrFolgen: leerer Erstausstrahlungstag → „?“ (leerer Text ist kein Jahr)', jahrFolgen({ first_air_date: '' }), 'Jahr/Folgen ?/?')
  gleich('jahrFolgen: null Folgen bleibt „0“ (nur fehlend wird „?“)', jahrFolgen({ first_air_date: '2018-05-05', number_of_episodes: 0 }), 'Jahr/Folgen 2018/0')
  gleich('jahrFolgen: ein bloßes Jahr als Tag', jahrFolgen({ first_air_date: '2019' }), 'Jahr/Folgen 2019/?')
}

// ---------- cartoon-tote: neueKennung ----------
const toter = (aenderung: Partial<CartoonEintrag>): CartoonEintrag => ({
  id: -400,
  tmdbId: 400,
  titleEn: 'Foo Bar',
  genres: [],
  anbieterDe: [],
  land: [],
  geholtAm: '2026-12-01',
  ...aenderung,
})
const treffer = (id: number, name: string, jahr: string, genre: number[] = [16]): TmdbSuchtreffer => ({
  id,
  name,
  original_name: name,
  first_air_date: `${jahr}-05-01`,
  genre_ids: genre,
})

/** Attrappe der TMDB-Suche: Begriff → Antwort (`null` = Nichtauskunft); schreibt die Begriffe mit. */
function suche(antworten: Record<string, TmdbSuchtreffer[] | null>): { aufruf: string[]; suche: (b: string) => Promise<TmdbSuchtreffer[] | null> } {
  const aufruf: string[] = []
  return {
    aufruf,
    suche: async (b: string) => {
      aufruf.push(b)
      return b in antworten ? antworten[b]! : []
    },
  }
}

async function pruefeNeueKennung(): Promise<void> {
  // Beide Begriffe (englischer und deutscher Titel) werden gesucht, englischer zuerst; ein einziger passender Animationstreffer gewinnt.
  const a = suche({ 'Foo Bar': [treffer(501, 'Foo Bar', '2020')], 'Foo Bar DE': [] })
  gleich('neueKennung: ein Animationstreffer mit gleichem Namen → seine Kennung', await neueKennung(toter({ titleDe: 'Foo Bar DE' }), a.suche), 501)
  gleich('neueKennung: gesucht wird englischer Titel, dann deutscher', a.aufruf, ['Foo Bar', 'Foo Bar DE'])
  // Ohne deutschen Titel und bei gleichem Titel nur ein Abruf.
  const b = suche({ 'Foo Bar': [treffer(502, 'Foo Bar', '2020')] })
  gleich('neueKennung: ohne deutschen Titel → Kennung, ein Abruf', [await neueKennung(toter({}), b.suche), b.aufruf], [502, ['Foo Bar']])
  const c = suche({ 'Foo Bar': [treffer(503, 'Foo Bar', '2020')] })
  gleich('neueKennung: deutscher Titel gleich dem englischen → ein Abruf', [await neueKennung(toter({ titleDe: 'Foo Bar' }), c.suche), c.aufruf], [503, ['Foo Bar']])
  // Der deutsche Titel allein reicht für den Namensvergleich, wenn nur die zweite Suche etwas findet.
  const d = suche({ 'Foo Bar DE': [treffer(504, 'Foo Bar DE', '2020')] })
  gleich('neueKennung: nur die Suche nach dem deutschen Titel findet (Name = deutscher Titel) → Kennung', await neueKennung(toter({ titleDe: 'Foo Bar DE' }), d.suche), 504)
  // Dieselbe Kennung aus beiden Suchen ist ein Treffer, nicht zwei.
  const e = suche({ 'Foo Bar': [treffer(505, 'Foo Bar', '2020')], 'Foo Bar DE': [treffer(505, 'Foo Bar', '2020')] })
  gleich('neueKennung: dieselbe Kennung aus beiden Suchen zählt einfach', await neueKennung(toter({ titleDe: 'Foo Bar DE' }), e.suche), 505)
  // Nichtauskunft.
  const f = suche({ 'Foo Bar': null, 'Foo Bar DE': [treffer(506, 'Foo Bar', '2020')] })
  gleich('neueKennung: Nichtauskunft der ersten Suche → „unklar“, die zweite wird nicht mehr gefragt', [await neueKennung(toter({ titleDe: 'Foo Bar DE' }), f.suche), f.aufruf], ['unklar', ['Foo Bar']])
  const g = suche({ 'Foo Bar': [treffer(507, 'Foo Bar', '2020')], 'Foo Bar DE': null })
  gleich('neueKennung: Nichtauskunft der zweiten Suche → „unklar“ trotz Treffer der ersten', await neueKennung(toter({ titleDe: 'Foo Bar DE' }), g.suche), 'unklar')
  // Kein eindeutiger Treffer.
  const h = suche({ 'Foo Bar': [] })
  gleich('neueKennung: leere Antwort (404 im Sinne „kein Treffer“) → undefined, nicht „unklar“', await neueKennung(toter({}), h.suche), undefined)
  const i = suche({ 'Foo Bar': [treffer(400, 'Foo Bar', '2020')] })
  gleich('neueKennung: der Treffer mit der toten Kennung selbst zählt nicht → undefined', await neueKennung(toter({}), i.suche), undefined)
  const j = suche({ 'Foo Bar': [treffer(508, 'Foo Bar', '2020'), treffer(509, 'Foo Bar', '2021')] })
  gleich('neueKennung: zwei passende Treffer (mehrdeutig) → undefined', await neueKennung(toter({}), j.suche), undefined)
  const k = suche({ 'Foo Bar': [treffer(510, 'Foo Bar', '2020', [35])] })
  gleich('neueKennung: gleicher Name, aber keine Animation (Genre 35) → undefined', await neueKennung(toter({}), k.suche), undefined)
  const l = suche({ 'Foo Bar': [treffer(511, 'Ganz Anders', '2020')] })
  gleich('neueKennung: Animation, aber anderer Name → undefined', await neueKennung(toter({}), l.suche), undefined)
  // Jahr trennt gleichnamige Serien, wenn der Eintrag eines trägt.
  const m = suche({ 'Foo Bar': [treffer(512, 'Foo Bar', '2018'), treffer(513, 'Foo Bar', '2020')] })
  gleich('neueKennung: Eintrag mit Jahr 2020 wählt von zwei Gleichnamigen den von 2020', await neueKennung(toter({ jahr: 2020 }), m.suche), 513)
  const n = suche({ 'Foo Bar': [treffer(514, 'Foo Bar', '2018')] })
  gleich('neueKennung: Jahr 2020 gegen einzigen Treffer von 2018 → undefined', await neueKennung(toter({ jahr: 2020 }), n.suche), undefined)
  const o = suche({ 'Foo Bar': [treffer(515, 'Foo Bar', '2018')] })
  gleich('neueKennung: ohne Jahr beim Eintrag genügt der Namenstreffer (Jahr 2018 irrelevant)', await neueKennung(toter({}), o.suche), 515)
}

try {
  pruefeLohntLesung()
  pruefeLeserZeile()
  pruefeAlsIso()
  pruefeRegelnFuer()
  pruefeHatArchiv()
  pruefeIstWebkanal()
  pruefeSchluessel()
  pruefeJahrFolgen()
  await pruefeNeueKennung()
} finally {
  process.chdir(arbeitsordner)
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-u: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-u: alle Prüfungen bestanden')
