/**
 * **Eine gemeldete Prime-Seite aus einer Suche stößt den Bestandsbau an** (Daniel, 26.11.2026): `workflow_dispatch` von `bestand-bauen.yml` über die GitHub-API,
 * entprellt über wartende Läufe. Nur mit `suchUrl` und nur bei Prime; ohne Token tut der Worker nichts. Fester Tag, GitHub und D1 als Attrappe.
 *
 * Aufruf: `npx tsx tools/worker-bau-anstoss.test.ts`
 */
import { handlePruefung } from '../worker/src/pruefung.ts'
import { neueDatenbank, post, umgebung } from './worker-titelzeile-hilfe.ts'
import { festeUhr } from './feste-uhr.ts'

let fehler = 0
const pruefe = (bedingung: boolean, text: string, gefunden?: unknown) => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}${bedingung || gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
  if (!bedingung) fehler++
}
festeUhr('2026-11-26T20:00:00Z')
console.error = () => {}
const log = console.log

const starts: string[] = []
let bisherige: { status: string; created_at: string }[] = []
let dispatchWirft = false
globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const u = String(url)
  if (u.includes('/runs?')) return new Response(JSON.stringify({ workflow_runs: bisherige }), { status: 200 })
  if (u.includes('/dispatches') && init?.method === 'POST') {
    if (dispatchWirft) throw new Error('Netz beim Start weg')
    starts.push(u)
    return new Response(null, { status: 204 })
  }
  return new Response('{}', { status: 200 })
}) as typeof fetch

const meldung = (extra: Record<string, unknown> = {}) => ({
  plattform: 'primevideo',
  url: 'https://www.amazon.de/dp/B0FBGJLZ4Y',
  titel: 'Prime-Serie',
  vorhanden: 'ja',
  ton_de: 'ja',
  art: 'gemessen',
  version: '4.32.187',
  ...extra,
})

/** Ruft die Route mit einem `ctx`, das alle `waitUntil`-Aufgaben sammelt und am Ende abwartet. */
async function melde(body: unknown, token = true): Promise<Response> {
  const aufgaben: Promise<unknown>[] = []
  const env = { ...(umgebung(neueDatenbank(), { geschrieben: 0 }, false) as object), ...(token ? { GITHUB_WECKER_TOKEN: 'g' } : {}) } as never
  const r = await handlePruefung(post(body), env, { waitUntil: (p: Promise<unknown>) => void aufgaben.push(p) } as never)
  await Promise.all(aufgaben)
  return r
}
const dispatches = () => starts.filter((u) => u.includes('bestand-bauen.yml/dispatches')).length
const zurueck = () => {
  starts.length = 0
  bisherige = []
}

log('Meldung aus einer Suche')
zurueck()
let r = await melde(meldung({ suchUrl: 'https://www.amazon.de/s?k=Last%20Boss&i=instant-video' }))
pruefe(r.status === 200 && dispatches() === 1, 'angenommen, ein Start von bestand-bauen.yml', { status: r.status, starts })

log('Entprellen')
zurueck()
bisherige = [{ status: 'queued', created_at: '2026-11-26T19:58:00Z' }]
pruefe((await melde(meldung({ suchUrl: 'https://www.amazon.de/s?k=A' }))).status === 200, 'Meldung angenommen')
pruefe(dispatches() === 0, 'wartet schon ein Bau, startet keiner (der wartende nimmt die Meldung mit)')
zurueck()
bisherige = [{ status: 'in_progress', created_at: '2026-11-26T19:50:00Z' }]
pruefe((await melde(meldung({ suchUrl: 'https://www.amazon.de/s?k=A' }))).status === 200, 'Meldung angenommen')
pruefe(dispatches() === 1, 'ein laufender Bau zählt nicht: ein zweiter wird eingereiht')

log('Was nicht anstößt')
zurueck()
await melde(meldung())
pruefe(dispatches() === 0, 'Prime-Meldung ohne suchUrl: kein Start')
await melde(meldung({ plattform: 'netflix', url: 'https://www.netflix.com/title/1', suchUrl: 'https://www.amazon.de/s?k=A' }))
pruefe(dispatches() === 0, 'anderer Anbieter: kein Start')
r = await melde(meldung({ suchUrl: 'https://www.amazon.de/s?k=A' }), false)
pruefe(r.status === 200 && dispatches() === 0, 'ohne Token: angenommen, aber kein Start', { status: r.status })

log('Stapel')
zurueck()
await melde({ stapel: [meldung({ folge_nr: 1 }), meldung({ folge_nr: 2, suchUrl: 'https://www.amazon.de/s?k=A' })] })
pruefe(dispatches() === 1, 'ein Stapel mit einer Such-Meldung stößt genau einmal an', starts)

// Wirft der Start (Netz weg), bleibt die Meldung angenommen und der Fehler steht im Log: Einzelmeldung und Stapel; ohne den Fang bräche `waitUntil`.
{
  const fehlerzeilen: string[] = []
  console.error = (...a: unknown[]) => void fehlerzeilen.push(a.join(' '))
  dispatchWirft = true
  zurueck()
  r = await melde(meldung({ suchUrl: 'https://www.amazon.de/s?k=A' }))
  pruefe(r.status === 200 && fehlerzeilen.some((z) => z.startsWith('[bau-anstoss]: Error Netz beim Start weg')), 'Einzelmeldung: Start wirft, Meldung angenommen, Fehlerzeile', { status: r.status, fehlerzeilen })
  fehlerzeilen.length = 0
  r = await melde({ stapel: [meldung({ suchUrl: 'https://www.amazon.de/s?k=A' })] })
  pruefe(r.status === 200 && fehlerzeilen.some((z) => z.startsWith('[bau-anstoss]: Error Netz beim Start weg')), 'Stapel: Start wirft, Meldung angenommen, Fehlerzeile', { status: r.status, fehlerzeilen })
  dispatchWirft = false
  console.error = () => {}
}

// Abgelehnte Such-Meldung (ohne `url`) neben einer angenommenen ohne `suchUrl`: nichts Neues im Bau, kein Start.
zurueck()
r = await melde({ stapel: [meldung(), { ...meldung({ suchUrl: 'https://www.amazon.de/s?k=A' }), url: undefined }] })
const abgelehnt = ((await r.json()) as { ergebnisse: { ok: boolean }[] }).ergebnisse
pruefe(r.status === 200 && abgelehnt[0]!.ok && !abgelehnt[1]!.ok, 'Kulisse: die Such-Meldung wird abgelehnt, die andere angenommen', abgelehnt)
pruefe(dispatches() === 0, 'abgelehnte Such-Meldung im Stapel: kein Start', starts)
// Nur abgelehnte Such-Meldungen im Stapel: kein Start.
zurueck()
await melde({ stapel: [{ ...meldung({ suchUrl: 'https://www.amazon.de/s?k=A' }), url: undefined }, { ...meldung({ suchUrl: 'https://www.amazon.de/s?k=B' }), url: undefined }] })
pruefe(dispatches() === 0, 'alle Such-Meldungen abgelehnt: kein Start', starts)

// Direkt: Rückgabe, Anfrage (Kopf, Körper, Adresse) und Fehlerpfade von `stosseBauAn`; die Attrappe merkt sich jede Anfrage.
{
  const anfragen: { url: string; init?: RequestInit }[] = []
  let laeufe: Response | Error = new Response(JSON.stringify({ workflow_runs: [] }), { status: 200 })
  let dispatchStatus = 204
  let kontoStatus = 200
  const meldungen: string[] = []
  console.error = (...a: unknown[]) => void meldungen.push(a.join(' '))
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    anfragen.push({ url: String(url), init })
    if (String(url).includes('/users/')) return new Response('{}', { status: kontoStatus })
    if (String(url).includes('/runs?')) {
      if (laeufe instanceof Error) throw laeufe
      return laeufe.clone()
    }
    return new Response(null, { status: dispatchStatus })
  }) as typeof fetch
  const { stosseBauAn, stoesstBauAn } = await import('../worker/src/bau-anstoss.ts')
  const env = { GITHUB_WECKER_TOKEN: 'tok' } as never
  const start = () => anfragen.find((a) => a.url.includes('/dispatches'))

  pruefe((await stosseBauAn({} as never)) === 'ohne-token' && anfragen.length === 0, 'ohne Token: „ohne-token“, keine Anfrage', anfragen)
  pruefe((await stosseBauAn(env)) === 'gestartet', 'Läufe leer, 204: „gestartet“')
  const s = start()
  pruefe(s?.url === 'https://api.github.com/repos/derNamenloseDaniel/anime-kalender-de/actions/workflows/bestand-bauen.yml/dispatches', 'Start: Adresse des Bau-Workflows', s?.url)
  pruefe(s?.init?.method === 'POST' && s?.init?.body === '{"ref":"main"}', 'Start: POST mit {"ref":"main"}', s?.init)
  pruefe((s?.init?.headers as Record<string, string>)?.Authorization === 'Bearer tok', 'Start: Token im Kopf', s?.init?.headers)

  anfragen.length = 0
  dispatchStatus = 403
  pruefe((await stosseBauAn(env)) === 'abgelehnt' && meldungen.some((m) => m.includes('HTTP 403')), 'HTTP 403: „abgelehnt“ und Fehlerzeile', meldungen)
  dispatchStatus = 204

  anfragen.length = 0
  laeufe = new Response(JSON.stringify({ workflow_runs: [{ status: 'completed' }, { status: 'queued' }] }), { status: 200 })
  pruefe((await stosseBauAn(env)) === 'wartet-schon' && !start(), 'wartender Lauf an zweiter Stelle: „wartet-schon“, kein Start')
  laeufe = new Response(JSON.stringify({ workflow_runs: [{ status: 'completed' }, { status: 'in_progress' }] }), { status: 200 })
  pruefe((await stosseBauAn(env)) === 'gestartet', 'nur beendete und laufende Läufe: „gestartet“')

  anfragen.length = 0
  meldungen.length = 0
  laeufe = new Error('Netz weg')
  pruefe((await stosseBauAn(env)) === 'gestartet' && !!start(), 'Läufe nicht lesbar: Bau wird trotzdem gestartet')
  pruefe(meldungen.some((m) => m.startsWith('[bau-anstoss] Läufe nicht lesbar, Bau wird trotzdem gestartet: Error Netz weg')), 'Läufe nicht lesbar: Fehlerzeile mit Ursache', meldungen)
  pruefe(anfragen.find((a) => a.url.includes('/runs?'))?.url === 'https://api.github.com/repos/derNamenloseDaniel/anime-kalender-de/actions/workflows/bestand-bauen.yml/runs?per_page=10', 'Läufe werden für Repo und Bau-Workflow gelesen', anfragen.map((a) => a.url))
  anfragen.length = 0
  laeufe = new Response('nein', { status: 500 })
  pruefe((await stosseBauAn(env)) === 'gestartet' && !!start(), 'API-Antwort 500 (null): Bau wird gestartet')

  // Notbremse (30.11.2026): 404 auf /users/<Besitzer> = Konto markiert: kein Start, nicht einmal die Läufe-Abfrage; 403 und 500 zählen nicht
  anfragen.length = 0
  meldungen.length = 0
  laeufe = new Response(JSON.stringify({ workflow_runs: [] }), { status: 200 })
  kontoStatus = 404
  pruefe((await stosseBauAn(env)) === 'konto-markiert' && !start() && !anfragen.some((a) => a.url.includes('/runs?')), 'Konto 404: „konto-markiert“, kein Start')
  pruefe(meldungen.some((m) => m.includes('ALARM')), 'Konto 404: ALARM-Zeile', meldungen)
  for (const status of [403, 500]) {
    kontoStatus = status
    anfragen.length = 0
    pruefe((await stosseBauAn(env)) === 'gestartet' && !!start(), `Konto ${status}: Bau startet wie bisher`)
  }
  kontoStatus = 200

  pruefe(stoesstBauAn({ plattform: 'primevideo', suchUrl: 'a' }) === true, 'einstellige suchUrl zählt')
  pruefe(stoesstBauAn({ stapel: [{ plattform: 'netflix', suchUrl: 'x' }, { plattform: 'primevideo', suchUrl: 'https://a' }] }) === true, 'Stapel: eine Prime-Such-Meldung genügt')
  pruefe(stoesstBauAn({ stapel: [{ plattform: 'primevideo' }, { plattform: 'primevideo', suchUrl: '' }] }) === false, 'Stapel ohne Such-Meldung (fehlend, leer): kein Anstoß')
  pruefe(stoesstBauAn({ stapel: [] }) === false && stoesstBauAn(null) === false && stoesstBauAn({ plattform: 'primevideo', suchUrl: 1 }) === false, 'leerer Stapel, null, suchUrl keine Zeichenkette: kein Anstoß')
  console.error = () => {}
}

if (fehler) {
  console.error(`${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
log('alle Zusicherungen erfüllt')
