/**
 * Gerät per Code verbinden, Web-Seite (23.12.2026, PR 7813): die echte `NewsletterView` in einem Mini-DOM gegen einen nachgestellten Dienst.
 * Weg: Adresse absenden → Code eintippen → `loeseCodeEin` → `verbinde` → Schlüssel im Speicher und Favoriten vereinigt; dazu falscher Code,
 * neuer Versuch und „neuen Code anfordern“. Der Dienst selbst: `tools/worker-geraet-code.test.ts`.
 *
 * Gebündelt mit esbuild, weil `WORKER_URL` aus `import.meta.env` kommt: unter tsx ist sie leer, und das Formular sendete nie.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { installiereMiniDom, klicke, loese, tippe, type MiniKnoten } from './mini-dom.ts'

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIENST = 'https://dienst.test'
const WIEDER = 'Weiteres Gerät verbinden'
const ZURUECK = 'Neuen Code anfordern'
const ordner = mkdtempSync(path.join(tmpdir(), 'geraet-code-'))
const buendel = path.join(ordner, 'seite.mjs')
await build({
  stdin: {
    contents: `export { createRoot } from 'react-dom/client'
      export { act, createElement } from 'react'
      export { NewsletterView } from './web/src/components/StaticViews.tsx'`,
    resolveDir: WURZEL,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  outfile: buendel,
  jsx: 'automatic',
  logLevel: 'error',
  alias: { '@shared': path.join(WURZEL, 'shared') },
  loader: { '.css': 'empty', '.svg': 'dataurl', '.png': 'dataurl', '.woff2': 'empty' },
  define: { 'import.meta.env': JSON.stringify({ VITE_NEWSLETTER_API: DIENST, BASE_URL: '/' }), 'process.env.NODE_ENV': '"development"' },
})

const speicher = new Map<string, string>()
const ablage = {
  getItem: (k: string) => speicher.get(k) ?? null,
  setItem: (k: string, v: string) => void speicher.set(k, v),
  removeItem: (k: string) => void speicher.delete(k),
}
type Anfrage = { methode: string; pfad: string; inhalt: Record<string, unknown> }
const anfragen: Anfrage[] = []
/** Was `/restore/code` als Nächstes antwortet. */
let codeAntwort: { status: number; inhalt: object } = { status: 200, inhalt: { token: 'schluessel-neu' } }
const json = (inhalt: object, status = 200) => new Response(JSON.stringify(inhalt), { status, headers: { 'Content-Type': 'application/json' } })
const dienst = async (adresse: string | URL, init?: RequestInit): Promise<Response> => {
  const url = new URL(String(adresse), 'https://seite.test')
  if (url.origin !== DIENST) return json({}, 404)
  const inhalt = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
  anfragen.push({ methode: init?.method ?? 'GET', pfad: url.pathname, inhalt })
  if (url.pathname === '/restore/code') return json(codeAntwort.inhalt, codeAntwort.status)
  if (url.pathname === '/favorites') return json(init?.method === 'POST' || init?.method === 'PUT' ? { ok: true, count: 2 } : { ok: true, favorites: [900302], gesehen: {} })
  return json({ ok: true })
}

const ort = { hash: '#/newsletter', search: '', pathname: '/', href: 'https://seite.test/#/newsletter', origin: 'https://seite.test' }
const vorher = { fetch: globalThis.fetch, localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), location: Object.getOwnPropertyDescriptor(globalThis, 'location') }
const setze = (name: string, wert: unknown) => Object.defineProperty(globalThis, name, { value: wert, configurable: true, writable: true })
globalThis.fetch = dienst as typeof fetch
setze('localStorage', ablage)
setze('location', ort)
setze('IS_REACT_ACT_ENVIRONMENT', true)

const still = { addEventListener() {}, removeEventListener() {} }
const fenster = {
  ...still,
  setTimeout,
  clearTimeout,
  localStorage: ablage,
  location: ort,
  history: { state: null, replaceState() {} },
  matchMedia: () => ({ matches: false, ...still }),
}
const dom = installiereMiniDom(fenster as never, () => ({}))
const seite = document as unknown as { oninput: null }
seite.oninput = null
const { createRoot, act, createElement: h, NewsletterView } = await import(pathToFileURL(buendel).href)

const codeFeld = () => dom.wurzel.finde((k) => k.localName === 'input' && (k.getAttribute('autoComplete') ?? k.getAttribute('autocomplete')) === 'one-time-code')[0]
const meldung = () => dom.wurzel.finde((k) => k.getAttribute('id') === 'geraet-code-fehler')[0]
const elternForm = (k: MiniKnoten) => dom.wurzel.finde((f) => f.localName === 'form' && f.contains(k))[0]!
/** Das Adressfeld im Kasten „Favoriten holen“; React setzt `type` als Eigenschaft, nicht als Attribut. */
const adressFelder = () => dom.wurzel.finde((k) => k.localName === 'input' && (k as unknown as { type?: string }).type === 'email')
const naechsterTakt = () => new Promise<void>((r) => setTimeout(r, 0))
const ruhe = async () => {
  for (let i = 0; i < 5; i++) await act(naechsterTakt)
}
const tippeEin = (feld: MiniKnoten, wert: string, art: string) => act(async () => tippe(dom.wurzel, feld, wert, art))
const sendeAb = async (feld: MiniKnoten) => {
  await act(async () => void loese(dom.wurzel, 'submit', elternForm(feld)))
  await ruhe()
}
const anCode = () => anfragen.filter((a) => a.pfad === '/restore/code')

const wurzel = createRoot(dom.wurzel)
try {
  await act(async () => wurzel.render(h(NewsletterView, { meta: { platforms: [], counts: {} }, data: { events: [], titles: [], releases: [], titleById: new Map(), releasesByTitle: new Map() } })))
  await ruhe()

  assert.equal(codeFeld(), undefined, 'vor dem Absenden der Adresse gibt es kein Codefeld')
  const adresse = adressFelder().at(-1)!
  await tippeEin(adresse, 'geraet@beispiel.test', 'email')
  await sendeAb(adressFelder().at(-1)!)
  assert.deepEqual(anfragen.map((a) => a.inhalt.email), ['geraet@beispiel.test'], 'die Adresse geht an den Dienst')
  assert.ok(codeFeld(), 'danach steht das Codefeld da')

  codeAntwort = { status: 400, inhalt: { error: 'Code falsch oder abgelaufen' } }
  await tippeEin(codeFeld()!, '1111 1111', 'text')
  await sendeAb(codeFeld()!)
  assert.match(meldung()!.textContent, /Code falsch oder abgelaufen/, 'die Antwort des Dienstes steht am Feld')
  assert.equal(speicher.get('newsletterSyncToken'), undefined, 'ein falscher Code verbindet nichts')

  codeAntwort = { status: 200, inhalt: {} }
  await sendeAb(codeFeld()!)
  assert.ok(meldung(), 'eine Antwort ohne Schlüssel gilt als Fehler')
  assert.equal(speicher.get('newsletterSyncToken'), undefined, 'ohne Schlüssel wird nichts gespeichert')

  codeAntwort = { status: 200, inhalt: { token: 'schluessel-neu' } }
  await tippeEin(codeFeld()!, '1234 5678', 'text')
  await sendeAb(codeFeld()!)
  assert.deepEqual(anCode().at(-1), { methode: 'POST', pfad: '/restore/code', inhalt: { email: 'geraet@beispiel.test', code: '1234 5678' } }, 'Adresse und Code gehen zusammen an den Dienst')
  assert.equal(anCode().length, 3, 'nach einem Fehlschlag ist ein neuer Versuch möglich')
  assert.equal(speicher.get('newsletterSyncToken'), 'schluessel-neu', 'der Schlüssel liegt im Speicher dieses Geräts')
  assert.ok(String(speicher.get('favorites')).includes('900302'), 'die Favoriten vom Dienst sind übernommen')
  assert.equal(codeFeld(), undefined, 'nach dem Verbinden ist das Formular zu')

  /* Mit bestehender Verbindung noch einmal öffnen: Es beginnt wieder bei der Adresse, nicht beim alten Code. */
  const wieder = dom.wurzel.finde((k) => k.localName === 'button' && k.textContent === WIEDER)[0]
  assert.ok(wieder, `Knopf „${WIEDER}“ fehlt`)
  await act(async () => klicke(dom.wurzel, wieder))
  assert.ok(adressFelder().length > 0, 'das erneut geöffnete Formular fragt nach der Adresse')
  assert.equal(codeFeld(), undefined, 'und nicht nach dem alten Code')

  /* „Neuen Code anfordern“ führt vom Codefeld zurück zur Adresse; danach schließt auch die zweite Verbindung das Formular. */
  await sendeAb(adressFelder().at(-1)!)
  const zurueck = dom.wurzel.finde((k) => k.localName === 'button' && k.textContent === ZURUECK)[0]
  assert.ok(zurueck, `Knopf „${ZURUECK}“ fehlt`)
  await act(async () => klicke(dom.wurzel, zurueck))
  assert.equal(codeFeld(), undefined, 'zurück bei der Adresse')
  await sendeAb(adressFelder().at(-1)!)
  codeAntwort = { status: 200, inhalt: { token: 'schluessel-zwei' } }
  await tippeEin(codeFeld()!, '87654321', 'text')
  await sendeAb(codeFeld()!)
  assert.equal(speicher.get('newsletterSyncToken'), 'schluessel-zwei', 'die zweite Verbindung ersetzt die erste')
  assert.ok(dom.wurzel.finde((k) => k.localName === 'button' && k.textContent === WIEDER)[0], 'und zeigt wieder „dieses Gerät“')
  await act(async () => wurzel.unmount())
} finally {
  dom.entferne()
  globalThis.fetch = vorher.fetch
  for (const name of ['localStorage', 'location'] as const) {
    const alt = vorher[name]
    if (alt) Object.defineProperty(globalThis, name, alt)
    else delete (globalThis as Record<string, unknown>)[name]
  }
  rmSync(ordner, { recursive: true, force: true })
}
console.log('geraet-code-seite: alle Fälle ok')
/* Reacts `act` hält im Bündel einen offenen MessageChannel; ohne das hier liefe der Prozess weiter. Ein roter Fall wirft vorher (Exit 1). */
process.exit(0)
