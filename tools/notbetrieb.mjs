/**
 * Notbetrieb-Wächter für die Oracle-VM (29.11.2026): fährt die Datenläufe der VM (`tools/notbetrieb-vm/vm-lauf.sh`) nur dann,
 * wenn GitHub über 2 h nicht nutzbar ist UND die Live-Daten über 3 h alt sind; sonst tut er nichts. Nur Node-Bordmittel
 * (läuft auf der VM ohne `npm ci`). Entscheidung und Probe sind reine Funktionen, `tick`/`vorDeploy` bekommen ihre Umwelt eingespeist.
 *
 * Aufruf auf der VM (cron alle 30 min): `node ~/notbetrieb/notbetrieb.mjs tick`; vor jedem Deploy `… vor-deploy` (Exit 0 = ausliefern,
 * 3 = nein, 4 = Schalter aus); `… tick --simuliere` fährt den Fahrzweig mit simuliertem Ausfall und hartem Deploy-Verbot.
 * Zustand liegt in `$AK_NOTBETRIEB_DIR` (Standard `~/.ak-notbetrieb`): `state.json`, `sync.json` (schreibt `sync-main.sh`), Datei `scharf` (Schalter).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SCHWELLE = { githubMin: 120, liveMin: 180, abstandMin: 60, frischMin: 30, syncMaxMin: 360 }
export const KONTO = 'derNamenloseDaniel'
export const REPO = `${KONTO}/anime-kalender-de`
const MIN = 60000

/** Ein Probeergebnis → Urteil über GitHub. 404 auf Konto oder Repo = markiert; 5xx (oder Netzfehler bei erreichbarem Internet) = ausfall; 403/429/Timeout = unklar. */
export function githubUrteil(proben, internetOk = true) {
  const stati = proben.map((p) => p.status)
  if (stati.some((s) => s === 404)) return 'markiert'
  if (stati.some((s) => (s !== null && s >= 500) || (s === null && internetOk))) return 'ausfall'
  if (stati.some((s) => s === 200)) return 'ok'
  return 'unklar'
}

/** Antwort auf `/data/meta.json` → Alter der Live-Daten. 404 = nichts ausgeliefert (so stand die Domain am 28.11. bis 20:54Z); alles andere Unlesbare = unklar. */
export function liveUrteil(antwort, jetztMs) {
  if (!antwort) return { art: 'unklar', grund: 'Abruf scheiterte' }
  if (antwort.status === 404) return { art: 'weg' }
  if (antwort.status !== 200) return { art: 'unklar', grund: `HTTP ${antwort.status}` }
  let gen
  try { gen = Date.parse(JSON.parse(antwort.text).generatedAt) } catch { gen = NaN }
  if (!Number.isFinite(gen) || gen > jetztMs + 10 * MIN) return { art: 'unklar', grund: 'generatedAt unlesbar' }
  return { art: 'alter', min: Math.round((jetztMs - gen) / MIN) }
}

/** Die Entscheidung. `zustand` = { schlechtSeit (ms|null), letzterNotlauf (ms|null), syncAm (ms|null) }. */
export function beurteile({ jetzt, github, live, zustand, schwelle = SCHWELLE }) {
  const z = { ...zustand }
  if (github === 'ok') return { aktion: 'nichts', grund: 'GitHub nutzbar', zustand: { ...z, schlechtSeit: null } }
  if (github === 'unklar') return { aktion: 'nichts', grund: 'GitHub unklar (403/429/Timeout), Zustand bleibt', zustand: z }
  z.schlechtSeit = z.schlechtSeit ?? jetzt
  const dauer = Math.floor((jetzt - z.schlechtSeit) / MIN)
  const kopf = `GitHub ${github} seit ${dauer} min`
  if (dauer <= schwelle.githubMin) return { aktion: 'nichts', grund: `${kopf}, Schwelle ${schwelle.githubMin} min`, zustand: z }
  if (live.art === 'unklar') return { aktion: 'nichts', grund: `${kopf}, Live-Alter unklar (${live.grund})`, zustand: z }
  const liveText = live.art === 'weg' ? 'Live-Datei 404' : `Live ${live.min} min alt`
  if (live.art === 'alter' && live.min <= schwelle.liveMin) return { aktion: 'nichts', grund: `${kopf}, ${liveText}, Schwelle ${schwelle.liveMin} min`, zustand: z }
  if (z.letzterNotlauf && jetzt - z.letzterNotlauf < schwelle.abstandMin * MIN) return { aktion: 'nichts', grund: `${kopf}, ${liveText}, letzter Notlauf vor weniger als ${schwelle.abstandMin} min`, zustand: z }
  // Riegel: der VM-Stand muss aus der Zeit vor dem Ausfall stammen, sonst liefe veralteter Code über die Live-Daten.
  if (!z.syncAm || z.syncAm < z.schlechtSeit - schwelle.syncMaxMin * MIN) return { aktion: 'gesperrt', grund: `${kopf}, ${liveText}, aber VM-Stand nicht von vor dem Ausfall (letzter Abgleich mit main: ${z.syncAm ? new Date(z.syncAm).toISOString() : 'nie'})`, zustand: z }
  return { aktion: 'fahren', grund: `${kopf}, ${liveText}`, zustand: z }
}

/** Welcher Lauf von `vm-lauf.sh` ist dran: täglich alle 24 h, ADN alle 6 h, sonst stündlich. */
export function ersterFaelliger(jetzt, letzte = {}) {
  const frist = { taeglich: 24 * 60, adn: 6 * 60, stuendlich: 60 }
  return ['taeglich', 'adn', 'stuendlich'].find((a) => !letzte[a] || jetzt - letzte[a] >= frist[a] * MIN) ?? 'stuendlich'
}

function lies(datei, rueckfall) {
  if (!existsSync(datei)) return rueckfall
  try {
    return JSON.parse(readFileSync(datei, 'utf8'))
  } catch (fehler) {
    console.error(`${datei} unlesbar (${fehler.message}), Rückfall auf leeren Zustand`)
    return rueckfall
  }
}
const schreibe = (datei, wert) => writeFileSync(datei, `${JSON.stringify(wert, null, 2)}\n`)

async function hole(fetchFn, url) {
  try {
    const r = await fetchFn(url, { headers: { 'user-agent': 'ak-notbetrieb', accept: 'application/json' }, signal: AbortSignal.timeout(15000) })
    return { status: r.status, text: await r.text() }
  } catch (fehler) {
    console.error(`Abruf ${url.split('?')[0]} scheiterte: ${fehler.message}`)
    return null
  }
}

/** Alle Abrufe der Umwelt: Konto, Repo, Live-meta. */
export async function messen({ fetchFn, jetzt, siteUrl }) {
  const [konto, repo, meta] = await Promise.all([
    hole(fetchFn, `https://api.github.com/users/${KONTO}`),
    hole(fetchFn, `https://api.github.com/repos/${REPO}`),
    hole(fetchFn, `${siteUrl}/data/meta.json?nb=${jetzt}`),
  ])
  const internetOk = meta !== null
  const proben = [{ status: konto ? konto.status : null }, { status: repo ? repo.status : null }]
  return { github: githubUrteil(proben, internetOk), live: liveUrteil(meta, jetzt), proben }
}

/** Meldung über den vorhandenen Weg `/lauf` (Laufstatus): eine Kennung je Ausfall, sichtbar solange „läuft“. Fehlschläge sind nur Logzeilen. */
export async function melde({ fetchFn, env, laufId, zustand, notiz }) {
  if (!env.LAUF_TOKEN) return 'ohne LAUF_TOKEN nicht gemeldet'
  const worker = env.LAUF_WORKER || 'https://newsletter.animekalender.workers.dev'
  const r = await hole((u, o) => fetchFn(u, { ...o, method: 'POST', headers: { 'content-type': 'application/json', 'x-lauf-token': env.LAUF_TOKEN }, body: JSON.stringify({ lauf_id: laufId, repo: 'oracle-vm', workflow: 'VM-Notbetrieb', zustand, notiz: notiz.slice(0, 300), url: '' }) }), `${worker}/lauf`)
  return r ? `gemeldet (HTTP ${r.status})` : 'Meldung scheiterte'
}

/** Ein Wächterlauf. `umwelt`: dir, fetchFn, jetzt, env, siteUrl, laufe(art, extraEnv) → Exit-Code, log(zeile), simuliere, art. */
export async function tick(umwelt) {
  const { dir, jetzt, log, simuliere } = umwelt
  mkdirSync(dir, { recursive: true })
  const zustand = lies(join(dir, 'state.json'), {})
  zustand.syncAm = lies(join(dir, 'sync.json'), {}).am ?? null
  const gemessen = await messen(umwelt)
  const github = simuliere ? 'markiert' : gemessen.github
  if (simuliere) zustand.schlechtSeit = jetzt - 5 * 60 * MIN
  const live = simuliere ? { art: 'alter', min: 400 } : gemessen.live
  const urteil = beurteile({ jetzt, github, live, zustand })
  const neu = urteil.zustand
  const scharf = existsSync(join(dir, 'scharf'))
  // Eine Kennung je Ausfall; sie überlebt das Ende, damit die Abschlussmeldung dieselbe Zeile trifft.
  if (neu.schlechtSeit && !neu.kennung) neu.kennung = `notbetrieb-${new Date(neu.schlechtSeit).toISOString().slice(0, 16)}`
  const kennung = neu.kennung
  log(`${urteil.aktion}: ${urteil.grund} [Konto/Repo ${gemessen.proben.map((p) => p.status ?? 'x').join('/')}, ${simuliere ? 'SIMULATION, ' : ''}Schalter ${scharf ? 'scharf' : 'aus'}]`)
  const meldeAn = async (z, text) => {
    if (simuliere || neu.letzteMeldung === text) return
    log(`Meldung: ${await melde({ ...umwelt, laufId: kennung ?? `notbetrieb-${jetzt}`, zustand: z, notiz: text })}`)
    neu.letzteMeldung = text
  }
  if (github === 'ok' && !simuliere) log(`Abgleich mit main: Exit ${umwelt.sync()}`)
  if (github === 'ok' && zustand.letzteMeldung) { await meldeAn('ok', 'GitHub wieder nutzbar, Notbetrieb beendet'); neu.letzteMeldung = null; neu.letzterNotlauf = null; neu.kennung = null }
  // Texte ohne laufende Minutenzahl, sonst entprellt die Gleichheit nichts.
  const seit = neu.schlechtSeit ? new Date(neu.schlechtSeit).toISOString() : ''
  if (urteil.aktion === 'gesperrt') await meldeAn('laeuft', `GESPERRT: VM-Stand nicht von vor dem Ausfall (GitHub ${github} seit ${seit}), kein Notlauf`)
  if (urteil.aktion === 'fahren' && !scharf && !simuliere) await meldeAn('laeuft', `TROCKEN (Schalter aus): würde fahren, GitHub ${github} seit ${seit}`)
  if (urteil.aktion === 'fahren' && (scharf || simuliere)) {
    const art = umwelt.art ?? ersterFaelliger(jetzt, neu.laeufe)
    if (!simuliere) await meldeAn('laeuft', `Notlauf ${art} startet, ${urteil.grund}`)
    neu.letzterNotlauf = jetzt
    const code = umwelt.laufe(art, { NOTBETRIEB: '1', ...(simuliere ? { AK_NOTBETRIEB_SIM: '1' } : {}) })
    neu.laeufe = { ...(neu.laeufe ?? {}), [art]: jetzt }
    log(`Notlauf ${art} beendet, Exit ${code}`)
    if (!simuliere) await meldeAn('laeuft', `Notlauf ${art} ${code === 0 ? 'fertig' : `ROT (Exit ${code})`}, ${new Date(umwelt.jetzt).toISOString()}`)
  }
  const { syncAm: _weg, ...speichern } = neu
  if (!simuliere) schreibe(join(dir, 'state.json'), speichern)
  return urteil.aktion
}

/** Prüfung direkt vor `wrangler deploy` (nach dem Build): Schalter, GitHub und Frische noch einmal. Exit 0 ausliefern, 3 nicht, 4 Schalter aus. */
export async function vorDeploy(umwelt) {
  const { dir, jetzt, log } = umwelt
  if (umwelt.env.AK_NOTBETRIEB_SIM) { log('vor-deploy: SIMULATION, nie ausliefern'); return 4 }
  if (!existsSync(join(dir, 'scharf'))) { log('vor-deploy: Schalter aus'); return 4 }
  const g = await messen(umwelt)
  if (g.github !== 'markiert' && g.github !== 'ausfall') { log(`vor-deploy: nicht ausliefern, GitHub ${g.github}`); return 3 }
  if (g.live.art === 'unklar') { log(`vor-deploy: nicht ausliefern, Live-Alter unklar (${g.live.grund})`); return 3 }
  if (g.live.art === 'alter' && g.live.min <= SCHWELLE.frischMin) { log(`vor-deploy: nicht ausliefern, Live erst ${g.live.min} min alt (jemand hat gerade ausgeliefert)`); return 3 }
  log(`vor-deploy: ausliefern (GitHub ${g.github}, ${g.live.art === 'weg' ? 'Live 404' : `Live ${g.live.min} min`})`)
  return 0
}

export function standardUmwelt(env = process.env) {
  return {
    dir: env.AK_NOTBETRIEB_DIR || join(homedir(), '.ak-notbetrieb'),
    fetchFn: fetch,
    jetzt: Date.now(),
    env,
    siteUrl: env.SITE_URL || 'https://anime-kalender.de',
    log: (z) => console.log(`${new Date().toISOString()} ${z}`),
    sync: () => spawnSync('bash', [join(homedir(), 'notbetrieb', 'sync-main.sh')], { stdio: 'inherit', timeout: 20 * MIN }).status ?? 1,
    laufe: (art, extra) => spawnSync(join(homedir(), 'vm-lauf.sh'), [art], { env: { ...env, ...extra }, stdio: 'inherit', timeout: 3 * 3600000 }).status ?? 1,
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [modus, ...schalter] = process.argv.slice(2)
  const u = { ...standardUmwelt(), simuliere: schalter.includes('--simuliere') }
  if (schalter.includes('--art')) u.art = schalter[schalter.indexOf('--art') + 1]
  if (modus === 'tick') { await tick(u); process.exit(0) }
  if (modus === 'vor-deploy') process.exit(await vorDeploy(u))
  console.error('Aufruf: notbetrieb.mjs tick [--simuliere] [--art bau] | vor-deploy')
  process.exit(2)
}
