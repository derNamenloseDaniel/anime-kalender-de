/**
 * Prime-Prüfliste: eine Wiedervorlage ist erneut meldbar und kehrt nach der Meldung nicht zurück (04.12.2026).
 *
 * Daniels Fall (Railgun S, Call of the Night ×2, Detektiv Conan, Kabaneri): Die Liste zeigte jede Zeile mit der Pille
 * „… gemeldet“, die Seite „gemeldet ✓“ ohne Knopf, der Durchgang zählte 1/10 und endete mit „Alles geprüft“; nach dem
 * Neuladen standen alle fünf wieder offen. Ursachen, hier belegt:
 *   1. `wiedervorlageBeantwortet` merkt den Text des Grundes. Erzeugt der Bau den Stand neu (anderer `erzeugtAm`, derselbe
 *      Text), führt der Worker die Adresse wieder, die Seite hielt die Wiedervorlage aber für beantwortet: kein Knopf.
 *   2. Der Frame wertete „kein Angebot, gemeldet“ als ok und setzte `frischGemeldet`, ohne etwas zu senden.
 * Die Seite entscheidet allein nach dem Worker-Stand (`fertig()`); die Frame-Antwort trägt `gesendet`.
 *
 * Die echten Funktionen werden aus `amazon.js`, `amazon-knopf-zeichnen.js` und den Hilfsdateien geschnitten und gegen
 * Zustände des Falls gefahren. Die Zeit ist fest.
 *
 * Aufruf: `node extension/prime-wiedervorlage-erneut.test.cjs`
 */
const vm = require('node:vm')
const { lies } = require('./test-kulisse-amazon.cjs')
const { amazonQuelltext } = require('./test-lader.cjs')

const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const FEST = Date.parse('2026-12-04T14:15:00Z')
const MIN = 60 * 1000
const ID = 'B0CVFNLP9D'
const URL_RAILGUN = `https://www.amazon.de/gp/video/detail/${ID}`
const GRUND = 'Wiedervorlage: Kanal-Nachmessung: altes Ja nur aus Amazons Kanal-Angabe, ohne Gegenprobe mit Deutsch (12.10.2026) — bitte erneut melden'
const amazon = amazonQuelltext()
const zeichnen = lies('amazon-knopf-zeichnen.js')

const schneide = (quelle, muster) => {
  const treffer = new RegExp(muster).exec(quelle)
  if (!treffer) throw new Error(`nicht gefunden: ${muster}`)
  return treffer[0]
}
const WIEDERVORLAGE = schneide(amazon, '\\n  function wiedervorlage\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}')
const FERTIG = schneide(amazon, '\\n  function fertig\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}')
const BESCHRIFTEN = schneide(zeichnen, '\\n  const knopfBeschriften = [\\s\\S]*?knopf\\.dataset\\.teilweise = String\\(!vollstaendig\\)\\n  \\}')

/** Eine Seite: Worker-Stand `ziele` (Adressen oder null), eigene Merker, gespeicherter Vermerk, Briefkasten-Seiten aller Zeiten. */
function seite({ ziele, frisch = [], erledigt = {}, beantwortet = {}, eintrag = { url: URL_RAILGUN, erneut: GRUND }, briefkasten = [ID], jetzt = FEST }) {
  const k = vm.createContext({
    Date: class extends Date {
      static now() { return jetzt }
    },
    Set,
    Object,
    String,
    Boolean,
    Number,
    Math,
    JSON,
    liste: { [ID]: eintrag },
    standZiele: ziele === null ? null : new Set(ziele),
    frischGemeldet: new Set(frisch),
    erledigt,
    wiedervorlageBeantwortet: beantwortet,
    briefkastenSeiten: new Set(briefkasten),
    nichtAngekommen: () => false,
    staffelnDerSerie: () => ({ 1: '🇩🇪' }),
    gesamtDerSerie: () => 1,
  })
  k.globalThis = k
  for (const datei of ['prime-stand.js', 'prime-such-bruecke.js', 'prime-titelseite.js', 'prime-stand-ziele.js']) vm.runInContext(lies(datei), k)
  vm.runInContext(WIEDERVORLAGE + FERTIG, k)
  k.frageWiedervorlage = () => vm.runInContext(`wiedervorlage('${ID}')`, k)
  k.frageFertig = () => vm.runInContext(`fertig('${ID}')`, k)
  /* Die Bedingung des Sperrzweigs im Knopf (`gemeldetAnzeigen`): „gemeldet ✓“ ohne Melde-Knopf. */
  k.knopfGesperrt = () =>
    vm.runInContext(`Boolean(true && !nichtAngekommen('${ID}') && !wiedervorlage('${ID}') && globalThis.akPrimeSeiteGemeldet('${ID}', briefkastenSeiten, new Set()))`, k)
  return k
}

/** Der echte Text des Melde-Knopfes aus `knopfBeschriften`. */
function knopfText(k) {
  const welt = {
    knopf: { textContent: '', dataset: {} },
    notiere: () => {},
    gesehen: { jeFolge: new Map() },
    eintrag: k.liste[ID],
    listenId: ID,
    wiedervorlage: (id) => vm.runInContext(`wiedervorlage('${id}')`, k),
    Date,
    String,
    Boolean,
    Number,
    Object,
    globalThis: k,
  }
  vm.createContext(welt)
  vm.runInContext(BESCHRIFTEN + "\nknopfBeschriften({ sprachStand: '🇩🇪 Deutsch', bereiche: null, gelesenText: '', istFilm: false, umfang: '24 Folgen', zugang: '', kanalHinweis: '', vollstaendig: true })", welt)
  return welt.knopf.textContent
}

/* (a) Wiedervorlage mit alten Meldungen: der Stand führt die Adresse, der Merker kennt den Text, der Briefkasten die Seite. */
{
  const k = seite({ ziele: [URL_RAILGUN], beantwortet: { [ID]: GRUND } })
  pruefe('(a) Wiedervorlage ist offen, obwohl der Merker den Text kennt und der Briefkasten die Seite führt', k.frageWiedervorlage() === GRUND, k.frageWiedervorlage())
  pruefe('(a) kein „gemeldet ✓“ ohne Knopf: der Sperrzweig greift nicht', k.knopfGesperrt() === false)
  pruefe('(a) die Liste führt den Titel als offen (fertig() = false)', k.frageFertig() === false)
  const text = knopfText(k)
  pruefe('(a) der Knopf heißt „erneut melden“, nie „gemeldet ✓“', /erneut melden$/.test(text) && !/gemeldet/.test(text), text)
  pruefe('(a) der Frame erkennt das Angebot und klickt (akPrimeBietetMelden)', k.akPrimeBietetMelden(text) === true, text)

  /* Ohne Worker-Stand gilt der ältere Weg: ein beantworteter Grund bleibt beantwortet. */
  const ohneStand = seite({ ziele: null, beantwortet: { [ID]: GRUND } })
  pruefe('(a) ohne Worker-Antwort bleibt der alte Merker die Rückfallrechnung', ohneStand.frageWiedervorlage() === null)
}

/* (a) Der Durchgang: ein Frame ohne Senden bringt keine Marke und keine Zählung, nur eine Zeile in der Handliste mit Grund. */
{
  const k = seite({ ziele: [URL_RAILGUN] })
  const lauf = { titel: ID, uebersprungen: [], uebersprungenKennungen: [] }
  k.akPrimeTitelErgebnis(lauf, ID, Boolean(true && false), URL_RAILGUN, k.frischGemeldet)
  pruefe('(a) „gemeldet ✓ übersprungen“ setzt keine Marke (frischGemeldet bleibt leer)', k.frischGemeldet.size === 0, [...k.frischGemeldet])
  const grund = k.akPrimeNichtGesendet(lauf, ID, { ok: true, grund: 'gemeldet ✓', gesendet: false }, URL_RAILGUN, k.standZiele)
  pruefe('(a) der Titel ist nicht durchgegangen: Grund „nichts gesendet“ für die Handliste', /nichts gesendet/.test(grund ?? ''), grund)
  pruefe('(a) eine gesendete Meldung ist kein Handfall', k.akPrimeNichtGesendet(lauf, ID, { ok: true, gesendet: true }, URL_RAILGUN, k.standZiele) === null)
  pruefe('(a) führt der Worker die Adresse nicht (mehr), ist ein Frame ohne Senden unauffällig', k.akPrimeNichtGesendet(lauf, ID, { ok: true, gesendet: false }, URL_RAILGUN, new Set()) === null)
  k.akPrimeTitelErgebnis(lauf, ID, true, URL_RAILGUN, k.frischGemeldet)
  pruefe('(a) nach tatsächlichem Senden gilt die Marke', k.frischGemeldet.has(URL_RAILGUN))
}

/* (b) Nach der Meldung und einem neuen Stand ohne die Adresse: raus, und bleibt raus — auch nach dem Neuladen. */
{
  const gemeldet = { [ID]: { staffeln: { 1: '🇩🇪' }, gesamt: 1, zeit: new Date(FEST).toISOString() } }
  const sofort = seite({ ziele: [URL_RAILGUN], frisch: [URL_RAILGUN], erledigt: gemeldet })
  pruefe('(b) direkt nach dem Senden (Stand hinkt, Marke da): erledigt', sofort.frageFertig() === true && sofort.frageWiedervorlage() === null)
  const neuerStand = seite({ ziele: ['https://www.amazon.de/gp/video/detail/ANDERE'], frisch: [], erledigt: gemeldet, jetzt: FEST + 20 * MIN })
  pruefe('(b) neuer Stand ohne die Adresse, leeres frischGemeldet (Neuladen): raus', neuerStand.frageFertig() === true && neuerStand.frageWiedervorlage() === null)
  pruefe('(b) … und kein „erneut melden“ mehr am Knopf', !/erneut/.test(knopfText(neuerStand)))
  const nachReload = seite({ ziele: [URL_RAILGUN], frisch: [], erledigt: gemeldet, jetzt: FEST + 5 * MIN })
  pruefe('(b) Reload 5 Minuten nach dem Senden, Stand hinkt noch: die Brücke trägt (nur nach echtem Vermerk)', nachReload.frageFertig() === true)
}

/* (c) Der Stand führt die Adresse weiter und nichts wurde gesendet: offen mit Grund, nie „gemeldet“, Kopf nie „Alles geprüft“. */
{
  const k = seite({ ziele: [URL_RAILGUN], erledigt: { [ID]: { staffeln: { 1: '🇩🇪' }, gesamt: 1, zeit: '2026-12-03T10:00:00.000Z' } }, beantwortet: { [ID]: GRUND } })
  pruefe('(c) fertig() = false, wiedervorlage() nennt den Grund', k.frageFertig() === false && k.frageWiedervorlage() === GRUND)

  /* Die Pille der Zeile aus dem echten Zeilenbauer. */
  const element = () => ({ className: '', textContent: '', title: '', style: {}, dataset: {}, children: [], classList: { add() {} }, appendChild(x) { this.children.push(x) }, addEventListener() {}, setAttribute() {}, click() {} })
  const zeile = element()
  const dok = { createElement: (tag) => (tag === 'div' ? zeile : element()) }
  const l = vm.createContext({ document: dok, globalThis: {} })
  l.globalThis = l
  vm.runInContext(lies('prime-titelseite.js'), l)
  vm.runInContext(lies('prime-listen-zeilen.js'), l)
  const welt = {
    fertig: () => false,
    fortschritt: () => '1/1',
    gtiSprungMerken: () => {},
    nichtAngekommen: () => false,
    gemeldetKurz: () => '2',
    staffelUebersicht: () => '',
    wiedervorlage: () => k.frageWiedervorlage(),
  }
  l.akPrimeListenZeilen(welt).listenZeileBauen(ID, { titel: 'A Certain Scientific Railgun S', url: URL_RAILGUN, eintraege: [{ offen: true }] }, ID)
  const texte = zeile.children.map((c) => c.textContent).filter(Boolean)
  const link = zeile.children.find((c) => c.className === 'ak-titel')?.href
  pruefe('der Titellink der Zeile öffnet die Übersicht (autoplay=0), nicht den Player (25.12.2026)', link === l.akPrimeUebersicht(URL_RAILGUN) && /[?&]autoplay=0/.test(link), link)
  const pille = texte.find((t) => /offen:|gemeldet/.test(t)) ?? ''
  pruefe('(c) die Zeile zeigt „offen“ mit dem Grund', /^offen: Kanal-Nachmessung/.test(pille), texte)
  pruefe('(c) die Pille sagt nirgends „gemeldet“', !texte.some((t) => /gemeldet/.test(t) && !/erneut melden/.test(t)), texte)

  pruefe('(c) der Kopf sagt „1 Prime-Titel offen“, nie „alles geprüft“', k.akPrimeKnopfText(k.frageFertig() ? 0 : 1, 0, false, 0) === '1 Prime-Titel offen')
}

/* (d) Gegenprobe: eine gewöhnliche gemeldete Seite ohne `erneut` bleibt gesperrt wie bisher. */
{
  const gewoehnlich = { url: URL_RAILGUN }
  const gemeldet = { [ID]: { staffeln: { 1: '🇩🇪' }, gesamt: 1, zeit: '2026-12-03T10:00:00.000Z' } }
  const k = seite({ ziele: [], eintrag: gewoehnlich, erledigt: gemeldet })
  pruefe('(d) ohne `erneut`: keine Wiedervorlage', k.frageWiedervorlage() === null)
  pruefe('(d) die gemeldete Seite bleibt gesperrt („gemeldet ✓“)', k.knopfGesperrt() === true)
  pruefe('(d) der Titel gilt als erledigt, wenn der Stand ihn nicht führt', k.frageFertig() === true)
  const offenStand = seite({ ziele: [URL_RAILGUN], eintrag: gewoehnlich, erledigt: gemeldet })
  pruefe('(d) führt der Stand die Adresse (ohne `erneut`), bleibt der Titel offen wie bisher', offenStand.frageFertig() === false && offenStand.frageWiedervorlage() === null)
  pruefe('(d) der Knopf heißt wie bisher „melden“', /· melden$/.test(knopfText(offenStand)), knopfText(offenStand))
}

/* (a) Der Klick: eine Wiedervorlage wird nicht als „schon gemeldet“ abgewiesen, eine gewöhnliche gemeldete Staffel schon. */
async function klickProbe() {
  const KLICK = schneide(amazon, '\\n  const klickStandAbwarten = async \\(\\) => \\{[\\s\\S]*?\\n  \\}')
  const klickt = async (k) => {
    const abgewiesen = []
    const welt = {
      standFertig: Promise.resolve(),
      erledigt: { [ID]: { staffeln: { 1: '🇩🇪' }, gesamt: 1 } },
      listenId: ID,
      staffelSchluessel: () => '1',
      wiedervorlage: () => k.frageWiedervorlage(),
      abweisen: (grund, ok) => abgewiesen.push([grund, ok]),
      zeichnen: () => {},
      letzterStand: 'x',
    }
    vm.createContext(welt)
    vm.runInContext(`${KLICK}\nergebnis = klickStandAbwarten()`, welt)
    return { beendet: await welt.ergebnis, abgewiesen }
  }
  const wv = await klickt(seite({ ziele: [URL_RAILGUN] }))
  pruefe('(a) Klick auf eine Wiedervorlage endet nicht in „schon gemeldet“: er sendet', wv.beendet === false && wv.abgewiesen.length === 0, wv)
  const gewoehnlich = await klickt(seite({ ziele: [], eintrag: { url: URL_RAILGUN } }))
  pruefe('(d) Klick auf eine gewöhnliche gemeldete Staffel wird wie bisher abgewiesen', gewoehnlich.beendet === true && gewoehnlich.abgewiesen[0]?.[0] === 'schon gemeldet', gewoehnlich)
}

klickProbe().then(() => {
  if (fehler.length) {
    console.error(`\n✖ ${fehler.length} Fehler`)
    process.exit(1)
  }
  console.log('\nprime-wiedervorlage-erneut: ok')
})
