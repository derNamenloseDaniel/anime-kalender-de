/**
 * Der eigene Server im Seiten-Wächter: Gilt ein stehen gebliebener Zeitplan als Ausfall, obwohl der Webserver antwortet,
 * und bleibt die geheime Adresse aus allem heraus, was `/status` veröffentlicht?
 */
import { festeUhr } from './feste-uhr.ts'
import { checkAllSites, confirmOutages, zuAlt } from '../worker/src/monitor.ts'
import { pruefeMitNachpruefung } from '../worker/src/monitor-lauf.ts'
import { SITES } from '../worker/src/sites.ts'

let rot = 0
function pruefe(gut: boolean, was: string) {
  console.log(`  ${gut ? 'ok  ' : 'ROT '} ${was}`)
  if (!gut) rot++
}

const GEHEIM = 'https://server.example/streng-geheim.json'
const JETZT = Date.parse('2027-01-08T12:00:00Z')
const vor = (minuten: number) => JSON.stringify({ zeit: new Date(JETZT - minuten * 60_000).toISOString() })
const eintrag = SITES.filter((s) => s.geheimeAdresse)
pruefe(eintrag.length === 1 && eintrag[0].hoechstensMinutenAlt === 60, 'genau ein Eintrag mit geheimer Adresse, höchstens 60 min alt')
pruefe(eintrag[0].name === 'Homestream' && eintrag[0].minBytes === 2000, 'Name und Mindestgröße für den Weg ohne Secret bleiben')

pruefe(zuAlt(vor(60), 60, JETZT) === undefined, '60 min alt gilt noch als frisch')
pruefe(zuAlt(vor(61), 60, JETZT) === 'Server antwortet, sein letzter Lauf ist aber 61 min her', '61 min alt ist ein Ausfall')
for (const kaputt of ['', '<html>', '{}', '{"zeit":"gestern"}', 'null']) pruefe(zuAlt(kaputt, 60, JETZT) === 'Stand des Servers nicht lesbar', `unlesbar: ${kaputt || '(leer)'}`)

const echt = { fetch: globalThis.fetch, warten: globalThis.setTimeout }
let abrufe: string[] = []
let serverAbruf: RequestInit | undefined
function attrappe(antwort: () => Response) {
  abrufe = []
  globalThis.fetch = (async (u: unknown, init?: RequestInit) => {
    abrufe.push(String(u))
    if (String(u) === GEHEIM) serverAbruf = init
    if (init?.redirect && !['follow', 'manual'].includes(init.redirect)) throw new TypeError('Invalid redirect value (wie bei Cloudflare)')
    return String(u) === GEHEIM ? antwort() : new Response(`"date"${'x'.repeat(3000)}`)
  }) as typeof fetch
}
const echteUhr = festeUhr(new Date(JETZT).toISOString())
globalThis.setTimeout = ((f: () => void) => echt.warten(f, 0)) as typeof setTimeout

const faelle: Array<[string, () => Response, number, string | undefined]> = [
  ['frischer Stand', () => new Response(vor(5)), 200, undefined],
  ['Skript hängt', () => new Response(vor(200)), 200, 'Server antwortet, sein letzter Lauf ist aber 200 min her'],
  ['Seite fehlt', () => new Response(vor(5), { status: 404 }), 404, 'Server: HTTP 404'],
  ['Weiterleitung', () => new Response(null, { status: 302, headers: { location: 'https://server.example/anmeldung' } }), 302, 'Server: HTTP 302'],
  ['Server weg', () => { throw new Error(`connect ${GEHEIM}`) }, 0, 'Server antwortet nicht'],
]
for (const [name, antwort, status, grund] of faelle) {
  attrappe(antwort)
  const alle = await checkAllSites({ SERVER_STATUS_URL: GEHEIM })
  const server = alle.find((r) => r.site.geheimeAdresse)
  pruefe(server?.ok === !grund && server.reason === grund && server.status === status && server.ms === 0, `${name}: ${server?.ok ? 'läuft' : server?.reason}`)
  pruefe(!JSON.stringify(alle).includes('streng-geheim'), `${name}: geheime Adresse steht in keinem Ergebnis`)
  pruefe(abrufe.length === SITES.length && !abrufe.includes(eintrag[0].url), `${name}: ${abrufe.length} Abrufe, keiner zusätzlich`)
}

pruefe(serverAbruf?.redirect === 'manual' && serverAbruf.signal instanceof AbortSignal, 'Abruf folgt keiner Weiterleitung und hat ein Zeitlimit')

attrappe(() => new Response(vor(60)))
const ohneGrenze = await confirmOutages([{ site: { ...eintrag[0], hoechstensMinutenAlt: undefined }, ok: false, status: 200, ms: 1 }], { SERVER_STATUS_URL: GEHEIM })
pruefe(ohneGrenze.length === 0, 'ohne eigene Grenze gelten 60 min')

attrappe(() => new Response(vor(200)))
const nachgeprueft = await confirmOutages([{ site: eintrag[0], ok: false, status: 200, ms: 1 }], { SERVER_STATUS_URL: GEHEIM })
pruefe(nachgeprueft.length === 1 && abrufe.every((u) => u === GEHEIM), 'Nachprüfung fragt den Server, nicht die Projektseite')

// Der ganze Weg des Stundenlaufs: erst alle, dann nur der Server noch einmal
let anfragen = 0
attrappe(() => new Response(vor(++anfragen === 1 ? 200 : 5)))
const erholt = (await pruefeMitNachpruefung({ SERVER_STATUS_URL: GEHEIM })).results.find((r) => r.site.geheimeAdresse)
pruefe(erholt?.ok === true && erholt.reason === 'kurzzeitig: Server antwortet, sein letzter Lauf ist aber 200 min her', 'erholt sich der Server in der Nachprüfung, gibt es keinen Alarm')
attrappe(() => new Response(vor(200)))
const { results } = await pruefeMitNachpruefung({ SERVER_STATUS_URL: GEHEIM })
pruefe(results.filter((r) => !r.ok).length === 1 && results.every((r) => r.ok || r.site.geheimeAdresse), 'bleibt er stehen, ist genau dieser Eintrag rot')

attrappe(() => new Response(''))
const ohne = await checkAllSites({})
pruefe(ohne.every((r) => r.ok) && abrufe.includes(eintrag[0].url), 'ohne Secret wird wie bisher die Projektseite geprüft')

globalThis.fetch = echt.fetch
echteUhr()
globalThis.setTimeout = echt.warten
if (rot) {
  console.error(`✗ worker-server-waechter: ${rot} rot`)
  process.exit(1)
}
console.log('✓ worker-server-waechter: alle Fälle grün')
