/**
 * Wächter: Wiederholpfad von `fetchJson` (pipeline/lib/util.ts), den `lookupTmdb` für jede TMDB-Anfrage nutzt.
 * 429 und 5xx werden wiederholt (Retry-After in Sekunden, sonst 2^Versuch Sekunden), nach 5 Wiederholungen (6 Anfragen, die Meldung sagt „nach 6 Versuchen“) wird aufgegeben, Retry-After höchstens RETRY_AFTER_GRENZE_S (60 s),
 * 404/401/403 nie wiederholt. Kein Netz, kein Schlüssel, kein echtes Warten: Fake-fetch und eingespeiste Schlaf-Funktion. Aufruf: `check:logic`.
 */
import { fetchJson } from './lib/util.ts'
import { lookupTmdb } from './lib/tmdb.ts'

let verletzt = 0
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

interface Schritt { status: number; retryAfter?: string; json?: unknown }
const URL_ATTRAPPE = 'https://api.themoviedb.org/3/search/tv?api_key=ATTRAPPE123&query=x'
const fetchEcht = globalThis.fetch
const warnEcht = console.warn
let anfragen = 0
let waren: number[] = []
const schlafen = async (ms: number) => void waren.push(ms)

/** Spielt die Schritte der Reihe nach ab; der letzte Schritt gilt für alle weiteren Anfragen. */
function spiele(schritte: Schritt[]): void {
  anfragen = 0
  waren = []
  globalThis.fetch = (async () => {
    const s = schritte[Math.min(anfragen++, schritte.length - 1)]!
    const kopf: Record<string, string> = s.retryAfter === undefined ? {} : { 'retry-after': s.retryAfter }
    return new Response(s.status === 200 ? JSON.stringify(s.json ?? {}) : '', { status: s.status, statusText: 'x', headers: kopf })
  }) as typeof fetch
}
async function lauf(): Promise<{ wert?: unknown; fehler?: string }> {
  try {
    return { wert: await fetchJson<unknown>(URL_ATTRAPPE, {}, 0, schlafen) }
  } catch (e) {
    return { fehler: (e as Error).message }
  }
}

console.warn = () => {}
try {
  // 429 mit Retry-After: Sekunden mal 1000, danach Erfolg
  spiele([{ status: 429, retryAfter: '7' }, { status: 200, json: { ok: 1 } }])
  let r = await lauf()
  gleich('429 mit retry-after 7: ein Wiederholen, Wartezeit 7000, Erfolg', [r.wert, anfragen, waren], [{ ok: 1 }, 2, [7000]])

  // 429 ohne Retry-After: 1, 2, 4 s (2^Versuch)
  spiele([{ status: 429 }, { status: 429 }, { status: 429 }, { status: 200, json: { ok: 2 } }])
  r = await lauf()
  gleich('429 ohne retry-after: Wartezeiten 1000, 2000, 4000, dann Erfolg nach drei Fehlversuchen', [r.wert, anfragen, waren], [{ ok: 2 }, 4, [1000, 2000, 4000]])

  // Retry-After 0, nicht Zahl, negativ: zählt als fehlend
  for (const ra of ['0', 'bald', '-5', 'Wed, 21 Oct 2026 07:28:00 GMT']) {
    spiele([{ status: 429, retryAfter: ra }, { status: 200 }])
    await lauf()
    gleich(`retry-after "${ra}" gilt als fehlend (Wartezeit 1000)`, waren, [1000])
  }

  // Obergrenze für Retry-After (60 s): knapp darunter, genau, knapp darüber, weit darüber; gekappt wird gewartet, nicht aufgegeben
  for (const [ra, soll] of [['59', 59000], ['60', 60000], ['61', 60000], ['3600', 60000], ['59.5', 59500]] as const) {
    spiele([{ status: 429, retryAfter: ra }, { status: 200, json: { ra } }])
    r = await lauf()
    gleich(`retry-after "${ra}": Wartezeit ${soll}, dann Erfolg`, [r.wert, anfragen, waren], [{ ra }, 2, [soll]])
  }
  spiele([{ status: 503, retryAfter: '86400' }])
  r = await lauf()
  gleich('503 mit retry-after 86400 ohne Ende: fünfmal 60 s, 6 Anfragen', [anfragen, waren], [6, [60000, 60000, 60000, 60000, 60000]])

  // 5xx werden wiederholt, jede mit eigenem Fall
  for (const code of [500, 502, 503]) {
    spiele([{ status: code }, { status: 200, json: { code } }])
    r = await lauf()
    gleich(`${code}: wird wiederholt, Wartezeit 1000, Erfolg`, [r.wert, anfragen, waren], [{ code }, 2, [1000]])
  }
  spiele([{ status: 503, retryAfter: '2' }, { status: 200 }])
  await lauf()
  gleich('503 mit retry-after 2: Wartezeit 2000', waren, [2000])

  // Gemischte Fehler hintereinander, Erfolg im letzten erlaubten Versuch (fünf Fehlversuche)
  spiele([{ status: 500 }, { status: 429 }, { status: 502 }, { status: 429, retryAfter: '3' }, { status: 503 }, { status: 200, json: { ok: 5 } }])
  r = await lauf()
  gleich('fünf Fehlversuche gemischt, sechste Anfrage gelingt', [r.wert, anfragen, waren], [{ ok: 5 }, 6, [1000, 2000, 4000, 3000, 16000]])

  // Aufgeben: 6 Anfragen, 5 Wartezeiten, Fehler nennt Status und Versuche, nie den Schlüssel
  spiele([{ status: 429 }])
  r = await lauf()
  gleich('429 ohne Ende: 6 Anfragen, Wartezeiten 1, 2, 4, 8, 16 s', [anfragen, waren], [6, [1000, 2000, 4000, 8000, 16000]])
  pruefe('Aufgeben: Fehler nennt 429 und 6 Versuche (Anfragen), ohne Schlüssel', (r.fehler ?? '').startsWith('429 nach 6 Versuchen') && !(r.fehler ?? '').includes('ATTRAPPE123'), r.fehler)
  spiele([{ status: 502 }])
  r = await lauf()
  gleich('502 ohne Ende: ebenfalls 6 Anfragen', [anfragen, waren.length], [6, 5])
  pruefe('Aufgeben bei 502 nennt 502', (r.fehler ?? '').startsWith('502 nach 6 Versuchen'), r.fehler)

  // Kein Wiederholen bei Client-Fehlern
  for (const code of [400, 401, 403, 404]) {
    spiele([{ status: code }, { status: 200 }])
    r = await lauf()
    gleich(`${code}: eine Anfrage, kein Warten`, [anfragen, waren], [1, []])
    pruefe(`${code}: Fehler nennt den Status`, (r.fehler ?? '').startsWith(`${code} `), r.fehler)
  }

  // Ohne eingespeiste Schlaf-Funktion (so rufen alle Aufrufer): Standard ist echtes Warten, hier 1 ms über retry-after 0.001
  spiele([{ status: 429, retryAfter: '0.001' }, { status: 200, json: { ok: 9 } }])
  gleich('Standard-Schlaf: Wiederholen klappt ohne Einspeisung', [await fetchJson<unknown>(URL_ATTRAPPE), anfragen], [{ ok: 9 }, 2])

  // Der echte Aufrufer: lookupTmdb gibt bei 401 und 404 sofort {} zurück, nur eine Anfrage (Suche), kein Warten
  for (const code of [401, 404]) {
    spiele([{ status: code }, { status: 200 }])
    const info = await lookupTmdb('ATTRAPPE123', 'Titel', 2020, false)
    gleich(`lookupTmdb bei ${code}: leeres Ergebnis nach einer Anfrage`, [info, anfragen], [{}, 1])
  }
} finally {
  globalThis.fetch = fetchEcht
  console.warn = warnEcht
}
process.exit(verletzt ? 1 : 0)
