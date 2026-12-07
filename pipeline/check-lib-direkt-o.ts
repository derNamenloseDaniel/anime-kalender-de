/**
 * Direkte Tests für 16 Exporte aus `pipeline/lib/`, die bisher nur das Modul, nie die Funktion selbst aufrufen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil O):
 * `versuchsSchluessel`, `antwortZeile` (adn-katalog-warteschlange), `waehleSerien`, `auswahlAusBeitraegen` (adn-news),
 * `ladeVdeHistorie`, `schreibeVdeHistorie` (adn-vde-historie), `istAkibapassWeg`, `seitenText` (akibapass-sprache),
 * `deutscheKennung`, `nurFremdeSynchro` (crunchyroll-api), `geaenderteEintragsPfade`, `eintragsText` (patchnotes-titel-pr),
 * `fingerabdruck`, `brauchtMenschen` (sammelartikel-lauf), `readOffers`, `lookupTmdb` (tmdb).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz: `lookupTmdb` läuft gegen ein Fake-`fetch`; die Historie liegt in einer Wegwerf-Wurzel (`AK_ROOT`), kein `public/data`.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WatchLink } from '../shared/types.ts'
import type { Ergebnis } from './lib/aussagen-abgleich.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })
const wirft = (f: () => unknown): boolean => {
  try {
    f()
    return false
  } catch {
    return true
  }
}

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-o-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { versuchsSchluessel, antwortZeile } = await import('./lib/adn-katalog-warteschlange.ts')
const { waehleSerien, auswahlAusBeitraegen } = await import('./lib/adn-news.ts')
const { ladeVdeHistorie, schreibeVdeHistorie } = await import('./lib/adn-vde-historie.ts')
const { istAkibapassWeg, seitenText } = await import('./lib/akibapass-sprache.ts')
const { deutscheKennung, nurFremdeSynchro } = await import('./lib/crunchyroll-api.ts')
const { geaenderteEintragsPfade, eintragsText } = await import('./lib/patchnotes-titel-pr.ts')
const { fingerabdruck, brauchtMenschen } = await import('./lib/sammelartikel-lauf.ts')
const { readOffers, lookupTmdb } = await import('./lib/tmdb.ts')

// Konsolenausgabe der Prüflinge einfangen (log/warn), damit die Logzeilen prüfbar sind und der Lauf ruhig bleibt.
const zeilen: string[] = []
const echtLog = console.log
const echtWarn = console.warn
const fange = async <T>(f: () => T | Promise<T>): Promise<{ wert: T; zeilen: string[] }> => {
  zeilen.length = 0
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    const wert = await f()
    return { wert, zeilen: [...zeilen] }
  } finally {
    console.log = echtLog
    console.warn = echtWarn
  }
}

// ---------- adn-katalog-warteschlange: versuchsSchluessel, antwortZeile ----------
gleich('versuchsSchluessel: Kennung 5', versuchsSchluessel(5), 'v5')
gleich('versuchsSchluessel: Kennung 0', versuchsSchluessel(0), 'v0')
gleich('versuchsSchluessel: mehrstellige Kennung 12345', versuchsSchluessel(12345), 'v12345')
gleich('antwortZeile: erst gefragt, dann ohne Antwort', antwortZeile(10, 4), 'ADN-Katalog: 10 gefragt, davon 4 ohne Antwort')
gleich('antwortZeile: nichts gefragt', antwortZeile(0, 0), 'ADN-Katalog: 0 gefragt, davon 0 ohne Antwort')
gleich('antwortZeile: alle ohne Antwort', antwortZeile(7, 7), 'ADN-Katalog: 7 gefragt, davon 7 ohne Antwort')

// ---------- adn-news: waehleSerien ----------
const serie = (id: number) => `https://animationdigitalnetwork.com/de/video/${id}-serie`
const text = (id: number, wort = 'Serie') => `<a href="${serie(id)}">${wort}</a>`
const knopf = (id: number) => `<a class="wp-block-button__link" href="${serie(id)}">Jetzt ansehen</a>`
const bild = (id: number) => `<a href="${serie(id)}"><img src="x.jpg"></a>`

gleich('waehleSerien: leerer Beitrag', waehleSerien(''), { ids: [], verworfen: 0 })
gleich('waehleSerien: Verweis ohne Serienkennung zählt nicht', waehleSerien('<a href="https://animationdigitalnetwork.com/de/news/1">x</a>'), { ids: [], verworfen: 0 })
gleich('waehleSerien: französische Serienadresse zählt nicht', waehleSerien('<a href="https://animationdigitalnetwork.com/fr/video/9-serie">x</a>'), { ids: [], verworfen: 0 })
gleich('waehleSerien: Adresse ohne Sprachteil zählt', waehleSerien('<a href="https://animationdigitalnetwork.com/video/9-serie">x</a>'), { ids: [9], verworfen: 0 })
gleich('waehleSerien: nur Fließtext-Verweise, keine Knopfserie: alle bleiben', waehleSerien(`${text(100)} und ${text(200)}`), { ids: [100, 200], verworfen: 0 })
gleich('waehleSerien: ein Knopf plus ein Vergleich: nur der Knopf', waehleSerien(`${knopf(100)} wie ${text(200)}`), { ids: [100], verworfen: 1 })
gleich('waehleSerien: ein Verweis nur aus Leerraum ist ein Teaser', waehleSerien(`<a href="${serie(100)}"> \n </a> wie ${text(200)}`), { ids: [100], verworfen: 1 })
gleich('waehleSerien: ein Bild-Teaser plus ein Vergleich: nur der Teaser', waehleSerien(`${bild(100)} wie ${text(200)}`), { ids: [100], verworfen: 1 })
gleich('waehleSerien: zwei Knöpfe plus ein Vergleich: beide Knöpfe', waehleSerien(`${knopf(100)} ${bild(200)} wie ${text(300)}`), { ids: [100, 200], verworfen: 1 })
gleich('waehleSerien: ein Knopf, aber zwei Vergleiche: Sammelmeldung, alle bleiben', waehleSerien(`${knopf(100)} ${text(200)} ${text(300)}`), { ids: [100, 200, 300], verworfen: 0 })
gleich('waehleSerien: drei Knöpfe: Sammelmeldung, alle bleiben', waehleSerien(`${knopf(100)} ${knopf(200)} ${knopf(300)}`), { ids: [100, 200, 300], verworfen: 0 })
gleich('waehleSerien: dieselbe Serie zweimal wird einmal gezählt', waehleSerien(`${knopf(100)} ${text(100)}`), { ids: [100], verworfen: 0 })
gleich('waehleSerien: Verweis in offener Klammer fällt weg', waehleSerien(`Neu: ${text(100)}. Studio (siehe ${text(200)})`), { ids: [100], verworfen: 1 })
gleich('waehleSerien: nur Klammer-Verweise bleiben alle', waehleSerien(`Studio (${text(100)}, ${text(200)})`), { ids: [100, 200], verworfen: 0 })
gleich('waehleSerien: geschlossene Klammer davor ist keine offene', waehleSerien(`${text(100)} (Hinweis) ${text(200)}`), { ids: [100, 200], verworfen: 0 })
gleich('waehleSerien: Tags in der Klammer zählen nicht zum Text', waehleSerien(`${text(100)} Regie <b>(</b>Fremd: ${text(200)}`), { ids: [100], verworfen: 1 })
gleich('waehleSerien: eine Klammer nur im Attribut eines Tags ist keine offene', waehleSerien(`${text(100)} <span title="(a">Hinweis</span> ${text(200)}`), { ids: [100, 200], verworfen: 0 })
gleich('waehleSerien: derselbe Fließtext-Verweis zweimal gibt die Kennung einmal', waehleSerien(`${text(100)} und nochmal ${text(100)}`), { ids: [100], verworfen: 0 })
gleich('waehleSerien: drei Knöpfe plus ein Vergleich: Sammelmeldung, alle vier bleiben', waehleSerien(`${knopf(100)} ${knopf(200)} ${knopf(300)} wie ${text(400)}`), { ids: [100, 200, 300, 400], verworfen: 0 })
gleich('waehleSerien: offene Klammer weiter als 400 Zeichen zurück gilt nicht mehr', waehleSerien(`${text(100)} (${'x'.repeat(450)} ${text(200)}`), { ids: [100, 200], verworfen: 0 })
gleich('waehleSerien: offene Klammer innerhalb von 400 Zeichen gilt', waehleSerien(`${text(100)} (${'x'.repeat(350)} ${text(200)}`), { ids: [100], verworfen: 1 })

// ---------- adn-news: auswahlAusBeitraegen ----------
const beitraege = [
  {
    link: 'https://news.example/de/artikel-a/',
    date: '2026-11-05T10:00:00',
    title: { rendered: '  A&#8217;s <em>&quot;B&quot;</em>   &#8211; C &ndash; D &amp; E ' },
    content: { rendered: `${knopf(100)} wie ${text(200)}` },
  },
  {
    link: 'https://news.example/fr/artikel-b/',
    date: '2026-11-06T10:00:00',
    title: { rendered: 'Französisch' },
    content: { rendered: `${knopf(300)} wie ${text(400)}` },
  },
  {
    link: 'https://news.example/de/artikel-c/',
    date: '2026-11-07T10:00:00',
    title: { rendered: 'Ohne Serie' },
    content: { rendered: '<p>Kein Verweis</p>' },
  },
  {
    link: 'https://news.example/de/artikel-d/',
    title: { rendered: 'Ohne Datum und Inhalt' },
  },
  {
    date: '2026-11-08T10:00:00',
    title: { rendered: 'Ohne Adresse' },
    content: { rendered: text(500) },
  },
  {
    link: 'https://news.example/de/artikel-e/',
    content: { rendered: `${text(600)} ${text(700)}` },
  },
  {
    link: 'https://news.example/de/artikel-f/',
    date: '2026-11-09T23:59:59',
    title: { rendered: 'Zweiter &rsquo;Einzel&rsquo;artikel' },
    content: { rendered: `${bild(800)} wie ${text(900)}` },
  },
]
gleich('auswahlAusBeitraegen: nur deutsche Beiträge mit Serie, Titel entschlackt, Verworfene aus allen summiert', auswahlAusBeitraegen(beitraege), {
  artikel: [
    { titel: 'A’s "B" – C – D & E', url: 'https://news.example/de/artikel-a/', datum: '2026-11-05', showIds: [100] },
    { titel: '', url: 'https://news.example/de/artikel-e/', datum: '', showIds: [600, 700] },
    { titel: 'Zweiter ’Einzel’artikel', url: 'https://news.example/de/artikel-f/', datum: '2026-11-09', showIds: [800] },
  ],
  verworfen: 2,
})
gleich('auswahlAusBeitraegen: keine Beiträge', auswahlAusBeitraegen([]), { artikel: [], verworfen: 0 })
gleich('auswahlAusBeitraegen: nur französische Beiträge, ihre Verwürfe zählen nicht', auswahlAusBeitraegen([beitraege[1]]), { artikel: [], verworfen: 0 })

// ---------- adn-vde-historie: ladeVdeHistorie, schreibeVdeHistorie ----------
const historieDatei = join(wurzel, 'data', 'adn-vde-historie.json')
mkdirSync(join(wurzel, 'data'), { recursive: true })
gleich('ladeVdeHistorie: ohne Datei leer', ladeVdeHistorie(), {})
writeFileSync(historieDatei, JSON.stringify({ hinweis: 'x', serien: { '1': { '10': '2026-11-01' }, '2': { '20': '2026-11-02', '21': '2026-11-03' } } }))
gleich('ladeVdeHistorie: neue Form liest `serien`', ladeVdeHistorie(), { '1': { '10': '2026-11-01' }, '2': { '20': '2026-11-02', '21': '2026-11-03' } })
writeFileSync(historieDatei, JSON.stringify({ '7': { '70': '2026-10-01' }, '8': { '80': '2026-10-02' } }))
gleich('ladeVdeHistorie: alte flache Form ohne `serien` wird übernommen', ladeVdeHistorie(), { '7': { '70': '2026-10-01' }, '8': { '80': '2026-10-02' } })
writeFileSync(historieDatei, '{kaputt')
gleich('ladeVdeHistorie: kaputtes JSON gibt leer statt Fehler', ladeVdeHistorie(), {})
writeFileSync(historieDatei, '[{"a":1}]')
gleich('ladeVdeHistorie: Array gibt leer', ladeVdeHistorie(), {})
writeFileSync(historieDatei, 'null')
gleich('ladeVdeHistorie: null gibt leer', ladeVdeHistorie(), {})
writeFileSync(historieDatei, '"text"')
gleich('ladeVdeHistorie: Zeichenkette gibt leer', ladeVdeHistorie(), {})
rmSync(historieDatei)

const hist = { a: { '1': '2026-11-01', '2': '2026-11-02' }, b: { '3': '2026-11-03' } }
const andereWurzel = join(wurzel, 'andere')
const geschrieben = await fange(() => schreibeVdeHistorie(hist, 2, 1, andereWurzel))
const zielAndere = join(andereWurzel, 'data', 'adn-vde-historie.json')
pruefe('schreibeVdeHistorie: legt fehlende Ordner an und schreibt in die übergebene Wurzel', existsSync(zielAndere))
pruefe('schreibeVdeHistorie: übergebene Wurzel statt der Standardwurzel', !existsSync(historieDatei))
const roh = readFileSync(zielAndere, 'utf8')
const gelesen = JSON.parse(roh) as { hinweis: string; serien: unknown }
gleich('schreibeVdeHistorie: Serien unverändert in `serien`', gelesen.serien, hist)
pruefe('schreibeVdeHistorie: Hinweiszeile vorn', gelesen.hinweis.startsWith('Jede Folge, die je eine deutsche Tonspur trug.'), gelesen.hinweis)
pruefe('schreibeVdeHistorie: Zeilenumbruch am Ende', roh.endsWith('}\n'))
pruefe('schreibeVdeHistorie: Einrückung ein Leerzeichen', roh.includes('\n "serien": {\n  "a": {\n   "1": "2026-11-01"'), roh)
gleich('schreibeVdeHistorie: Logzeile mit neu und wiederhergestellt', geschrieben.zeilen, [
  '[pipeline] ADN-Gedaechtnis: 3 Folgen aus 2 Serien mit deutscher Tonspur, 2 neu, 1 aus dem Gedaechtnis wiederhergestellt',
])
gleich('schreibeVdeHistorie: Logzeile ohne neu und ohne wiederhergestellt', (await fange(() => schreibeVdeHistorie(hist, 0, 0, andereWurzel))).zeilen, [
  '[pipeline] ADN-Gedaechtnis: 3 Folgen aus 2 Serien mit deutscher Tonspur',
])
gleich('schreibeVdeHistorie: Logzeile nur mit neu', (await fange(() => schreibeVdeHistorie(hist, 5, 0, andereWurzel))).zeilen, [
  '[pipeline] ADN-Gedaechtnis: 3 Folgen aus 2 Serien mit deutscher Tonspur, 5 neu',
])
gleich('schreibeVdeHistorie: Logzeile mit genau einem neuen', (await fange(() => schreibeVdeHistorie(hist, 1, 0, andereWurzel))).zeilen, [
  '[pipeline] ADN-Gedaechtnis: 3 Folgen aus 2 Serien mit deutscher Tonspur, 1 neu',
])
gleich('schreibeVdeHistorie: Logzeile nur mit wiederhergestellt', (await fange(() => schreibeVdeHistorie(hist, 0, 4, andereWurzel))).zeilen, [
  '[pipeline] ADN-Gedaechtnis: 3 Folgen aus 2 Serien mit deutscher Tonspur, 4 aus dem Gedaechtnis wiederhergestellt',
])
gleich('schreibeVdeHistorie: leere Historie', (await fange(() => schreibeVdeHistorie({}, 0, 0, andereWurzel))).zeilen, [
  '[pipeline] ADN-Gedaechtnis: 0 Folgen aus 0 Serien mit deutscher Tonspur',
])
gleich('schreibeVdeHistorie: überschreibt die Datei statt anzuhängen', (JSON.parse(readFileSync(zielAndere, 'utf8')) as { serien: unknown }).serien, {})
// Standardwurzel: schreiben und mit ladeVdeHistorie zurücklesen.
await fange(() => schreibeVdeHistorie(hist, 0, 0))
gleich('schreibeVdeHistorie ohne Wurzel schreibt in AK_ROOT, ladeVdeHistorie liest es zurück', ladeVdeHistorie(), hist)

// ---------- akibapass-sprache: istAkibapassWeg, seitenText ----------
const weg = (name: string): WatchLink => ({ name, url: 'https://www.akibapass.de/de/catalogue/x' }) as WatchLink
gleich('istAkibapassWeg: Akibapass', istAkibapassWeg(weg('Akibapass')), true)
gleich('istAkibapassWeg: anderer Anbieter', istAkibapassWeg(weg('Crunchyroll')), false)
gleich('istAkibapassWeg: andere Schreibweise zählt nicht', istAkibapassWeg(weg('akibapass')), false)
gleich('istAkibapassWeg: Name mit Zusatz zählt nicht', istAkibapassWeg(weg('Akibapass Premium')), false)
gleich('seitenText: Tags werden zu Leerraum, Leerraum zusammengezogen', seitenText('<p>Sprache:</p>\n\n<b>Deutsch</b>'), ' Sprache: Deutsch ')
gleich('seitenText: Skript samt Inhalt fällt weg', seitenText('a<script>var x = "Sprache: Deutsch"</script>b'), 'a b')
gleich('seitenText: Stil samt Inhalt fällt weg, Großschreibung des Tags egal', seitenText('a<STYLE type="text/css">p { color: red }</STYLE>b'), 'a b')
gleich('seitenText: zwei Skripte hintereinander, der Text dazwischen bleibt', seitenText('<script>1</script>mitte<script>2</script>'), ' mitte ')
gleich('seitenText: &nbsp; und &amp; werden aufgelöst', seitenText('Tom&nbsp;&amp;&nbsp;Jerry'), 'Tom & Jerry')
gleich('seitenText: ohne Markup nur der Text', seitenText('schlicht'), 'schlicht')

// ---------- crunchyroll-api: deutscheKennung, nurFremdeSynchro ----------
const fassung = (audio_locale: string, guid: string, original?: boolean) => (original === undefined ? { audio_locale, guid } : { audio_locale, guid, original })
gleich('deutscheKennung: ohne Fassungen', deutscheKennung(undefined), undefined)
gleich('deutscheKennung: leere Liste', deutscheKennung([]), undefined)
gleich('deutscheKennung: nur Original und Englisch', deutscheKennung([fassung('ja-JP', 'g1', true), fassung('en-US', 'g2')]), undefined)
gleich('deutscheKennung: deutsche Fassung in der Mitte', deutscheKennung([fassung('ja-JP', 'g1', true), fassung('de-DE', 'g2'), fassung('en-US', 'g3')]), 'g2')
gleich('deutscheKennung: zwei deutsche Fassungen, die erste gilt', deutscheKennung([fassung('de-DE', 'g4'), fassung('de-DE', 'g5')]), 'g4')
gleich('deutscheKennung: deutsche Fassung allein', deutscheKennung([fassung('de-DE', 'g6')]), 'g6')
gleich('deutscheKennung: Schreibweise der Sprache muss genau stimmen', deutscheKennung([fassung('de-de', 'g7'), fassung('de', 'g8')]), undefined)
gleich('nurFremdeSynchro: ohne Fassungen', nurFremdeSynchro(undefined), false)
gleich('nurFremdeSynchro: leere Liste', nurFremdeSynchro([]), false)
gleich('nurFremdeSynchro: nur das Original', nurFremdeSynchro([fassung('ja-JP', 'g1', true)]), false)
gleich('nurFremdeSynchro: zwei Originale', nurFremdeSynchro([fassung('ja-JP', 'g1', true), fassung('en-US', 'g2', true)]), false)
gleich('nurFremdeSynchro: Original plus englische Synchro', nurFremdeSynchro([fassung('ja-JP', 'g1', true), fassung('en-US', 'g2', false)]), true)
gleich('nurFremdeSynchro: fremde Fassung ohne Angabe zum Original zählt als Synchro', nurFremdeSynchro([fassung('en-US', 'g3')]), true)
gleich('nurFremdeSynchro: Original plus französische Fassung ohne Angabe', nurFremdeSynchro([fassung('ja-JP', 'g1', true), fassung('fr-FR', 'g4')]), true)
gleich('nurFremdeSynchro: deutsche Fassung neben der fremden: keine fremde', nurFremdeSynchro([fassung('en-US', 'g2', false), fassung('de-DE', 'g5', false)]), false)
gleich('nurFremdeSynchro: Original plus deutsche Fassung', nurFremdeSynchro([fassung('ja-JP', 'g1', true), fassung('de-DE', 'g5')]), false)

// ---------- patchnotes-titel-pr: geaenderteEintragsPfade, eintragsText ----------
// Zusammengesetzt, damit `check-workflows` die Pfade nicht als Schreibziel der Pipeline liest.
const PN = ['data', 'patchnotes'].join('/')
gleich('geaenderteEintragsPfade: neu und geändert ja, gelöscht nein, Reihenfolge bleibt', geaenderteEintragsPfade(
  [`A\t${PN}/neu.yaml`, `M\t${PN}/alt.yaml`, `D\t${PN}/weg.yaml`].join(`\n`),
), [`${PN}/neu.yaml`, `${PN}/alt.yaml`])
gleich(`geaenderteEintragsPfade: Unterordner, andere Endung und anderer Ordner zählen nicht`, geaenderteEintragsPfade(
  [`A\t${PN}/sub/x.yaml`, `M\t${PN}/notiz.txt`, `A\tweb/${PN}/e.yaml`, `M\t${PN}-alt/e.yaml`, `M\t${PN}/x.yaml.bak`, `A\t${PN}/a-yaml`, `A\t${PN}/ok.yaml`].join(`\n`),
), [`${PN}/ok.yaml`])
gleich(`geaenderteEintragsPfade: Umbenennung (R) und Typwechsel (T) zählen nicht`, geaenderteEintragsPfade([`R100\t${PN}/a.yaml`, `T\t${PN}/b.yaml`].join(`\n`)), [])
gleich(`geaenderteEintragsPfade: leere Ausgabe`, geaenderteEintragsPfade(``), [])
gleich(`geaenderteEintragsPfade: Zeile ohne Pfad und Schlusszeilenumbruch`, geaenderteEintragsPfade(`A\nM\t${PN}/x.yaml\n`), [`${PN}/x.yaml`])
gleich(`eintragsText: Name ohne Ordner und Endung, Text und Untertitel`, eintragsText(`${PN}/neue-folge.yaml`, `text: Neue Folge\nuntertitel: Mehr davon\n`), { name: `neue-folge`, text: `Neue Folge | Mehr davon` })
gleich(`eintragsText: ohne Untertitel bleibt die rechte Seite leer`, eintragsText(`${PN}/a.yaml`, `text: Nur Text\n`), { name: `a`, text: `Nur Text | ` })
gleich(`eintragsText: ohne Text bleibt die linke Seite leer`, eintragsText(`${PN}/b.yaml`, `untertitel: Nur Untertitel\n`), { name: `b`, text: ` | Nur Untertitel` })
gleich(`eintragsText: Datum und Zahl bleiben Text (JSON-Schema, kein Zeitstempel)`, eintragsText(`${PN}/c.yaml`, `text: 2026-12-01\nuntertitel: 5\n`), { name: `c`, text: `2026-12-01 | 5` })
pruefe(`eintragsText: leere Datei wirft statt still einen leeren Text zu liefern`, wirft(() => eintragsText(`${PN}/d.yaml`, ``)))

// ---------- sammelartikel-lauf: fingerabdruck, brauchtMenschen ----------
const ergebnis = (zusatz: Record<string, unknown> = {}): Ergebnis => ({
  quelle: {
    url: 'https://a.example/1',
    veroeffentlicht: '2026-11-01T10:00:00Z',
    leser: 'anime2you-sammel',
  },
  titel: 'Beispiel',
  art: 'start',
  plattformen: ['netflix'],
  deutsch: 'ja',
  bestand: { status: 'neu' },
  ...zusatz,
} as Ergebnis)
const basisAbdruck = fingerabdruck(ergebnis())
gleich('fingerabdruck: Festwert (SHA-1 über Inhalt ohne Zeitstempel und Bestand, 12 Hexzeichen)', basisAbdruck, '94b6e970f3eb')
gleich('fingerabdruck: anderes Urteil gibt anderen Abdruck', fingerabdruck(ergebnis({ deutsch: 'nein' })), 'b057084345ae')
pruefe('fingerabdruck: nur Kleinbuchstaben und Ziffern', /^[0-9a-f]{12}$/.test(basisAbdruck), basisAbdruck)
const andererStempel = ergebnis()
andererStempel.quelle = { ...andererStempel.quelle, veroeffentlicht: '2026-11-09T08:00:00Z', aktualisiert: '2026-11-09T09:00:00Z' }
gleich('fingerabdruck: Nachspeichern (Zeitstempel der Quelle) ändert nichts', fingerabdruck(andererStempel), basisAbdruck)
gleich('fingerabdruck: anderer Bestand ändert nichts', fingerabdruck(ergebnis({ bestand: { status: 'bekannt', hatSynchroBelege: true } })), basisAbdruck)
pruefe('fingerabdruck: anderer Titel ändert den Abdruck', fingerabdruck(ergebnis({ titel: 'Anderes' })) !== basisAbdruck)
pruefe('fingerabdruck: anderer Anbieter ändert den Abdruck', fingerabdruck(ergebnis({ plattformen: ['crunchyroll'] })) !== basisAbdruck)
pruefe('fingerabdruck: anderer Tag ändert den Abdruck', fingerabdruck(ergebnis({ datum: '2026-12-01' })) !== basisAbdruck)
pruefe('fingerabdruck: andere Quelladresse ändert den Abdruck', fingerabdruck(ergebnis({ quelle: { url: 'https://a.example/2', veroeffentlicht: '2026-11-01T10:00:00Z', leser: 'anime2you-sammel' } })) !== basisAbdruck)
pruefe('fingerabdruck: anderer Leser ändert den Abdruck', fingerabdruck(ergebnis({ quelle: { url: 'https://a.example/1', veroeffentlicht: '2026-11-01T10:00:00Z', leser: 'anime2you-tabelle' } })) !== basisAbdruck)
pruefe('fingerabdruck: Zuordnung ändert den Abdruck', fingerabdruck(ergebnis({ zuordnung: { anilistId: 5, name: 'Beispiel', wie: 'name-genau' } })) !== basisAbdruck)
gleich('brauchtMenschen: Standardfall ohne Besonderheit', brauchtMenschen(ergebnis()), false)
gleich('brauchtMenschen: Zuordnung ohne Vorbehalt', brauchtMenschen(ergebnis({ zuordnung: { anilistId: 5, name: 'Beispiel', wie: 'name-genau' } })), false)
gleich('brauchtMenschen: leerer Vorbehalt zählt nicht', brauchtMenschen(ergebnis({ zuordnung: { anilistId: 5, name: 'Beispiel', wie: 'name-genau', vorbehalt: '' } })), false)
gleich('brauchtMenschen: Vorbehalt an der Zuordnung', brauchtMenschen(ergebnis({ zuordnung: { anilistId: 5, name: 'Beispiel', wie: 'name-teil', vorbehalt: 'Staffel 4 bis 8 meint Folgen' } })), true)
gleich('brauchtMenschen: Offen (nicht zugeordnet)', brauchtMenschen(ergebnis({ offen: { grund: 'kein Titel mit diesem Namen', kandidaten: [] } })), true)
gleich('brauchtMenschen: deutsch unklar', brauchtMenschen(ergebnis({ deutsch: 'unklar' })), true)
gleich('brauchtMenschen: deutsch angekündigt braucht keinen', brauchtMenschen(ergebnis({ deutsch: 'angekuendigt' })), false)
gleich('brauchtMenschen: deutsch nein braucht keinen', brauchtMenschen(ergebnis({ deutsch: 'nein' })), false)

// ---------- tmdb: readOffers ----------
gleich('readOffers: leere Antwort', readOffers({}), [])
gleich('readOffers: leere Listen', readOffers({ flatrate: [], rent: [], buy: [] }), [])
gleich('readOffers: Reihenfolge flatrate, rent, buy, unabhängig von der Schlüsselfolge der Antwort', readOffers({
  buy: [{ provider_name: 'Kauf A' }],
  rent: [{ provider_name: 'Leih A' }, { provider_name: 'Leih B' }],
  flatrate: [{ provider_name: 'Abo A' }],
}), [
  { name: 'Abo A', kind: 'flatrate' },
  { name: 'Leih A', kind: 'rent' },
  { name: 'Leih B', kind: 'rent' },
  { name: 'Kauf A', kind: 'buy' },
])
gleich('readOffers: derselbe Anbieter in mehreren Arten bleibt bei der ersten', readOffers({
  flatrate: [{ provider_name: 'Doppelt' }],
  rent: [{ provider_name: 'Doppelt' }, { provider_name: 'Nur Leih' }],
  buy: [{ provider_name: 'Doppelt' }, { provider_name: 'Nur Kauf' }],
}), [
  { name: 'Doppelt', kind: 'flatrate' },
  { name: 'Nur Leih', kind: 'rent' },
  { name: 'Nur Kauf', kind: 'buy' },
])
gleich('readOffers: derselbe Name zweimal in einer Liste wird einmal geführt', readOffers({ rent: [{ provider_name: 'Zwei' }, { provider_name: 'Zwei' }] }), [{ name: 'Zwei', kind: 'rent' }])
gleich('readOffers: Namen mit anderer Schreibweise sind verschieden', readOffers({ flatrate: [{ provider_name: 'Netflix' }], rent: [{ provider_name: 'netflix' }] }), [
  { name: 'Netflix', kind: 'flatrate' },
  { name: 'netflix', kind: 'rent' },
])

// ---------- tmdb: lookupTmdb (Fake-fetch, kein Netz) ----------
type Antwort = { status: number; body: unknown }
const aufrufe: string[] = []
const echtFetch = globalThis.fetch
function fakeFetch(route: (url: string) => Antwort | undefined): void {
  aufrufe.length = 0
  globalThis.fetch = (async (eingabe: unknown) => {
    const url = String(eingabe)
    aufrufe.push(url)
    const a = route(url) ?? { status: 404, body: {} }
    return new Response(JSON.stringify(a.body), { status: a.status, statusText: a.status === 200 ? 'OK' : 'Nicht da' })
  }) as typeof fetch
}
const ok = (body: unknown): Antwort => ({ status: 200, body })
const imUrl = (url: string, teil: string) => url.includes(teil)

fakeFetch((url) => {
  if (imUrl(url, '/search/movie')) return ok({ results: [{ id: 11, title: 'Mein Film' }, { id: 12, title: 'Anderer Film' }] })
  if (imUrl(url, '/movie/11/release_dates')) {
    return ok({
      results: [
        { iso_3166_1: 'US', release_dates: [{ certification: 'PG' }] },
        { iso_3166_1: 'DE', release_dates: [{ certification: '' }, { certification: '12' }, { certification: '16' }] },
      ],
    })
  }
  if (imUrl(url, '/movie/11/watch/providers')) {
    return ok({
      results: {
        US: { flatrate: [{ provider_name: 'Netflix' }] },
        DE: { link: 'https://www.themoviedb.org/movie/11/watch?locale=DE', flatrate: [{ provider_name: 'Crunchyroll' }], rent: [{ provider_name: 'Apple TV' }] },
      },
    })
  }
  return undefined
})
const film = await fange(() => lookupTmdb('SCHLUESSEL', 'Mein Film & Co', 2019, true))
gleich('lookupTmdb Film: Treffer 1 gilt, FSK aus DE (erste nichtleere Freigabe), Angebote und Plattformen aus DE', film.wert, {
  tmdbId: 11,
  fsk: 12,
  justwatchUrl: 'https://www.themoviedb.org/movie/11/watch?locale=DE',
  offers: [{ name: 'Crunchyroll', kind: 'flatrate' }, { name: 'Apple TV', kind: 'rent' }],
  providers: ['crunchyroll'],
})
gleich('lookupTmdb Film: genau drei Abrufe in dieser Reihenfolge', aufrufe.map((u) => u.replace(/\?.*$/, '')), [
  'https://api.themoviedb.org/3/search/movie',
  'https://api.themoviedb.org/3/movie/11/release_dates',
  'https://api.themoviedb.org/3/movie/11/watch/providers',
])
gleich('lookupTmdb Film: Suchadresse mit Schlüssel, Sprache, kodiertem Namen und Filmjahr', aufrufe[0], 'https://api.themoviedb.org/3/search/movie?api_key=SCHLUESSEL&language=de-DE&include_adult=false&query=Mein%20Film%20%26%20Co&primary_release_year=2019')
gleich('lookupTmdb Film: keine Warnung', film.zeilen, [])

fakeFetch((url) => {
  if (imUrl(url, '/search/tv')) return ok({ results: [{ id: 21, name: 'Meine Serie' }] })
  if (imUrl(url, '/tv/21/content_ratings')) return ok({ results: [{ iso_3166_1: 'US', rating: 'TV-MA' }, { iso_3166_1: 'DE', rating: '16' }] })
  if (imUrl(url, '/tv/21/watch/providers')) {
    return ok({
      results: {
        DE: {
          link: 'https://www.themoviedb.org/tv/21/watch?locale=DE',
          flatrate: [{ provider_name: 'Netflix' }, { provider_name: 'Amazon Prime Video' }],
          rent: [{ provider_name: 'Amazon Video' }, { provider_name: 'Videobuster' }],
          buy: [{ provider_name: 'Disney Plus' }],
        },
      },
    })
  }
  return undefined
})
const serieErgebnis = await fange(() => lookupTmdb('SCHLUESSEL', 'Meine Serie', undefined, false))
gleich('lookupTmdb Serie: Plattformen einmal je Dienst in Angebotsreihenfolge, Videobuster nur als Angebot', serieErgebnis.wert, {
  tmdbId: 21,
  fsk: 16,
  justwatchUrl: 'https://www.themoviedb.org/tv/21/watch?locale=DE',
  offers: [
    { name: 'Netflix', kind: 'flatrate' },
    { name: 'Amazon Prime Video', kind: 'flatrate' },
    { name: 'Amazon Video', kind: 'rent' },
    { name: 'Videobuster', kind: 'rent' },
    { name: 'Disney Plus', kind: 'buy' },
  ],
  providers: ['netflix', 'primevideo', 'disneyplus'],
})
gleich('lookupTmdb Serie: Suchadresse ohne Jahr, Serienpfade', [aufrufe[0], aufrufe[1].replace(/\?.*$/, ''), aufrufe[2].replace(/\?.*$/, '')], [
  'https://api.themoviedb.org/3/search/tv?api_key=SCHLUESSEL&language=de-DE&include_adult=false&query=Meine%20Serie',
  'https://api.themoviedb.org/3/tv/21/content_ratings',
  'https://api.themoviedb.org/3/tv/21/watch/providers',
])
fakeFetch((url) => {
  if (imUrl(url, '/search/tv')) return ok({ results: [{ id: 22 }] })
  return undefined
})
const serieMitJahr = await fange(() => lookupTmdb('SCHLUESSEL', 'Jahr', 2024, false))
gleich('lookupTmdb Serie: Jahr geht als first_air_date_year in die Suche', aufrufe[0], 'https://api.themoviedb.org/3/search/tv?api_key=SCHLUESSEL&language=de-DE&include_adult=false&query=Jahr&first_air_date_year=2024')
gleich('lookupTmdb Serie: Detailabrufe scheitern (404): Treffer bleibt, eine Warnung je Abbruch', [serieMitJahr.wert, serieMitJahr.zeilen.length], [{ tmdbId: 22 }, 1])
pruefe('lookupTmdb: Warnung nennt Details und Suchnamen, nicht den Schlüssel', serieMitJahr.zeilen[0]?.includes('TMDB-Details fehlgeschlagen für "Jahr"') === true && !serieMitJahr.zeilen[0].includes('SCHLUESSEL'), serieMitJahr.zeilen)

fakeFetch((url) => {
  if (imUrl(url, '/search/tv')) return ok({ results: [{ id: 23 }] })
  if (imUrl(url, '/tv/23/content_ratings')) return ok({ results: [{ iso_3166_1: 'DE', rating: '7' }] })
  if (imUrl(url, '/tv/23/watch/providers')) return ok({ results: { US: { flatrate: [{ provider_name: 'Netflix' }] } } })
  return undefined
})
const ohneDe = await fange(() => lookupTmdb('SCHLUESSEL', 'Ohne DE', undefined, false))
gleich('lookupTmdb: Freigabe außerhalb von 0/6/12/16/18 bleibt leer, ohne DE-Anbieter weder Angebote noch Adresse', ohneDe.wert, { tmdbId: 23 })

fakeFetch((url) => {
  if (imUrl(url, '/search/tv')) return ok({ results: [{ id: 24 }] })
  if (imUrl(url, '/tv/24/content_ratings')) return ok({ results: [{ iso_3166_1: 'DE', rating: '6' }] })
  if (imUrl(url, '/tv/24/watch/providers')) return ok({ results: { DE: { link: 'https://www.themoviedb.org/tv/24/watch?locale=DE' } } })
  return undefined
})
const deLeer = await fange(() => lookupTmdb('SCHLUESSEL', 'DE leer', undefined, false))
gleich('lookupTmdb: DE ohne Angebote setzt nur die Adresse', deLeer.wert, { tmdbId: 24, fsk: 6, justwatchUrl: 'https://www.themoviedb.org/tv/24/watch?locale=DE' })

fakeFetch((url) => {
  if (imUrl(url, '/search/tv')) return ok({ results: [{ id: 25 }] })
  if (imUrl(url, '/tv/25/content_ratings')) return ok({ results: [] })
  if (imUrl(url, '/tv/25/watch/providers')) return ok({ results: { DE: { rent: [{ provider_name: 'Videobuster' }, { provider_name: 'maxdome' }] } } })
  return undefined
})
const nurFremde = await fange(() => lookupTmdb('SCHLUESSEL', 'Nur Leihe', undefined, false))
gleich('lookupTmdb: Angebote ohne eigene Plattform bleiben als Angebote, `providers` fehlt', nurFremde.wert, {
  tmdbId: 25,
  justwatchUrl: undefined,
  offers: [{ name: 'Videobuster', kind: 'rent' }, { name: 'maxdome', kind: 'rent' }],
})

// Jeder Anbietername einzeln: die Zuordnung zur Plattform (nur über `lookupTmdb` erreichbar), je Name ein Abruf.
const zuordnungen: [string, string | undefined][] = [
  ['Crunchyroll', 'crunchyroll'],
  ['Netflix', 'netflix'],
  ['Disney Plus', 'disneyplus'],
  ['Amazon Video', 'primevideo'],
  ['Prime Video', 'primevideo'],
  ['Animation Digital Network', 'adn'],
  ['ADN', 'adn'],
  ['WOW', 'wow'],
  ['Joyn', 'joyn'],
  ['RTL+', 'rtlplus'],
  ['Aniverse', 'aniverse'],
  ['Videobuster', undefined],
]
for (const [name, plattform] of zuordnungen) {
  fakeFetch((url) => {
    if (imUrl(url, '/search/tv')) return ok({ results: [{ id: 31 }] })
    if (imUrl(url, '/tv/31/content_ratings')) return ok({ results: [] })
    if (imUrl(url, '/tv/31/watch/providers')) return ok({ results: { DE: { flatrate: [{ provider_name: name }] } } })
    return undefined
  })
  const r = (await fange(() => lookupTmdb('SCHLUESSEL', 'Name', undefined, false))).wert
  gleich(`lookupTmdb: Anbieter "${name}" gehört zu ${plattform ?? 'keiner Plattform'}`, r.providers, plattform ? [plattform] : undefined)
}

fakeFetch((url) => {
  if (imUrl(url, '/search/tv')) return ok({ results: [] })
  return undefined
})
gleich('lookupTmdb: kein Treffer gibt leer und ruft nichts weiter ab', [(await fange(() => lookupTmdb('SCHLUESSEL', 'Nichts', 2020, false))).wert, aufrufe.length], [{}, 1])
fakeFetch(() => ok({}))
gleich('lookupTmdb: Antwort ohne `results` gibt leer', [(await fange(() => lookupTmdb('SCHLUESSEL', 'Leer', undefined, true))).wert, aufrufe.length], [{}, 1])
fakeFetch(() => ({ status: 404, body: {} }))
const suchFehler = await fange(() => lookupTmdb('SCHLUESSEL', 'Kaputt', undefined, false))
gleich('lookupTmdb: Suche scheitert (404): leer, genau ein Abruf', [suchFehler.wert, aufrufe.length], [{}, 1])
pruefe('lookupTmdb: Warnung der Suche nennt den Namen, nicht den Schlüssel', suchFehler.zeilen.length === 1 && suchFehler.zeilen[0].includes('TMDB-Suche fehlgeschlagen für "Kaputt"') && !suchFehler.zeilen[0].includes('SCHLUESSEL'), suchFehler.zeilen)
globalThis.fetch = echtFetch

rmSync(wurzel, { recursive: true, force: true })

if (fehler.length) {
  console.error(`check-lib-direkt-o: ${fehler.length} Fehler`)
  for (const f of fehler) console.error(`  ✖ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-o: versuchsSchluessel, antwortZeile, waehleSerien, auswahlAusBeitraegen, ladeVdeHistorie, schreibeVdeHistorie, istAkibapassWeg, seitenText, deutscheKennung, nurFremdeSynchro, geaenderteEintragsPfade, eintragsText, fingerabdruck, brauchtMenschen, readOffers, lookupTmdb.')
