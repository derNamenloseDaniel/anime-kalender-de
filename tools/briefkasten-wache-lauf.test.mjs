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

/** `zaehlen`/`liste`: Antwortkörper (Objekt) oder Zahl = HTTP-Status; `listeText`: null = Datei fehlt. */
function lauf({ zaehlen, liste = { pruefungen: [] }, listeText = '', token = 'geheim', zurueck } = {}) {
  const ort = mkdtempSync(join(tmpdir(), 'briefkasten-lauf-'))
  try {
    mkdirSync(join(ort, 'daniel-zum-abarbeiten/listen'), { recursive: true })
    mkdirSync(join(ort, 'data'))
    if (listeText !== null) writeFileSync(join(ort, LISTE), listeText)
    if (zurueck) writeFileSync(join(ort, 'data/meldungen-zurueckgestellt.json'), JSON.stringify(zurueck))
    const antwort = (k) => (typeof k === 'number' ? `new Response("",{status:${k}})` : `new Response(${JSON.stringify(JSON.stringify(k))})`)
    const basis = 'https://newsletter.animekalender.workers.dev/pruefung'
    const code = [
      UHR + ';',
      `globalThis.fetch=async(u)=>{u=String(u);`,
      `if(u===${JSON.stringify(basis + '?zaehlen=1')})return ${antwort(zaehlen)};`,
      `if(u===${JSON.stringify(basis)})return ${antwort(liste)};`,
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

console.log('briefkasten-wache-lauf.test: Token, zwei HTTP-Fehler, Zählung, Listenlesen, Grenze 24 h, Kürzung 10 (Befund und Zurückgestellte) grün')
