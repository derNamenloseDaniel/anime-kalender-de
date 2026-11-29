/**
 * Notbetrieb-Wächter für die Oracle-VM (29.11.2026): fährt die Datenläufe der VM (`tools/notbetrieb-vm/vm-lauf.sh`) nur dann,
 * wenn GitHub über 2 h nicht nutzbar ist UND die Live-Daten über 3 h alt sind; sonst tut er nichts. Nur Node-Bordmittel
 * (läuft auf der VM ohne `npm ci`). Entscheidung und Probe sind reine Funktionen, `tick`/`vorDeploy` bekommen ihre Umwelt eingespeist.
 *
 * Aufruf auf der VM (cron alle 30 min): `node ~/notbetrieb/notbetrieb.mjs tick`; vor jedem Deploy `… vor-deploy` (Exit 0 = ausliefern,
 * 3 = nein, 4 = Schalter aus); `… tick --simuliere` fährt den Fahrzweig mit simuliertem Ausfall und hartem Deploy-Verbot.
 * Zustand liegt in `$AK_NOTBETRIEB_DIR` (Standard `~/.ak-notbetrieb`): `state.json`, `sync.json` (schreibt `sync-main.sh`), Datei `scharf` (Schalter).
 * Exit-Codes von `vm-lauf.sh`: 0 ausgeliefert, 1 rot, 3 übersprungen (Lock, Auslieferung verweigert), 124 Zeitlimit (vom Wächter gesetzt).
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const SCHWELLE = { githubMin: 120, liveMin: 180, abstandMin: 60, frischMin: 30, syncMaxMin: 360, messLueckeMin: 45, warnTicks: 4 }
export const LIMIT_MIN = { stuendlich: 90, adn: 60, taeglich: 300, bau: 60 }
export const KONTO = 'derNamenloseDaniel'
export const REPO = `${KONTO}/anime-kalender-de`
const MIN = 60000

/**
 * Probeergebnisse → Urteil über GitHub. 404 an Konto oder Repo = markiert; 5xx = ausfall; 403/429/Timeout = unklar.
 * Ein Netzfehler zählt nur als ausfall, wenn die VM sonst im Netz ist UND auch `github.com` selbst (`zweit`) nicht antwortet (A1).
 */
export function githubUrteil(proben, { internetOk = true, zweit = 200 } = {}) {
  const stati = proben.map((p) => p.status)
  if (stati.some((s) => s === 404)) return 'markiert'
  if (stati.some((s) => s !== null && s >= 500)) return 'ausfall'
  if (stati.some((s) => s === 200)) return 'ok'
  const zweitTot = zweit === null || zweit >= 500
  if (stati.some((s) => s === null) && internetOk && zweitTot) return 'ausfall'
  return 'unklar'
}

/** Antwort auf `/data/meta.json` → Alter der Live-Daten. 404 = nichts ausgeliefert (so stand die Domain am 28.11. bis 20:54Z); alles andere Unlesbare = unklar. */
export function liveUrteil(antwort, jetztMs) {
  if (!antwort) return { art: 'unklar', grund: 'Abruf scheiterte' }
  if (antwort.status === 404) return { art: 'weg' }
  if (antwort.status !== 200) return { art: 'unklar', grund: `HTTP ${antwort.status}` }
  let gen
  try {
    gen = Date.parse(JSON.parse(antwort.text).generatedAt)
  } catch {
    gen = NaN
  }
  if (!Number.isFinite(gen) || gen > jetztMs + 10 * MIN) return { art: 'unklar', grund: 'generatedAt unlesbar' }
  return { art: 'alter', min: Math.round((jetztMs - gen) / MIN), gen }
}

// Zeitfeld nur aus den letzten 14 Tagen bis jetzt; 0, Texte, NaN und Zukunft gelten als fehlend.
const endlich = (wert, jetzt) => (Number.isFinite(wert) && wert <= jetzt && wert > jetzt - 14 * 24 * 60 * MIN ? wert : null)

/** Zeitfelder des Zustands nur übernehmen, wenn sie Zahlen aus der Vergangenheit sind (A3); eine Lücke ohne Messung startet die Uhr neu (A2). */
export function bereinige(zustand, jetzt, schwelle = SCHWELLE) {
  const z = { ...zustand }
  for (const feld of ['schlechtSeit', 'letzterNotlauf', 'syncAm', 'letzteMessung']) z[feld] = endlich(z[feld], jetzt)
  const luecke = z.letzteMessung === null || jetzt - z.letzteMessung > schwelle.messLueckeMin * MIN
  if (luecke) z.schlechtSeit = null
  return z
}

/** Die Entscheidung. `zustand` = { schlechtSeit, letzterNotlauf, syncAm, letzteMessung } (ms oder fehlend). */
export function beurteile({ jetzt, github, live, zustand, schwelle = SCHWELLE }) {
  const z = bereinige(zustand, jetzt, schwelle)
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
  if (!z.syncAm || z.syncAm < z.schlechtSeit - schwelle.syncMaxMin * MIN) return { aktion: 'gesperrt', grund: `${kopf}, ${liveText}, aber VM-Stand nicht von vor dem Ausfall`, zustand: z }
  return { aktion: 'fahren', grund: `${kopf}, ${liveText}`, zustand: z }
}

/** Welcher Lauf von `vm-lauf.sh` ist dran: der erste Notlauf stündlich (schnellster Weg zu frischen Daten), danach täglich alle 24 h, ADN alle 6 h, sonst stündlich. */
export function ersterFaelliger(jetzt, letzte = {}) {
  if (!Object.keys(letzte).length) return 'stuendlich'
  const frist = { taeglich: 24 * 60, adn: 6 * 60, stuendlich: 60 }
  return ['taeglich', 'adn', 'stuendlich'].find((a) => !letzte[a] || jetzt - letzte[a] >= frist[a] * MIN) ?? 'stuendlich'
}

const istObjekt = (w) => w !== null && typeof w === 'object' && !Array.isArray(w)

/** Liest Zustandsdatei; `defekt` = Datei da, aber unlesbar oder kein Objekt (dann wie leer, und der Wächter meldet es). */
export function ladeZustand(datei) {
  if (!existsSync(datei)) return { zustand: {}, defekt: false }
  try {
    const wert = JSON.parse(readFileSync(datei, 'utf8'))
    if (istObjekt(wert)) return { zustand: wert, defekt: false }
  } catch (fehler) {
    console.error(`${datei} unlesbar (${fehler.message})`)
  }
  return { zustand: {}, defekt: true }
}

async function hole(fetchFn, url) {
  try {
    const r = await fetchFn(url, { headers: { 'user-agent': 'ak-notbetrieb', accept: 'application/json' }, signal: AbortSignal.timeout(15000) })
    return { status: r.status, text: await r.text() }
  } catch (fehler) {
    console.error(`Abruf ${url.split('?')[0]} scheiterte: ${fehler.message}`)
    return null
  }
}

/** Alle Abrufe der Umwelt: Konto, Repo, Live-meta; bei Netzfehler an GitHub zusätzlich `github.com` als zweite Stimme. */
export async function messen({ fetchFn, jetzt, siteUrl }) {
  const [konto, repo, meta] = await Promise.all([
    hole(fetchFn, `https://api.github.com/users/${KONTO}`),
    hole(fetchFn, `https://api.github.com/repos/${REPO}`),
    hole(fetchFn, `${siteUrl}/data/meta.json?nb=${jetzt}`),
  ])
  const proben = [{ status: konto ? konto.status : null }, { status: repo ? repo.status : null }]
  let zweit = 200
  if (proben.some((p) => p.status === null)) {
    const seite = await hole(fetchFn, 'https://github.com/')
    zweit = seite ? seite.status : null
  }
  return { github: githubUrteil(proben, { internetOk: meta !== null, zweit }), live: liveUrteil(meta, jetzt), proben }
}

/** Meldung über den vorhandenen Weg `/lauf` (Laufstatus): eine Kennung je Ausfall. Liefert { ok (2xx), text }; der Wächter trägt seinen Stand (`wache`) in den Text. */
export async function melde({ fetchFn, env, laufId, zustand, notiz, wache = '' }) {
  if (!env.LAUF_TOKEN) return { ok: false, text: 'ohne LAUF_TOKEN nicht gemeldet' }
  const worker = env.LAUF_WORKER || 'https://newsletter.animekalender.workers.dev'
  const body = JSON.stringify({ lauf_id: laufId, repo: 'oracle-vm', workflow: 'VM-Notbetrieb', zustand, notiz: `${notiz} [Wächter ${wache}]`.slice(0, 300), url: '' })
  const sende = (u, o) => fetchFn(u, { ...o, method: 'POST', headers: { 'content-type': 'application/json', 'x-lauf-token': env.LAUF_TOKEN }, body })
  const r = await hole(sende, `${worker}/lauf`)
  if (!r) return { ok: false, text: 'Meldung scheiterte' }
  return { ok: r.status >= 200 && r.status < 300, text: `HTTP ${r.status}` }
}

/** Meldet einmal je Text; gemerkt wird nur nach 2xx (sonst Wiederholung beim nächsten Tick). Ende-Zustände löschen den Merker. */
async function meldeAn(c, laufId, zustand, text) {
  if (c.u.simuliere || c.neu.gemeldet[laufId] === text) return
  const r = await melde({ ...c.u, laufId, zustand, notiz: text })
  c.u.log(`Meldung ${laufId} (${zustand}): ${r.text}`)
  if (!r.ok) {
    c.neu.zaehler.meldefehler = (c.neu.zaehler.meldefehler ?? 0) + 1
    c.neu.ausstehend[laufId] = { zustand, text }
    return
  }
  delete c.neu.ausstehend[laufId]
  if (zustand === 'ok' || zustand === 'abgebrochen') delete c.neu.gemeldet[laufId]
  else c.neu.gemeldet[laufId] = text
}

/** Zählt aufeinanderfolgende Ticks einer Störungsart; nach `warnTicks` Meldung, bei Rückkehr in Ordnung eine Entwarnung. */
async function zaehle(c, art, trifft, text) {
  const war = c.neu.zaehler[art] ?? 0
  const n = trifft ? war + 1 : 0
  c.neu.zaehler[art] = n
  const id = `notbetrieb-wache-${art}`
  if (n > 0 && n % SCHWELLE.warnTicks === 0) await meldeAn(c, id, 'laeuft', `${text} (${n} Ticks in Folge)`)
  if (n === 0 && war >= SCHWELLE.warnTicks) await meldeAn(c, id, 'ok', `${art}: wieder in Ordnung`)
}

/** Abgleich mit main (nur bei gesundem GitHub); Exit-Codes von `sync-main.sh`: 0, 3 übersprungen, 10 Notlauf-Stand gesichert, sonst Fehler. */
async function abgleich(c) {
  const code = c.u.sync()
  c.u.log(`Abgleich mit main: Exit ${code}`)
  await zaehle(c, 'abgleich', code !== 0 && code !== 10 && code !== 3, 'Abgleich mit main scheitert')
  await zaehle(c, 'abgleich-lock', code === 3, 'Abgleich übersprungen, Datenlauf aktiv')
  if (code === 10) await meldeAn(c, 'notbetrieb-gesichert', 'warnung', 'Commits der VM aus dem Notlauf auf einem Zweig notbetrieb/<Zeit> gesichert, bevor main sie ersetzte (siehe Log, Rückführung offen)')
}

/** Beendet eine gemeldete Störung und setzt Kennung samt Merker immer zurück (A10), auch ohne Meldung. */
async function beende(c, alteKennung) {
  if (alteKennung && c.neu.gemeldet[alteKennung]) await meldeAn(c, alteKennung, 'ok', 'GitHub wieder nutzbar, Notbetrieb beendet')
  c.neu.kennung = null
  c.neu.letzterNotlauf = null
}

/** Startet `vm-lauf.sh`, bucht Ergebnis und Abstand, meldet Start und Ende. */
async function notlauf(c, urteil, live) {
  const { u, neu } = c
  const art = u.art ?? ersterFaelliger(u.jetzt, neu.laeufe)
  await meldeAn(c, c.kennung, 'laeuft', `Notlauf ${art} startet, ${urteil.grund}`)
  const stand = live.art === 'alter' ? String(live.gen) : 'weg'
  const code = u.laufe(art, { NOTBETRIEB: '1', AK_NOTBETRIEB_TICK_GEN: stand, ...(u.simuliere ? { AK_NOTBETRIEB_SIM: '1' } : {}) })
  neu.letzterNotlauf = u.jetzt
  if (code === 0) neu.laeufe[art] = u.jetzt
  u.log(`Notlauf ${art} beendet, Exit ${code}`)
  const ausgang = { 0: 'fertig, ausgeliefert', 1: 'ROT (Exit 1)', 3: 'übersprungen (Lock oder Auslieferung verweigert), nicht ausgeliefert', 124: 'ABGEBROCHEN (Zeitlimit)' }
  await meldeAn(c, c.kennung, 'laeuft', `Notlauf ${art}: ${ausgang[code] ?? `Exit ${code}`}, ${new Date(u.jetzt).toISOString()}`)
  await zaehle(c, 'notlauf-uebersprungen', code === 3, 'Notläufe werden übersprungen, nichts geht live')
}

/** Ein Wächterlauf. `umwelt`: dir, fetchFn, jetzt, env, siteUrl, wache, sync() → Exit, laufe(art, extraEnv) → Exit, log(zeile), simuliere, art. */
export async function tick(u) {
  mkdirSync(u.dir, { recursive: true })
  const geladen = ladeZustand(join(u.dir, 'state.json'))
  const gemessen = await messen(u)
  const github = u.simuliere ? 'markiert' : gemessen.github
  const live = u.simuliere ? { art: 'alter', min: 400, gen: u.jetzt - 400 * MIN } : gemessen.live
  const vorher = { ...geladen.zustand, syncAm: ladeZustand(join(u.dir, 'sync.json')).zustand.am ?? null }
  if (u.simuliere) Object.assign(vorher, { schlechtSeit: u.jetzt - 300 * MIN, letzteMessung: u.jetzt })
  const urteil = beurteile({ jetzt: u.jetzt, github, live, zustand: vorher })
  const { syncAm: _weg, ...rest } = urteil.zustand
  const neu = { ...rest, letzteMessung: u.jetzt, gemeldet: { ...(istObjekt(vorher.gemeldet) ? vorher.gemeldet : {}) }, zaehler: { ...(istObjekt(vorher.zaehler) ? vorher.zaehler : {}) }, laeufe: { ...(istObjekt(vorher.laeufe) ? vorher.laeufe : {}) } }
  neu.ausstehend = { ...(istObjekt(vorher.ausstehend) ? vorher.ausstehend : {}) }
  if (neu.schlechtSeit) neu.kennung = `notbetrieb-${new Date(neu.schlechtSeit).toISOString().slice(0, 16)}`
  const c = { u, neu, kennung: neu.kennung }
  const scharf = existsSync(join(u.dir, 'scharf'))
  u.log(`${urteil.aktion}: ${urteil.grund} [Konto/Repo ${gemessen.proben.map((p) => p.status ?? 'x').join('/')}, ${u.simuliere ? 'SIMULATION, ' : ''}Schalter ${scharf ? 'scharf' : 'aus'}]`)
  // Verlorene Meldungen (POST ohne 2xx) zuerst noch einmal senden.
  for (const [id, m] of Object.entries(neu.ausstehend)) await meldeAn(c, id, m?.zustand, String(m?.text))
  if (geladen.defekt) await meldeAn(c, 'notbetrieb-wache-zustand', 'laeuft', 'state.json unlesbar oder kein Objekt, Zustand startet leer (Uhr neu)')
  const alteKennung = typeof vorher.kennung === 'string' ? vorher.kennung : null
  if (alteKennung && c.kennung && alteKennung !== c.kennung && neu.gemeldet[alteKennung]) await meldeAn(c, alteKennung, 'abgebrochen', 'Messlücke, Ausfall wird neu bewertet')
  if (github === 'ok' && !u.simuliere) await abgleich(c)
  if (github === 'ok') await beende(c, alteKennung)
  await entscheideAusfall(c, urteil, live, github, scharf)
  if (!u.simuliere) await zaehle(c, 'unklar', github === 'unklar' || live.art === 'unklar', 'GitHub oder Live-Stand nicht beurteilbar')
  if (!u.simuliere) writeFileSync(join(u.dir, 'state.json'), `${JSON.stringify(neu, null, 2)}\n`)
  return urteil.aktion
}

async function entscheideAusfall(c, urteil, live, github, scharf) {
  const seit = c.neu.schlechtSeit ? new Date(c.neu.schlechtSeit).toISOString() : ''
  if (urteil.aktion === 'gesperrt') await meldeAn(c, c.kennung, 'laeuft', `GESPERRT: VM-Stand nicht von vor dem Ausfall (GitHub ${github} seit ${seit}), kein Notlauf`)
  if (urteil.aktion !== 'fahren') return
  if (!scharf && !c.u.simuliere) return meldeAn(c, c.kennung, 'laeuft', `TROCKEN (Schalter aus): würde fahren, GitHub ${github} seit ${seit}`)
  await notlauf(c, urteil, live)
}

/** Prüfung direkt vor `wrangler deploy` (nach dem Build): Schalter, GitHub, Frische und Reihenfolge der Stände noch einmal. Exit 0 ausliefern, 3 nicht, 4 Schalter aus. */
export async function vorDeploy(u) {
  if (u.env.AK_NOTBETRIEB_SIM) {
    u.log('vor-deploy: SIMULATION, nie ausliefern')
    return 4
  }
  if (!existsSync(join(u.dir, 'scharf'))) {
    u.log('vor-deploy: Schalter aus')
    return 4
  }
  const g = await messen(u)
  const nein = (grund) => {
    u.log(`vor-deploy: nicht ausliefern, ${grund}`)
    return 3
  }
  if (g.github !== 'markiert' && g.github !== 'ausfall') return nein(`GitHub ${g.github}`)
  if (g.live.art === 'unklar') return nein(`Live-Alter unklar (${g.live.grund})`)
  if (g.live.art === 'alter') {
    if (g.live.min <= SCHWELLE.frischMin) return nein(`Live erst ${g.live.min} min alt (jemand hat gerade ausgeliefert)`)
    const tickGen = u.env.AK_NOTBETRIEB_TICK_GEN
    if (!tickGen) return nein('Stand beim Tick unbekannt (AK_NOTBETRIEB_TICK_GEN fehlt)')
    if (tickGen === 'weg' || g.live.gen > Number(tickGen)) return nein('Live trägt seit dem Tick einen neueren Stand')
    const eigen = eigenesGeneratedAt(u.eigeneMeta)
    if (eigen === null) return nein('eigenes dist/data/meta.json nicht lesbar')
    if (eigen <= g.live.gen) return nein('der eigene Bau ist nicht neuer als live')
  }
  u.log(`vor-deploy: ausliefern (GitHub ${g.github}, ${g.live.art === 'weg' ? 'Live 404' : `Live ${g.live.min} min`})`)
  return 0
}

function eigenesGeneratedAt(pfad) {
  try {
    const gen = Date.parse(JSON.parse(readFileSync(pfad, 'utf8')).generatedAt)
    return Number.isFinite(gen) ? gen : null
  } catch (fehler) {
    console.error(`${pfad} nicht lesbar: ${fehler.message}`)
    return null
  }
}

export function standardUmwelt(env = process.env) {
  const wache = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 8)
  const laufe = (art, extra) => {
    const r = spawnSync(join(homedir(), 'vm-lauf.sh'), [art], { env: { ...env, ...extra }, stdio: 'inherit', timeout: (LIMIT_MIN[art] ?? 90) * MIN })
    return r.error?.code === 'ETIMEDOUT' || r.signal ? 124 : (r.status ?? 1)
  }
  return {
    dir: env.AK_NOTBETRIEB_DIR || join(homedir(), '.ak-notbetrieb'),
    fetchFn: fetch,
    jetzt: Date.now(),
    env,
    siteUrl: env.SITE_URL || 'https://anime-kalender.de',
    wache,
    eigeneMeta: join(process.cwd(), 'dist', 'data', 'meta.json'),
    log: (z) => console.log(`${new Date().toISOString()} ${z}`),
    sync: () => spawnSync('bash', [join(homedir(), 'notbetrieb', 'sync-main.sh')], { stdio: 'inherit', timeout: 20 * MIN }).status ?? 1,
    laufe,
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [modus, ...schalter] = process.argv.slice(2)
  const u = { ...standardUmwelt(), simuliere: schalter.includes('--simuliere') }
  if (schalter.includes('--art')) u.art = schalter[schalter.indexOf('--art') + 1]
  if (modus === 'tick') {
    await tick(u)
    process.exit(0)
  }
  if (modus === 'vor-deploy') process.exit(await vorDeploy(u))
  console.error('Aufruf: notbetrieb.mjs tick [--simuliere] [--art bau] | vor-deploy')
  process.exit(2)
}
