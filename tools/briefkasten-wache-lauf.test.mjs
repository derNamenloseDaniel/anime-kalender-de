// Briefkasten-Wache als Prozess: die Entscheidungen im Skript selbst (Token, HTTP-Fehler, Zählung, Listenlesen, Grenze, Kürzung),
// die `briefkasten-wache.test.mjs` nicht berührt. Die Abrufe beantwortet eine Attrappe (Vorlauf `--import`), kein Netz.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WACHE = fileURLToPath(new URL('./briefkasten-wache.mjs', import.meta.url))
const LISTE = 'daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'
// Feste Uhr auch im Prozess der Wache: sie rechnet mit `Date.now()`, die Meldungsalter hängen daran.
const JETZT = Date.parse('2026-12-13T12:00:00Z')
const UHR = `const E=Date,f=${JETZT};globalThis.Date=class extends E{constructor(...a){super(...(a.length?a:[f]))}static now(){return f}}`
const vorStunden = (h) => new Date(JETZT - h * 36e5).toISOString()
const adr = (n) => `https://x/a${String(n).padStart(2, '0')}`

/** `zaehlen`/`liste`: Antwortkörper (Objekt) oder Zahl = HTTP-Status; `listeText`: null = Datei fehlt. `prueflisten`: Anbieter → Liste, `gemeldet`: Adresse → Meldetage oder HTTP-Status. */
function lauf({ zaehlen, liste = { pruefungen: [] }, listeText = '', token = 'geheim', zurueck, prueflisten = {}, gemeldet = {}, vorfaelle } = {}) {
  const ort = mkdtempSync(join(tmpdir(), 'briefkasten-lauf-'))
  try {
    mkdirSync(join(ort, 'daniel-zum-abarbeiten/listen'), { recursive: true })
    mkdirSync(join(ort, 'data'))
    if (listeText !== null) writeFileSync(join(ort, LISTE), listeText)
    if (zurueck) writeFileSync(join(ort, 'data/meldungen-zurueckgestellt.json'), JSON.stringify(zurueck))
    if (vorfaelle) writeFileSync(join(ort, 'data/vorfall-zaehler.json'), JSON.stringify({ letzteId: 9, tage: vorfaelle }))
    mkdirSync(join(ort, 'extension'))
    for (const [a, l] of Object.entries(prueflisten)) writeFileSync(join(ort, `extension/offene-${a}.js`), `globalThis.AK_${a} = ${JSON.stringify(l)}\n`)
    const antwort = (k) => (typeof k === 'number' ? `new Response("",{status:${k}})` : `new Response(${JSON.stringify(JSON.stringify(k))})`)
    const basis = 'https://newsletter.animekalender.workers.dev/pruefung'
    const code = [
      UHR + ';',
      `globalThis.fetch=async(u)=>{u=String(u);`,
      `if(u===${JSON.stringify(basis + '?zaehlen=1')})return ${antwort(zaehlen)};`,
      `if(u===${JSON.stringify(basis)})return ${antwort(liste)};`,
      `const G=${JSON.stringify(gemeldet)},q=new URL(u).searchParams.get('gemeldet-liste');`,
      'if(q!==null){if(typeof G==="number")return new Response("",{status:G});const a={};for(const x of q.split(","))a[x]={nummern:[],paare:(G[x]??[]).map((am)=>({nummer:1,am}))};return new Response(JSON.stringify({adressen:a}))}',
      'return new Response("",{status:404})}',
    ].join('')
    const env = { ...process.env }
    delete env.LAUF_TOKEN
    if (token) env.LAUF_TOKEN = token
    return spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(code)}`, WACHE], { cwd: ort, encoding: 'utf8', env, windowsHide: true, timeout: 60000 })
  } finally {
    rmSync(ort, { recursive: true, force: true })
  }
}
const alt = (url, h = 48) => ({ url, gemeldet_am: vorStunden(h) })

// Ohne Token: Abbruch mit Hinweis, kein Abruf (die Attrappe würde sonst antworten).
const ohneToken = lauf({ zaehlen: { imBriefkasten: {}, adressen: [] }, token: '' })
assert.equal(ohneToken.status, 1)
assert.match(ohneToken.stderr, /LAUF_TOKEN fehlt/)
assert.doesNotMatch(ohneToken.stdout, /Briefkasten:/)

// HTTP-Fehler der Zählabfrage und der Listenabfrage: Exit 1 mit Statusnummer, nicht prüfbar.
const zaehlFehler = lauf({ zaehlen: 503 })
assert.equal(zaehlFehler.status, 1)
assert.match(zaehlFehler.stderr, /HTTP 503 — nicht prüfbar/)
const listeFehler = lauf({ zaehlen: { imBriefkasten: { a: 1 }, adressen: [adr(1)] }, liste: 502 })
assert.equal(listeFehler.status, 1)
assert.match(listeFehler.stderr, /Meldungsliste antwortet mit HTTP 502 — Alter nicht prüfbar/)

// Zählung: Summe über die Werte, Anbieterverteilung, doppelte Adressen einmal; leere Werte zählen 0.
const summe = lauf({ zaehlen: { imBriefkasten: { primevideo: 3, netflix: 4, leer: null }, adressen: [adr(1), adr(1), adr(2)] }, listeText: `| [a](${adr(1)}) | [b](${adr(2)}) |\n` })
assert.equal(summe.status, 0, summe.stdout + summe.stderr)
assert.match(summe.stdout, /^Briefkasten: 7 Meldungen auf 2 Adressen \(primevideo 3, netflix 4, leer null\)$/m)
assert.match(summe.stdout, /^Alle Adressen sind gelistet\.$/m)

// Liste mit mehreren Verweisen je Zeile, mit Klammer und Trennstrich am Ende, auch http: alle gelistet, Zahl der Adressen stimmt.
const mehrere = lauf({
  zaehlen: { imBriefkasten: { a: 3 }, adressen: [adr(1), adr(2), 'http://x/offen'] },
  listeText: `| [a](${adr(1)}) | [b](${adr(2)}) |\n| [c](http://x/offen)|\n`,
})
assert.equal(mehrere.status, 0, mehrere.stdout)
assert.match(mehrere.stdout, /^Liste daniel-zum-abarbeiten\/listen\/11-meldungen-ohne-zuordnung\.md: 3 Adressen$/m)
assert.match(mehrere.stdout, /^Alle Adressen sind gelistet\.$/m)

// `imBriefkasten` ohne Aufstellung (Zahl, Text, fehlend) und `adressen` ohne Liste: leer, kein Absturz.
for (const imBriefkasten of [5, 'abc', null, undefined]) {
  const leer = lauf({ zaehlen: { imBriefkasten, adressen: 'abc' } })
  assert.equal(leer.status, 0, `${imBriefkasten}: ${leer.stdout}${leer.stderr}`)
  assert.match(leer.stdout, /^Briefkasten: 0 Meldungen auf 0 Adressen \(—\)$/m)
  assert.match(leer.stdout, /^Nichts im Briefkasten — nichts zu prüfen\.$/m)
  assert.doesNotMatch(leer.stdout, /Übernahme:/, 'leerer Briefkasten: kein Stau-Teil')
}

// Fehlende Liste ist kein Befund, die Adresse zählt als ungelistet; ohne Alter (nicht im Fenster) ebenfalls kein Befund.
const ohneListe = lauf({ zaehlen: { imBriefkasten: { a: 1 }, adressen: [adr(1)] }, listeText: null })
assert.equal(ohneListe.status, 0, ohneListe.stdout + ohneListe.stderr)
assert.match(ohneListe.stdout, /^Liste daniel-zum-abarbeiten\/listen\/11-meldungen-ohne-zuordnung\.md: 0 Adressen$/m)
assert.match(ohneListe.stdout, /^1 Adresse\(n\) noch nicht gelistet — Nachzügler, jünger als 24 Stunden\.$/m)
// Antwort der Liste ohne `pruefungen`: leere Liste, kein Absturz.
const ohneFeld = lauf({ zaehlen: { imBriefkasten: { a: 1 }, adressen: [adr(1)] }, liste: {} })
assert.equal(ohneFeld.status, 0, ohneFeld.stdout + ohneFeld.stderr)

// Grenze der Nachzügler: 24,5 h = Befund, 23,5 h = Nachzügler.
const zaehlt1 = { imBriefkasten: { a: 1 }, adressen: [adr(1)] }
const knappAlt = lauf({ zaehlen: zaehlt1, liste: { pruefungen: [alt(adr(1), 24.5)] } })
assert.equal(knappAlt.status, 1)
assert.match(knappAlt.stdout, /^⚠ {2}1 von 1 Adressen sind weder zugeordnet noch gelistet:$/m)
const knappJung = lauf({ zaehlen: zaehlt1, liste: { pruefungen: [alt(adr(1), 23.5)] } })
assert.equal(knappJung.status, 0)
assert.match(knappJung.stdout, /^1 Adresse\(n\) noch nicht gelistet — Nachzügler, jünger als 24 Stunden\.$/m)

// Kürzung der Befundliste bei 10: genau 10 ohne Rest-Zeile, 11 mit „… und 1 weitere“, nur 10 Adressen namentlich.
const viele = (n) => lauf({ zaehlen: { imBriefkasten: { a: n }, adressen: Array.from({ length: n }, (_, i) => adr(i)) }, liste: { pruefungen: Array.from({ length: n }, (_, i) => alt(adr(i))) } })
const zehn = viele(10)
assert.equal(zehn.status, 1)
assert.match(zehn.stdout, /^⚠ {2}10 von 10 Adressen/m)
assert.equal(zehn.stdout.split('\n').filter((z) => /^ {3}https:\/\/x\/a\d\d$/.test(z)).length, 10)
assert.doesNotMatch(zehn.stdout, /weitere/)
const elf = viele(11)
assert.match(elf.stdout, /^⚠ {2}11 von 11 Adressen/m)
assert.equal(elf.stdout.split('\n').filter((z) => /^ {3}https:\/\/x\/a\d\d$/.test(z)).length, 10)
assert.match(elf.stdout, /^ {3}… und 1 weitere$/m)

// Zurückgestellte Adressen: Kürzung bei 10 Zeilen, bei 11 im Briefkasten.
const adressen11 = Array.from({ length: 11 }, (_, i) => adr(i))
const elfZurueck = lauf({
  zaehlen: { imBriefkasten: { a: 11 }, adressen: adressen11 },
  zurueck: adressen11.map((url) => ({ url, ids: [1], grund: 'g', seit: '2026-10-01T00:00:00.000Z' })),
})
assert.equal(elfZurueck.status, 0, elfZurueck.stdout)
assert.match(elfZurueck.stdout, /: 11 Adressen im Briefkasten$/m)
assert.equal(elfZurueck.stdout.split('\n').filter((z) => /^ {3}zurückgestellt seit /.test(z)).length, 10)

// Gemeldet, aber wieder auf der Liste (Descendants, 24.12.2026): je Anbieterliste ein Fall, Exit 1, Titel mit Meldetag und Antworttag.
const ruhig = { imBriefkasten: {}, adressen: [] }
const vorlage = (mehr) => ({ titel: 'T', url: 'https://d/1', wiedervorlage: 'Wiedervorlage: X', antwortAb: '2026-12-01', ...mehr })
const alleDrei = lauf({
  zaehlen: ruhig,
  prueflisten: {
    disney: { a: vorlage({ titel: 'Disneytitel' }), ohne: { titel: 'Neu', url: 'https://d/2' } },
    netflix: { 815: vorlage({ titel: 'Netflixtitel', url: undefined }) },
    amazon: { B0: vorlage({ titel: 'Amazontitel', url: 'https://a/1', wiedervorlage: undefined, erneut: 'Folgenzahl fehlt' }) },
  },
  gemeldet: { 'https://d/1': [vorStunden(300), vorStunden(48)], 'https://d/2': [vorStunden(48)], 'https://www.netflix.com/title/815': [vorStunden(48)], 'https://a/1': [vorStunden(48)] },
})
assert.equal(alleDrei.status, 1, alleDrei.stdout + alleDrei.stderr)
assert.match(alleDrei.stdout, /^Prüflisten: 3 erneut vorgelegte Titel, 0 ohne Antworttag$/m)
assert.match(alleDrei.stdout, /^⚠ {2}3 Titel sind gemeldet und stehen trotzdem auf der Prüfliste:$/m)
assert.match(alleDrei.stdout, /^ {3}Disneytitel \(gemeldet 2026-12-11, zählt ab 2026-12-01\): https:\/\/d\/1 — Wiedervorlage: X$/m)
assert.match(alleDrei.stdout, /^ {3}Netflixtitel .*https:\/\/www\.netflix\.com\/title\/815/m)
assert.match(alleDrei.stdout, /^ {3}Amazontitel .*Folgenzahl fehlt$/m)

// Kein Befund: Meldung vor dem Antworttag, Meldung jünger als 24 h (der Bestandslauf kommt noch), keine Meldung, kein Antworttag.
for (const [name, mehr, tage] of [
  ['vor dem Antworttag', { antwortAb: '2026-12-12' }, [vorStunden(48)]],
  ['zu jung', {}, [vorStunden(23.5)]],
  ['nicht gemeldet', {}, []],
  ['ohne Antworttag', { antwortAb: undefined }, [vorStunden(48)]],
]) {
  const r = lauf({ zaehlen: ruhig, prueflisten: { disney: { a: vorlage(mehr) } }, gemeldet: { 'https://d/1': tage } })
  assert.equal(r.status, 0, `${name}: ${r.stdout}${r.stderr}`)
  assert.match(r.stdout, name === 'ohne Antworttag' ? /1 erneut vorgelegte Titel, 1 ohne Antworttag/ : /1 erneut vorgelegte Titel, 0 ohne Antworttag/)
}
// Grenzen: Meldung am Antworttag selbst zählt; 24,5 h alt zählt; ohne `antwortAb` gelten `seit` (Disney) und `faellig` (Prime).
for (const [mehr, tage] of [
  [{ antwortAb: '2026-12-11' }, [vorStunden(48)]],
  [{}, [vorStunden(24.5)]],
  [{ antwortAb: undefined, seit: '2026-12-01' }, [vorStunden(48)]],
  [{ antwortAb: undefined, faellig: '2026-12-01' }, [vorStunden(48)]],
]) assert.equal(lauf({ zaehlen: ruhig, prueflisten: { disney: { a: vorlage(mehr) } }, gemeldet: { 'https://d/1': tage } }).status, 1, JSON.stringify(mehr))

// Die Meldung liegt unter einer anderen Adresse derselben Seite (`auch`, Issue 8047): Die Wache fragt sie mit.
const schwester = lauf({ zaehlen: ruhig, prueflisten: { amazon: { B0: vorlage({ url: 'https://a/1', auch: ['https://a/2'] }) } }, gemeldet: { 'https://a/2': [vorStunden(48)] } })
assert.equal(schwester.status, 1, schwester.stdout + schwester.stderr)

// Mehr als eine Anfrage (41 Titel): auch der letzte wird gefragt. Auskunft gestört: rot mit Zahl, nicht still grün.
const vieleVorlagen = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [i, vorlage({ titel: `T${i}`, url: `https://d/${i}` })]))
const letzter = lauf({ zaehlen: ruhig, prueflisten: { disney: vieleVorlagen }, gemeldet: { 'https://d/40': [vorStunden(48)] } })
assert.equal(letzter.status, 1)
assert.match(letzter.stdout, /^ {3}T40 /m)
const gestoert = lauf({ zaehlen: ruhig, prueflisten: { disney: vieleVorlagen }, gemeldet: 503 })
assert.equal(gestoert.status, 1)
assert.match(gestoert.stdout, /^⚠ {2}41 davon nicht prüfbar/m)

// Gehäufte Vorfälle: gestern und heute zusammen ab 3 je Art und Anbieter; ältere Tage, andere Anbieter und reine Zählarten nicht.
const tonspur = 'ohne_tonspur|primevideo'
const haeufung = (vorfaelle) => lauf({ zaehlen: ruhig, vorfaelle })
const gehaeuft = haeufung({ '2026-12-12': { [tonspur]: 2, 'stoerung|netflix': 5 }, '2026-12-13': { [tonspur]: 1 } })
assert.equal(gehaeuft.status, 1, gehaeuft.stdout + gehaeuft.stderr)
assert.match(gehaeuft.stdout, /^Vorfälle der Erweiterung: 2 Häufungen seit gestern\n⚠ {2}5× stoerung bei netflix\n⚠ {2}3× ohne_tonspur bei primevideo$/m)
for (const [name, tage] of [
  ['zwei', { '2026-12-13': { [tonspur]: 2 } }],
  ['vorgestern', { '2026-12-11': { [tonspur]: 9 }, '2026-12-13': { [tonspur]: 2 } }],
  ['auf zwei Anbieter verteilt', { '2026-12-13': { [tonspur]: 2, 'ohne_tonspur|netflix': 2 } }],
  ['Zählarten', { '2026-12-13': { 'wochenprogramm|crunchyroll': 24, 'durchgang-zaehlung|netflix': 4 } }],
]) {
  const r = haeufung(tage)
  assert.equal(r.status, 0, `${name}: ${r.stdout}${r.stderr}`)
  assert.match(r.stdout, /^Vorfälle der Erweiterung: 0 Häufungen seit gestern$/m)
}
const ohneZaehler = lauf({ zaehlen: ruhig })
assert.equal(ohneZaehler.status, 0)
assert.match(ohneZaehler.stdout, /^Vorfälle der Erweiterung: data\/vorfall-zaehler\.json fehlt$/m)

console.log('briefkasten-wache-lauf.test: Token, zwei HTTP-Fehler, Zählung, Listenlesen, Grenze 24 h, Kürzung 10 (Befund und Zurückgestellte), gemeldet und trotzdem auf der Liste grün')
