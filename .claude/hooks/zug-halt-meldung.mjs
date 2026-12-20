// Meldet an jeder Eingabe, ob der Sammelzug steht (Zweig `zug-halt` auf origin), samt Grund aus der Commit-Nachricht.
// Anlass (Lehre 291, 10.12.2026): Der Halt stand von 13:02 bis 18:10 Berlin unbemerkt, weil die Wachphasen
// `laeufe-aufraeumen --trocken` ausließen; die Regel stand im Skill autonomer-modus, gegriffen hat sie nicht.
// Netz höchstens alle 10 min (öffentliche REST-API ohne Token, eigener Cache), sonst stiller Rückfall auf den Cache.
// Ohne Token gilt das Limit von 60 Abrufen je Stunde und IP; dieser Hook braucht höchstens 6 davon.
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { homedir } from 'node:os'
import { get } from 'node:https'

export const STATE = join(homedir(), '.claude', 'hooks', 'state', 'zug-halt.json')
export const FRIST_MS = 10 * 60 * 1000
const URL_HALT = 'https://api.github.com/repos/derNamenloseDaniel/anime-kalender-de/branches/zug-halt'

/** Antwort der Branch-API → Zustand. 404 = kein Halt; alles andere ohne Commit = unlesbar (null). */
export function zustandAus(status, json) {
  if (status === 404) return { halt: false }
  const c = json?.commit
  if (status !== 200 || !c?.sha) return null
  const nachricht = c.commit?.message ?? ''
  // ohneSpitze: Halt ohne Marke `Zug-Spitze:` (vor der Selbstheilung, 18.12.2026, gesetzt) probt nie (tools/zug-halt.mjs probeNoetig)
  return { halt: true, sha: c.sha.slice(0, 9), zeit: c.commit?.committer?.date ?? '', grund: nachricht.split('\n')[0], ohneSpitze: !/^Zug-Spitze: /m.test(nachricht) }
}

/** Zustand → Zeile für den Kontext; leer, wenn der Zug fährt. */
export function text(z) {
  if (!z?.halt) return ''
  const loesen = z.ohneSpitze
    ? 'dieser Halt trägt keine Zug-Spitze (vor der Selbstheilung gesetzt) und löst sich nicht selbst: nach grünem Fix zug-halt von Hand löschen, dann zug-fahrt.yml -f modus=start'
    : 'der Halt löst sich bei grüner Probe selbst (nächste Fahrt probt die neue zug-Spitze, früher mit zug-fahrt.yml -f modus=start, aber erst wenn kein Fahrt-PR mehr offen ist: sonst meldet start nur „Fahrt läuft, keine neue“ und die Probe wartet auf dessen Kette); zug-halt von Hand löschen nur, wenn die Probe trotz Fix rot bleibt'
  return `[ALARM Zug steht seit ${z.zeit} (origin/zug-halt ${z.sha}): ${z.grund} — nichts kommt auf main; selbst lösen, ohne Frage an Daniel (E152, Daniel 17.12.): Ursache im Log, Fix-PR auf zug mergen; ${loesen} (docs/wissen/betrieb.md „Rote Fahrt“)]`
}

// node:https mit agent:false statt fetch: fetch hält einen Keep-alive-Socket offen, und das `process.exit` des
// Dispatchers bricht dann unter Windows mit „Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)“ ab (gemessen 10.12.2026).
function abrufen() {
  return new Promise((fertig, fehler) => {
    const req = get(URL_HALT, { agent: false, timeout: 3000, headers: { 'User-Agent': 'claude-hooks' } }, (res) => {
      let roh = ''
      res.setEncoding('utf8')
      res.on('data', (c) => { roh += c })
      res.on('end', () => {
        try { fertig(zustandAus(res.statusCode, res.statusCode === 200 ? JSON.parse(roh) : null)) } catch (e) { fehler(e) }
      })
    })
    req.on('timeout', () => req.destroy(new Error('Zeitüberschreitung')))
    req.on('error', fehler)
  })
}

/** Cache lesen; eine kaputte oder halb geschriebene Datei zählt wie „kein Cache“, sonst bliebe der Hook stumm (Prüfer 6470). */
function cacheLesen(datei) {
  try {
    return existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : null
  } catch {
    return null
  }
}

export async function meldung(jetzt = Date.now(), holen = abrufen, datei = STATE) {
  let st = cacheLesen(datei)
  if (!st || jetzt - st.geprueft > FRIST_MS) {
    let neu = null
    try { neu = await holen() } catch { /* Netz weg: alten Stand melden */ }
    if (neu) {
      st = { ...neu, geprueft: jetzt }
      mkdirSync(dirname(datei), { recursive: true })
      const tmp = `${datei}.${process.pid}.tmp`
      writeFileSync(tmp, JSON.stringify(st))
      renameSync(tmp, datei) // atomar: eine zweite Sitzung liest nie eine halbe Datei
    }
  }
  return text(st)
}
