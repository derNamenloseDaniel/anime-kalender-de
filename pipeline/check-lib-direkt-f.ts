/**
 * Direkte Tests (Teil F) für Funktionen aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, `modulGetestet`):
 * `anisearch-katalog-abgleich.ts` (vorauswahl, namenWert, formatVertraeglich, einwaende), `anime2you-abgleich.ts` (nenntName, nenntAnderen, zeichenfolge, titelPasst),
 * `news.ts` (anbieterMitDeutsch, meldetNeu, ohneKuenstlicheAnkuendigung) und `feed.ts` (decodeEntities, parseFeed, stripHtml; Feed-Text als Literal, kein Abruf).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 */
import type { PlatformId, StreamLink, Title } from '../shared/types.ts'
import { geerbteWege } from '../shared/kanal-anbieter.ts'
import {
  einwaende,
  formatVertraeglich,
  MINDESTWERT,
  namenWert,
  vorauswahl,
  wortIndex,
  type AsEintrag,
  type AsTitel,
  type Kandidat,
  type KatalogTitel,
} from './lib/anisearch-katalog-abgleich.ts'
import { nenntAnderen, nenntName, titelPasst, zeichenfolge } from './lib/anime2you-abgleich.ts'
import { anbieterMitDeutsch, meldetNeu, ohneKuenstlicheAnkuendigung } from './lib/news.ts'
import type { DatiertNews } from './lib/news-verlauf.ts'
import { decodeEntities, parseFeed, stripHtml } from './lib/feed.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

// ---------------------------------------------------------------- feed.ts: decodeEntities
// Reihenfolge im Code: CDATA zuerst, dann benannte Zeichen, `&amp;` zuletzt (kein doppeltes Entschlüsseln).
gleich('decodeEntities: Gedankenstriche', decodeEntities('a&#8211;b&#8212;c'), 'a–b—c')
gleich('decodeEntities: einfache und doppelte Anführungszeichen (typografisch)', decodeEntities('&#8216;x&#8217; &#8220;y&#8221;'), `'x' "y"`)
gleich('decodeEntities: Guillemets und Auslassung', decodeEntities('&#187;a&#171; b&#8230;'), '»a« b…')
gleich('decodeEntities: allgemeine Zahlenform', decodeEntities('&#65;&#252;'), 'Aü')
gleich('decodeEntities: benannte Zeichen', decodeEntities('&quot;a&quot; &apos;b&apos; &lt;i&gt;'), `"a" 'b' <i>`)
gleich('decodeEntities: CDATA-Hülle fällt weg, Inhalt wird entschlüsselt', decodeEntities('<![CDATA[Naruto &amp; Co]]>'), 'Naruto & Co')
gleich('decodeEntities: &amp;lt; wird nur einmal entschlüsselt', decodeEntities('&amp;lt;'), '&lt;')
gleich('decodeEntities: Text ohne Entitäten bleibt', decodeEntities('Frieren – Folge 3'), 'Frieren – Folge 3')
gleich('decodeEntities: leer', decodeEntities(''), '')

// ---------------------------------------------------------------- feed.ts: stripHtml
gleich('stripHtml: Absatzende wird Zeilenumbruch', stripHtml('<p>Hallo</p><p>Welt</p>'), 'Hallo\n Welt')
gleich('stripHtml: Überschrift und Großschreibung der Tags', stripHtml('<H2>Titel</H2>x<P>a</P>b'), 'Titel\nx a\nb')
gleich('stripHtml: <br> in drei Schreibweisen', stripHtml('a<br/>b<br>c<BR />d'), 'a\nb\nc\nd')
gleich('stripHtml: Skript, auch mehrzeilig, fällt samt Inhalt weg (als Leerraum)', stripHtml('vor<script>\nvar a;\n</script>nach'), 'vor nach')
gleich('stripHtml: Skript in Großbuchstaben', stripHtml('vor<SCRIPT>x</SCRIPT>nach'), 'vor nach')
gleich('stripHtml: zwei Skripte, der Text dazwischen bleibt', stripHtml('a<script>1</script>b<script>2</script>c'), 'a b c')
gleich('stripHtml: Stil fällt samt Inhalt weg (als Leerraum)', stripHtml('vor<style>a{x:y}</style>nach'), 'vor nach')
gleich('stripHtml: Stil in Großbuchstaben', stripHtml('vor<STYLE>x</STYLE>nach'), 'vor nach')
gleich('stripHtml: Listen, Blöcke und Tabellenzeilen brechen die Zeile', stripHtml('<ul><li>a</li><li>b</li></ul><div>c</div><table><tr><td>d</td></tr><tr><td>e</td></tr></table>'), 'a\n b\n c\n d \n e')
gleich('stripHtml: übrige Tags werden Leerraum, Leerraum wird zusammengezogen', stripHtml('<b>fett</b>  und\t\t<i>kursiv</i>'), 'fett und kursiv')
gleich('stripHtml: drei und mehr Zeilenumbrüche werden zwei', stripHtml('a\n\n\n\nb'), 'a\n\nb')
gleich('stripHtml: genau drei Zeilenumbrüche werden zwei', stripHtml('a\n\n\nb'), 'a\n\nb')
gleich('stripHtml: zwei Zeilenumbrüche bleiben', stripHtml('a\n\nb'), 'a\n\nb')
gleich('stripHtml: leer', stripHtml(''), '')

// ---------------------------------------------------------------- feed.ts: parseFeed
const XML = `<?xml version="1.0"?><rss><channel><title>Kanal</title><link>https://example.test/</link>
<item><title><![CDATA[Neuer Anime &#8211; Teil 2]]></title><link>https://example.test/a</link><pubDate>Fri, 04 Sep 2026 10:00:00 +0000</pubDate>
<description><![CDATA[<p>Kurz</p>]]></description><content:encoded><![CDATA[<p>Voll</p><p>Text</p>]]></content:encoded></item>
<item><title>  Zweiter
</title><link>https://example.test/b</link><pubDate>kein Datum</pubDate><content:encoded></content:encoded><description>&lt;b&gt;Anriss&lt;/b&gt; &amp; mehr</description></item>
<item><title>Ohne Adresse</title><pubDate>Fri, 04 Sep 2026 10:00:00 +0000</pubDate></item><link>https://example.test/ausserhalb</link>
<item><title>Dritter</title><link>https://example.test/c</link></item>
</channel></rss>`
const posten = parseFeed(XML)
gleich('parseFeed: der Eintrag ohne Link fällt weg, der Kanalkopf zählt nicht', posten.length, 3)
gleich('parseFeed: erster Eintrag vollständig (CDATA, Entität, Datum, Volltext vor Anriss)', posten[0], {
  title: 'Neuer Anime – Teil 2',
  link: 'https://example.test/a',
  publishedAt: '2026-09-04',
  content: 'Voll\n Text',
})
gleich('parseFeed: ungültiges Datum ergibt leeres Datum, leerer Volltext fällt auf den Anriss zurück (Entität erst entschlüsselt, dann Tags entfernt)', posten[1], {
  title: 'Zweiter',
  link: 'https://example.test/b',
  publishedAt: '',
  content: 'Anriss & mehr',
})
gleich('parseFeed: fehlendes Datum und fehlender Text ergeben leere Strings', posten[2], { title: 'Dritter', link: 'https://example.test/c', publishedAt: '', content: '' })
gleich('parseFeed: leerer Text', parseFeed(''), [])
gleich('parseFeed: Feed ohne Einträge', parseFeed('<rss><channel><title>x</title></channel></rss>'), [])

// ---------------------------------------------------------------- anime2you-abgleich.ts: nenntName
pruefe('nenntName: Prime Video im Text, gefragt „Amazon“ (Schreibvariante)', nenntName('Neu bei Prime Video', 'Amazon'))
pruefe('nenntName: gefragt „Prime Video“, im Text „Amazon Prime“', nenntName('Jetzt bei Amazon Prime', 'Prime Video'))
pruefe('nenntName: anderer Anbieter im Text ist kein Treffer', !nenntName('Läuft bei Netflix', 'Prime Video'))
pruefe('nenntName: Groß-/Kleinschreibung egal', nenntName('NETFLIX', 'netflix'))
pruefe('nenntName: ProSiebenMaxx = ProSieben MAXX', nenntName('ProSiebenMaxx zeigt', 'ProSieben MAXX'))
pruefe('nenntName: ProSieben allein steht im Text', nenntName('Sendet auf ProSieben heute', 'ProSieben'))
pruefe('nenntName: „ProSieben MAXX“ im Text zählt nicht für ProSieben', !nenntName('ProSieben MAXX zeigt', 'ProSieben'))
pruefe('nenntName: RTL allein', nenntName('RTL sendet', 'RTL'))
pruefe('nenntName: „RTL ZWEI“ zählt nicht für RTL', !nenntName('RTL ZWEI sendet', 'RTL'))
pruefe('nenntName: „Super RTL“ zählt nicht für RTL', !nenntName('Super RTL sendet', 'RTL'))
pruefe('nenntName: „RTL+“ zählt nicht für RTL', !nenntName('RTL+ Premium', 'RTL'))
pruefe('nenntName: „RTL+“ steht im Text', nenntName('RTL+ Premium', 'RTL+'))
pruefe('nenntName: nach „+“ ist keine Wortgrenze nötig („RTL+Premium“)', nenntName('RTL+Premium', 'RTL+'))
pruefe('nenntName: Sat.1 allein', nenntName('Sat.1 zeigt', 'Sat.1'))
pruefe('nenntName: „Sat.1 Gold“ zählt nicht für Sat.1', !nenntName('Sat.1 Gold zeigt', 'Sat.1'))
pruefe('nenntName: Disney Plus im Text als „Disney+“', nenntName('Auf Disney+ verfügbar', 'Disney Plus'))
pruefe('nenntName: unbekannter Name, ganzes Wort', nenntName('Der Anime Frieren startet', 'Frieren'))
pruefe('nenntName: unbekannter Name, Wortende nicht ganz', !nenntName('Frierende Welt', 'Frieren'))
pruefe('nenntName: unbekannter Name, Wortanfang nicht ganz', !nenntName('xFrieren startet', 'Frieren'))

// ---------------------------------------------------------------- anime2you-abgleich.ts: nenntAnderen
pruefe('nenntAnderen: Zitat nennt Netflix, gefragt Crunchyroll', nenntAnderen('Das Zitat nennt Netflix', 'Crunchyroll'))
pruefe('nenntAnderen: Zitat nennt nur den eigenen Anbieter', !nenntAnderen('Das Zitat nennt Crunchyroll', 'Crunchyroll'))
pruefe('nenntAnderen: zwei Schreibweisen derselben Gruppe sind kein anderer', !nenntAnderen('Amazon und Prime Video', 'Prime Video'))
pruefe('nenntAnderen: „Sky“ und „WOW“ sind eine Gruppe', !nenntAnderen('Sky', 'Wow'))
pruefe('nenntAnderen: „RTL ZWEI“ im Text ist für RTL ein anderer', nenntAnderen('RTL ZWEI', 'RTL'))
pruefe('nenntAnderen: „RTL“ im Text ist für RTL ZWEI ein anderer', nenntAnderen('RTL', 'RTL ZWEI'))
pruefe('nenntAnderen: „RTL ZWEI“ im Text ist für RTL2 (gleiche Gruppe) kein anderer', !nenntAnderen('RTL ZWEI', 'RTL2'))
pruefe('nenntAnderen: unbekannter Name, Zitat nennt Joyn', nenntAnderen('Sendet bei Joyn', 'Frieren'))
pruefe('nenntAnderen: unbekannter Name, Zitat nennt keinen Sender', !nenntAnderen('Nur Text ohne Sender', 'Frieren'))

// ---------------------------------------------------------------- anime2you-abgleich.ts: zeichenfolge
gleich('zeichenfolge: Leerraum fällt weg (Lücke vor Komma)', zeichenfolge('Folge 1122 , ehe'), 'folge1122,ehe')
gleich('zeichenfolge: deutsche Anführungszeichen werden einfach', zeichenfolge('„Hallo“ Welt'), "'hallo'welt")
gleich('zeichenfolge: Guillemets und Apostroph-Formen werden einfach', zeichenfolge('»x« ’y‘ it\'s'), "'x''y'it's")
gleich('zeichenfolge: | ` < > [ ] fallen weg', zeichenfolge('A | B [C] `D` <E>'), 'abcde')
gleich('zeichenfolge: Kleinschreibung auch bei Umlauten', zeichenfolge('ÄÖ'), 'äö')
gleich('zeichenfolge: nur Leerraum', zeichenfolge('  \t\n'), '')

// ---------------------------------------------------------------- anime2you-abgleich.ts: titelPasst
pruefe('titelPasst: Hauptteil vor „:“ genügt', titelPasst("Frieren: Beyond Journey's End", 'Frieren startet im Januar'))
pruefe('titelPasst: Hauptteil vor „ – “ genügt', titelPasst('Solo Leveling – Arise from the Shadow', 'Solo Leveling Staffel 2'))
pruefe('titelPasst: fremder Titel passt nicht', !titelPasst('Frieren – Beyond', 'Ein anderes Werk'))
pruefe('titelPasst: jedes Wort des Hauptteils muss vorkommen (nur „One“)', !titelPasst('One Piece', 'Nur One kommt vor'))
pruefe('titelPasst: alle Wörter des Hauptteils vorhanden', titelPasst('One Piece', 'Neues zu One Piece'))
pruefe('titelPasst: Beugung ab vier Zeichen („Avatars“)', titelPasst('Avatar', 'Die Rückkehr der Avatars'))
pruefe('titelPasst: Beugung bei genau vier Zeichen („Bokus“)', titelPasst('Boku', 'Bokus Welt'))
pruefe('titelPasst: Beugung nur am Wortanfang („Hibokus“ enthält „Boku“, beginnt aber nicht so)', !titelPasst('Boku', 'Hibokus Welt'))
pruefe('titelPasst: keine Beugung bei drei Zeichen („Ores“)', !titelPasst('Ore', 'Ores Welt'))
pruefe('titelPasst: keine Beugung bei zwei Zeichen („Aoi“)', !titelPasst('Ao', 'Aoi startet'))
pruefe('titelPasst: Artikeltitel zählt', titelPasst('Dandadan', 'Neue Folgen ab Montag', 'Dandadan Staffel 2'))
pruefe('titelPasst: ohne Artikeltitel fehlt der Name', !titelPasst('Dandadan', 'Neue Folgen ab Montag'))
pruefe('titelPasst: Bindestrich ohne Leerzeichen trennt nicht (Hauptteil „Spy-Family“)', !titelPasst('Spy-Family', 'Spy startet'))
pruefe('titelPasst: Bindestrich mit Leerzeichen trennt', titelPasst('Re-Zero - Starting Life', 'Re Zero ist zurück'))
pruefe('titelPasst: Ein-Zeichen-Hauptteil vergleicht den ganzen Titel ohne Leerraum (passt)', titelPasst('K: Return', 'Das K Return Special'))
pruefe('titelPasst: Ein-Zeichen-Hauptteil vergleicht den ganzen Titel ohne Leerraum (passt nicht)', !titelPasst('K: Return', 'Das K Special'))

// ---------------------------------------------------------------- news.ts
const weg = (p: PlatformId, rest: Partial<StreamLink> = {}): StreamLink => ({ platform: p, url: `https://example.test/${p}`, ...rest })
pruefe('meldetNeu: belegtes Ja ohne Herkunft', meldetNeu(weg('netflix', { dub: true })))
pruefe('meldetNeu: Herkunft tmdb darf', meldetNeu(weg('netflix', { dub: true, herkunft: 'tmdb' })))
pruefe('meldetNeu: Herkunft termin darf', meldetNeu(weg('netflix', { dub: true, herkunft: 'termin' })))
pruefe('meldetNeu: Handbeleg darf nicht', !meldetNeu(weg('netflix', { dub: true, herkunft: 'handbeleg' })))
pruefe('meldetNeu: JustWatch darf nicht', !meldetNeu(weg('primevideo', { dub: true, herkunft: 'justwatch' })))
pruefe('meldetNeu: dub false darf nicht', !meldetNeu(weg('netflix', { dub: false })))
pruefe('meldetNeu: dub fehlt darf nicht', !meldetNeu(weg('netflix')))
const geerbt = weg('primevideo', { dub: true })
geerbteWege.add(geerbt)
pruefe('meldetNeu: vom Anbieter geerbtes Ja darf nicht', !meldetNeu(geerbt))

const titelMit = (streams: StreamLink[]): Title => ({ streams }) as unknown as Title
gleich(
  'anbieterMitDeutsch: nur meldefähige Ja, YouTube, Handbeleg, JustWatch, dub false und Doppelte fallen weg',
  [
    ...anbieterMitDeutsch(
      titelMit([
        weg('netflix', { dub: true }),
        weg('netflix', { dub: true, url: 'https://example.test/netflix2' }),
        weg('crunchyroll', { dub: true }),
        weg('youtube', { dub: true }),
        weg('primevideo', { dub: true, herkunft: 'justwatch' }),
        weg('adn', { dub: true, herkunft: 'handbeleg' }),
        weg('disneyplus', { dub: false }),
      ]),
    ),
  ].sort(),
  ['crunchyroll', 'netflix'],
)
gleich('anbieterMitDeutsch: nur YouTube und Handbeleg ergibt leer', [...anbieterMitDeutsch(titelMit([weg('youtube', { dub: true }), weg('adn', { dub: true, herkunft: 'handbeleg' })]))], [])
gleich('anbieterMitDeutsch: ohne Wege leer', [...anbieterMitDeutsch(titelMit([]))], [])
gleich('anbieterMitDeutsch: ein Anbieter, drei Titelwege, ein Eintrag', [...anbieterMitDeutsch(titelMit([weg('joyn', { dub: true }), weg('joyn', { dub: true }), weg('wow', { dub: false })]))], ['joyn'])

const nachricht = (art: string, id: number, platform: string, am: string, datum?: string): DatiertNews =>
  ({ art, titel: { id }, platform, am, datum, schluessel: `${art}|${id}|${platform}|${am}` }) as unknown as DatiertNews
const neu = nachricht('neu', 1, 'netflix', '2026-12-01')
const schluessel = (l: DatiertNews[]) => l.map((m) => m.schluessel)
gleich(
  'ohneKuenstlicheAnkuendigung: Termin am Tag der Meldung (am = datum) und „neu“ am selben Tag: die Ankündigung fällt weg',
  schluessel(ohneKuenstlicheAnkuendigung([nachricht('angekuendigt', 1, 'netflix', '2026-12-01', '2026-12-01'), neu])),
  ['neu|1|netflix|2026-12-01'],
)
gleich(
  'ohneKuenstlicheAnkuendigung: Termin vor dem Tag der Meldung (am > datum) fällt ebenfalls weg',
  schluessel(ohneKuenstlicheAnkuendigung([nachricht('angekuendigt', 1, 'netflix', '2026-12-01', '2026-11-30'), neu])),
  ['neu|1|netflix|2026-12-01'],
)
gleich(
  'ohneKuenstlicheAnkuendigung: echte Vorankündigung (am < datum) bleibt',
  schluessel(ohneKuenstlicheAnkuendigung([nachricht('angekuendigt', 1, 'netflix', '2026-12-01', '2026-12-02'), neu])),
  ['angekuendigt|1|netflix|2026-12-01', 'neu|1|netflix|2026-12-01'],
)
gleich(
  'ohneKuenstlicheAnkuendigung: „neu“ eines anderen Titels, Anbieters oder Tages entfernt nichts',
  schluessel(
    ohneKuenstlicheAnkuendigung([
      nachricht('angekuendigt', 1, 'netflix', '2026-12-01', '2026-12-01'),
      nachricht('neu', 2, 'netflix', '2026-12-01'),
      nachricht('neu', 1, 'crunchyroll', '2026-12-01'),
      nachricht('neu', 1, 'netflix', '2026-12-02'),
    ]),
  ),
  ['angekuendigt|1|netflix|2026-12-01', 'neu|2|netflix|2026-12-01', 'neu|1|crunchyroll|2026-12-01', 'neu|1|netflix|2026-12-02'],
)
gleich(
  'ohneKuenstlicheAnkuendigung: Ankündigung ohne Termin (datum fehlt) bleibt, auch mit „neu“ am selben Tag',
  schluessel(ohneKuenstlicheAnkuendigung([nachricht('angekuendigt', 1, 'netflix', '2026-12-01'), neu])),
  ['angekuendigt|1|netflix|2026-12-01', 'neu|1|netflix|2026-12-01'],
)
gleich(
  'ohneKuenstlicheAnkuendigung: nur die Art „angekuendigt“ fällt weg, „folgen“ mit gleichem Schlüsselmuster bleibt',
  schluessel(ohneKuenstlicheAnkuendigung([nachricht('folgen', 1, 'netflix', '2026-12-01', '2026-12-01'), neu])),
  ['folgen|1|netflix|2026-12-01', 'neu|1|netflix|2026-12-01'],
)
gleich(
  'ohneKuenstlicheAnkuendigung: nur eine Meldung der Art „neu“ entlastet, „folgen“ am selben Tag nicht',
  schluessel(ohneKuenstlicheAnkuendigung([nachricht('angekuendigt', 1, 'netflix', '2026-12-01', '2026-12-01'), nachricht('folgen', 1, 'netflix', '2026-12-01')])),
  ['angekuendigt|1|netflix|2026-12-01', 'folgen|1|netflix|2026-12-01'],
)
gleich('ohneKuenstlicheAnkuendigung: Ankündigung ohne „neu“ bleibt', schluessel(ohneKuenstlicheAnkuendigung([nachricht('angekuendigt', 1, 'netflix', '2026-12-01', '2026-12-01')])), ['angekuendigt|1|netflix|2026-12-01'])
gleich('ohneKuenstlicheAnkuendigung: leere Liste', ohneKuenstlicheAnkuendigung([]), [])

// ---------------------------------------------------------------- anisearch-katalog-abgleich.ts: formatVertraeglich
// Familien: TV/TV_SHORT/ONA = tv, MOVIE = film, OVA/SPECIAL = extra, MUSIC = musik; tv und extra vertragen sich, sonst nur gleiche Familie.
pruefe('formatVertraeglich: AniList-Format fehlt (null)', formatVertraeglich(null, 'MOVIE'))
pruefe('formatVertraeglich: aniSearch-Format fehlt', formatVertraeglich('TV', undefined))
pruefe('formatVertraeglich: TV = TV', formatVertraeglich('TV', 'TV'))
pruefe('formatVertraeglich: TV_SHORT = TV (gleiche Familie)', formatVertraeglich('TV_SHORT', 'TV'))
pruefe('formatVertraeglich: ONA = TV (gleiche Familie)', formatVertraeglich('ONA', 'TV'))
pruefe('formatVertraeglich: MOVIE = MOVIE', formatVertraeglich('MOVIE', 'MOVIE'))
pruefe('formatVertraeglich: OVA = SPECIAL (gleiche Familie)', formatVertraeglich('OVA', 'SPECIAL'))
pruefe('formatVertraeglich: MUSIC = MUSIC', formatVertraeglich('MUSIC', 'MUSIC'))
pruefe('formatVertraeglich: TV gegen OVA verträgt sich', formatVertraeglich('TV', 'OVA'))
pruefe('formatVertraeglich: OVA gegen TV verträgt sich', formatVertraeglich('OVA', 'TV'))
pruefe('formatVertraeglich: TV gegen MOVIE nicht', !formatVertraeglich('TV', 'MOVIE'))
pruefe('formatVertraeglich: MOVIE gegen TV nicht', !formatVertraeglich('MOVIE', 'TV'))
pruefe('formatVertraeglich: MOVIE gegen OVA nicht', !formatVertraeglich('MOVIE', 'OVA'))
pruefe('formatVertraeglich: MOVIE gegen SPECIAL nicht', !formatVertraeglich('MOVIE', 'SPECIAL'))
pruefe('formatVertraeglich: MUSIC gegen TV nicht', !formatVertraeglich('MUSIC', 'TV'))
pruefe('formatVertraeglich: TV gegen MUSIC nicht', !formatVertraeglich('TV', 'MUSIC'))
pruefe('formatVertraeglich: unbekanntes Format gegen TV nicht', !formatVertraeglich('FOO', 'TV'))

// ---------------------------------------------------------------- namenWert
// bewerteTreffer: Wörter ab vier Zeichen (plus ova/ona/oad/tv); Wert = geteilt·2 − fremde − fehlende; bester über alle Paare, nie unter 0.
gleich('namenWert: gleicher einzelner Name = 2', namenWert(['Dandadan'], ['Dandadan']), 2)
gleich('namenWert: unser Name hat ein Wort mehr (fehlend 1) = 1', namenWert(['Dandadan Season'], ['Dandadan']), 1)
gleich('namenWert: ihr Name hat ein Wort mehr (fremd 1) = 1', namenWert(['Dandadan'], ['Dandadan Season']), 1)
gleich('namenWert: zwei geteilte Wörter = 4', namenWert(['Dandadan Boxset'], ['Dandadan Boxset']), 4)
gleich('namenWert: zwei geteilte, ihr Name ein Wort mehr = 3 (Grenze MINDESTWERT)', namenWert(['Dandadan Boxset'], ['Dandadan Boxset Extra']), 3)
gleich('namenWert: zwei geteilte, unser Name ein Wort mehr = 3', namenWert(['Dandadan Boxset Extra'], ['Dandadan Boxset']), 3)
gleich('namenWert: Akzente fallen weg', namenWert(['Pokémon'], ['Pokemon']), 2)
gleich('namenWert: nichts gemeinsam ergibt höchstens 0 (nie negativ)', namenWert(['Frieren'], ['Naruto']), 0)
gleich('namenWert: der beste Paarwert zählt, Reihenfolge egal (vorn)', namenWert(['Dandadan', 'Foo Bar Unrelated'], ['Naruto', 'Dandadan']), 2)
gleich('namenWert: der beste Paarwert zählt, Reihenfolge egal (hinten)', namenWert(['Foo Bar Unrelated', 'Dandadan'], ['Dandadan', 'Naruto']), 2)
gleich('namenWert: leerer Name ihrer Seite ergibt 0', namenWert(['Frieren'], ['']), 0)
gleich('namenWert: keine Namen unserer Seite', namenWert([], ['Frieren']), 0)
gleich('namenWert: keine Namen ihrer Seite', namenWert(['Frieren'], []), 0)
pruefe('MINDESTWERT ist 3 (die Grenzfälle oben beziehen sich darauf)', MINDESTWERT === 3)

// ---------------------------------------------------------------- vorauswahl
const nt = (id: number, ...namen: string[]): AsTitel => ({ id, namen })
const index = wortIndex([
  nt(10, 'Dandadan'),
  nt(11, 'Dandadan Movie Evil Eye'),
  nt(12, 'Frieren Beyond Journeys End'),
  nt(13, 'Season Movie Spezial'),
  nt(14, 'Season Movie Anderes'),
  nt(15, 'Big O'),
])
gleich('vorauswahl: Namensgleicher zuerst, Wortnachbar danach, ohne Doppelte', vorauswahl(['Dandadan'], index), [10, 11])
gleich('vorauswahl: kurzer Titel (unter vier Zeichen) kommt über den ganzen Namen', vorauswahl(['Big O'], index), [15])
gleich('vorauswahl: Schreibweise des Namens egal (Groß-/Kleinschreibung, Satzzeichen)', vorauswahl(['BIG-O!'], index), [15])
gleich('vorauswahl: nichts im Index ergibt leer', vorauswahl(['Unbekannt Werk'], index), [])
gleich('vorauswahl: mehr gemeinsame Wörter zuerst', vorauswahl(['Dandadan Movie'], index), [11, 10, 13, 14])
gleich('vorauswahl: seltene Wörter zuerst (Reihenfolge bei Gleichstand)', vorauswahl(['Movie Frieren'], index), [12, 11, 13, 14])
gleich('vorauswahl: mehrere Namen, Namensgleiche vor Wortähnlichen', vorauswahl(['Dandadan', 'Frieren Beyond'], index), [10, 12, 11])
gleich('vorauswahl: ohne Namen leer', vorauswahl([], index), [])
// Doppelte Wörter im Namen zählen einmal (sonst fressen sie die sechs Plätze): bravo (1 Titel) vor alpha (2 Titel)
const doppelIndex = wortIndex([nt(61, 'bravo'), nt(62, 'alpha'), nt(63, 'alpha')])
gleich('vorauswahl: ein mehrfach genanntes Wort zählt einmal', vorauswahl(['alpha alpha alpha alpha alpha alpha bravo'], doppelIndex), [61, 62, 63])
// Obergrenze sechs Wörter, seltene zuerst: golf (1 Titel) vor alpha..echo (je 2), foxtrot (3 Titel) fällt weg
const woerterIndex = wortIndex([
  nt(51, 'alpha bravo charlie delta echo foxtrot'),
  nt(52, 'alpha bravo charlie delta echo foxtrot'),
  nt(53, 'golf'),
  nt(54, 'foxtrot'),
])
gleich('vorauswahl: höchstens sechs Wörter, die seltensten zuerst', vorauswahl(['alpha bravo charlie delta echo foxtrot golf'], woerterIndex), [51, 52, 53])
// Sieben gleich seltene Wörter: genau die ersten sechs zählen (nicht fünf, nicht sieben)
const siebenIndex = wortIndex(['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf'].map((w, i) => nt(71 + i, w)))
gleich('vorauswahl: genau sechs Wörter bei Gleichstand', vorauswahl(['alpha bravo charlie delta echo foxtrot golf'], siebenIndex), [71, 72, 73, 74, 75, 76])
// Obergrenze 40 Kandidaten je Titel
const viele = wortIndex(Array.from({ length: 45 }, (_, i) => nt(100 + i, 'gemeinsam')))
const ausViele = vorauswahl(['Gemeinsam Werk'], viele)
gleich('vorauswahl: höchstens 40 ähnliche Titel (Anzahl, erster, letzter)', [ausViele.length, ausViele[0], ausViele[39]], [40, 100, 139])

// ---------------------------------------------------------------- einwaende
const kat = (rest: Partial<KatalogTitel> = {}): KatalogTitel => ({ id: 1, mal: 100, namen: ['X'], format: 'TV', jahr: 2020, folgen: 12, ...rest })
const kand = (rest: Partial<Kandidat> = {}): Kandidat => ({ asId: 5, wert: 4, gleicherName: true, ...rest })
const titel5 = (jahr: number | null = 2020): AsTitel => ({ id: 5, ...(jahr === null ? {} : { jahr }), namen: ['X'] })
const eintrag = (rest: Partial<AsEintrag> = {}): AsEintrag => ({ y: 2020, f: 12, mal: 100, ty: 'TV', ...rest })
gleich('einwaende: alles stimmt, keine Einwände', einwaende(kat(), kand(), titel5(), eintrag(), 'TV'), [])
// Jahr
gleich('einwaende: Jahr der Titelliste fehlt, Einzelabruf ohne Jahr', einwaende(kat(), kand(), titel5(null), eintrag({ y: undefined }), 'TV'), ['Jahr fehlt'])
gleich('einwaende: Jahr des Katalogtitels fehlt', einwaende(kat({ jahr: null }), kand(), titel5(), eintrag(), 'TV'), ['Jahr fehlt'])
gleich('einwaende: ein Jahr später ist erlaubt', einwaende(kat(), kand(), titel5(), eintrag({ y: 2021 }), 'TV'), [])
gleich('einwaende: ein Jahr früher ist erlaubt', einwaende(kat(), kand(), titel5(), eintrag({ y: 2019 }), 'TV'), [])
gleich('einwaende: zwei Jahre später nicht', einwaende(kat(), kand(), titel5(), eintrag({ y: 2022 }), 'TV'), ['Jahr 2022 statt 2020'])
gleich('einwaende: zwei Jahre früher nicht', einwaende(kat(), kand(), titel5(), eintrag({ y: 2018 }), 'TV'), ['Jahr 2018 statt 2020'])
gleich('einwaende: das Jahr des Einzelabrufs geht dem der Titelliste vor (passt)', einwaende(kat(), kand(), titel5(2030), eintrag({ y: 2020 }), 'TV'), [])
gleich('einwaende: das Jahr des Einzelabrufs geht dem der Titelliste vor (passt nicht)', einwaende(kat(), kand(), titel5(2020), eintrag({ y: 2025 }), 'TV'), ['Jahr 2025 statt 2020'])
// Einzelabruf
gleich('einwaende: Einzelabruf fehlt, nur dieser Einwand (Format, Folgen, MAL entfallen)', einwaende(kat(), kand(), titel5(), undefined, 'MOVIE'), ['Einzelabruf fehlt'])
gleich('einwaende: Einzelabruf fehlt, Jahr der Titelliste weicht ab', einwaende(kat(), kand(), titel5(2030), undefined, undefined), ['Jahr 2030 statt 2020', 'Einzelabruf fehlt'])
// Format
gleich('einwaende: Format passt nicht (Text nennt den Typ des Einzelabrufs)', einwaende(kat(), kand(), titel5(), eintrag({ ty: 'Film' }), 'MOVIE'), ['Format Film statt TV'])
gleich('einwaende: Format verträgt sich (TV gegen OVA)', einwaende(kat(), kand(), titel5(), eintrag(), 'OVA'), [])
gleich('einwaende: aniSearch-Format unbekannt, kein Einwand', einwaende(kat(), kand(), titel5(), eintrag({ ty: 'Film' }), undefined), [])
gleich('einwaende: geprüft wird das abgebildete Format, nicht der Rohtyp', einwaende(kat(), kand(), titel5(), eintrag({ ty: 'Film' }), 'TV'), [])
// Folgen
gleich('einwaende: Folgenzahl weicht ab', einwaende(kat(), kand(), titel5(), eintrag({ f: 13 }), 'TV'), ['13 Folgen statt 12'])
gleich('einwaende: Folgenzahl des Einzelabrufs fehlt (0)', einwaende(kat(), kand(), titel5(), eintrag({ f: 0 }), 'TV'), [])
gleich('einwaende: Folgenzahl des Katalogtitels fehlt', einwaende(kat({ folgen: null }), kand(), titel5(), eintrag({ f: 13 }), 'TV'), [])
// MAL
gleich('einwaende: MAL-Kennung weicht ab', einwaende(kat(), kand(), titel5(), eintrag({ mal: 101 }), 'TV'), ['MAL 101 statt 100'])
gleich('einwaende: MAL-Kennung des Einzelabrufs fehlt', einwaende(kat(), kand(), titel5(), eintrag({ mal: undefined }), 'TV'), [])
gleich('einwaende: MAL-Kennung des Katalogtitels fehlt', einwaende(kat({ mal: undefined }), kand(), titel5(), eintrag({ mal: 101 }), 'TV'), [])
// Name
gleich('einwaende: Name nur ähnlich', einwaende(kat(), kand({ gleicherName: false }), titel5(), eintrag(), 'TV'), ['Name nur ähnlich (Wert 4)'])
gleich('einwaende: Name nur ähnlich, aber über MAL gefunden', einwaende(kat(), kand({ gleicherName: false, ueberMal: true }), titel5(), eintrag(), 'TV'), [])
// alles zusammen, feste Reihenfolge
gleich(
  'einwaende: alle Einwände in fester Reihenfolge (Jahr, Format, Folgen, MAL, Name)',
  einwaende(kat(), kand({ gleicherName: false }), titel5(), eintrag({ y: 2025, f: 13, mal: 101, ty: 'Film' }), 'MOVIE'),
  ['Jahr 2025 statt 2020', 'Format Film statt TV', '13 Folgen statt 12', 'MAL 101 statt 100', 'Name nur ähnlich (Wert 4)'],
)

if (fehler.length) {
  console.error(`check-lib-direkt-f: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log(
  'check-lib-direkt-f: vorauswahl, namenWert, formatVertraeglich, einwaende, nenntName, nenntAnderen, zeichenfolge, titelPasst, anbieterMitDeutsch, meldetNeu, ohneKuenstlicheAnkuendigung, decodeEntities, parseFeed, stripHtml.',
)
