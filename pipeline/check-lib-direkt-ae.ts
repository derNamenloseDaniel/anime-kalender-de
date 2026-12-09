/**
 * Direkte Tests für Funktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil AE, AniList-Abrufe, offizielle Abrufhelfer, Restfunktionen):
 * `mediaById`, `mediaByIds`, `mediaByMalIds`, `searchMedia`, `germanVoicesFor` (anilist), `netzHoler`, `cacheDatei`, `nurCache`, `mitTakt`, `leseHost` (offiziell-abruf),
 * `beschaffeZugang` (crunchyroll-zugang), `hebeFolgenzahlAnnahmeAuf` (folgenzahl-belegt), `folgeAusSeite` (rtlplus-folgen).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz: `globalThis.fetch` wird je Fall durch einen Fake ersetzt und im `finally` zurückgesetzt; Zeit und Schlaf sind eingespeist; der Cache liegt in einer Wegwerf-Wurzel (`AK_ROOT`).
 * Es werden nie echte Zugangsdaten gelesen: `CR_ZUGANG`, `LAUF_TOKEN` und `LAUF_WORKER` werden gesetzt und danach auf den alten Wert zurückgestellt.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Release } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-ae-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const anilist = await import('./lib/anilist.ts')
const abruf = await import('./lib/offiziell-abruf.ts')
const { beschaffeZugang, ZugangspaketFehlt } = await import('./lib/crunchyroll-zugang.ts')
const { hebeFolgenzahlAnnahmeAuf } = await import('./lib/folgenzahl-belegt.ts')
const { folgeAusSeite } = await import('./lib/rtlplus-folgen.ts')

// ---------- Hilfen: Fake-Netz, Konsole, Fehler fangen ----------
type Anfrage = { url: string; init?: RequestInit; body?: { query: string; variables: Record<string, unknown> } }
const echtesFetch = globalThis.fetch

/** Ersetzt `fetch` durch `fake`, fährt `lauf` und stellt `fetch` im `finally` zurück. */
async function mitFetch<T>(fake: (anfrage: Anfrage, nr: number) => Promise<Response>, lauf: (anfragen: Anfrage[]) => Promise<T>): Promise<T> {
  const anfragen: Anfrage[] = []
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const a: Anfrage = { url: String(url), init }
    if (typeof init?.body === 'string') a.body = JSON.parse(init.body)
    anfragen.push(a)
    return fake(a, anfragen.length)
  }) as typeof fetch
  try {
    return await lauf(anfragen)
  } finally {
    globalThis.fetch = echtesFetch
  }
}
const json = (body: unknown, status = 200, kopf: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...kopf } })

/** Fängt `console.log` und `console.warn` (je letztes Argument = der Text) während `lauf`. */
async function mitKonsole<T>(lauf: () => Promise<T> | T): Promise<{ wert: T; log: string[]; warn: string[] }> {
  const log: string[] = []
  const warn: string[] = []
  const altLog = console.log
  const altWarn = console.warn
  console.log = (...a: unknown[]) => void log.push(String(a[a.length - 1]))
  console.warn = (...a: unknown[]) => void warn.push(String(a[a.length - 1]))
  try {
    return { wert: await lauf(), log, warn }
  } finally {
    console.log = altLog
    console.warn = altWarn
  }
}
async function wirft(lauf: () => Promise<unknown>): Promise<unknown> {
  try {
    await lauf()
  } catch (e) {
    return e
  }
  return undefined
}
const meldung = (e: unknown): string => (e instanceof Error ? e.message : `kein Fehler: ${String(e)}`)

// ---------- anilist: mediaById ----------
async function pruefeMediaById(): Promise<void> {
  await mitFetch(
    async () => json({ data: { Media: { id: 5, idMal: 50 } } }),
    async (anfragen) => {
      const m = await anilist.mediaById(5)
      gleich('mediaById: liefert das Medium aus data.Media', m, { id: 5, idMal: 50 })
      gleich('mediaById: eine POST-Anfrage an die AniList-Adresse', [anfragen.length, anfragen[0]!.url, anfragen[0]!.init?.method], [1, 'https://graphql.anilist.co', 'POST'])
      gleich('mediaById: Variablen tragen nur die Kennung', anfragen[0]!.body!.variables, { id: 5 })
      pruefe('mediaById: Abfrage fragt Media(id) vom Typ ANIME', anfragen[0]!.body!.query.includes('Media(id: $id, type: ANIME)'), anfragen[0]!.body!.query)
    },
  )
  // „Not Found" ist bei Einzelabfragen ein normaler Fall: undefined, kein Fehler.
  await mitFetch(
    async () => json({ errors: [{ message: 'Not Found.' }], data: { Media: null } }),
    async () => gleich('mediaById: „Not Found" → undefined statt Fehler', await anilist.mediaById(999999), undefined),
  )
  await mitFetch(
    async () => json({ errors: [{ message: 'Validation failed' }] }),
    async () => {
      const e = await wirft(() => anilist.mediaById(1))
      gleich('mediaById: anderer Fehler der Abfrage wirft mit Vorsatz „AniList: "', meldung(e), 'AniList: Validation failed')
    },
  )
}

// ---------- anilist: mediaByIds ----------
async function pruefeMediaByIds(): Promise<void> {
  const ids = Array.from({ length: 51 }, (_, i) => i + 1)
  await mitFetch(
    async (_a, nr) => json({ data: { Page: { media: nr === 1 ? [{ id: 1 }, { id: 50 }] : [{ id: 51 }] } } }),
    async (anfragen) => {
      const m = await anilist.mediaByIds(ids)
      gleich('mediaByIds: 51 Kennungen → zwei Anfragen (50 + 1)', anfragen.map((a) => (a.body!.variables.ids as number[]).length), [50, 1])
      gleich('mediaByIds: erste Kennung je Anfrage', anfragen.map((a) => (a.body!.variables.ids as number[])[0]), [1, 51])
      gleich('mediaByIds: Schlüssel der Karte sind die AniList-Kennungen beider Blöcke', [...m.keys()], [1, 50, 51])
      pruefe('mediaByIds: Abfrage filtert nach id_in', anfragen[0]!.body!.query.includes('id_in: $ids'), anfragen[0]!.body!.query)
    },
  )
  await mitFetch(
    async () => json({ data: {} }),
    async (anfragen) => {
      const m = await anilist.mediaByIds([7])
      gleich('mediaByIds: Antwort ohne Page → leere Karte', [m.size, anfragen.length], [0, 1])
    },
  )
  await mitFetch(
    async () => json({ data: { Page: { media: [] } } }),
    async (anfragen) => {
      const m = await anilist.mediaByIds([])
      gleich('mediaByIds: keine Kennungen → keine Anfrage, leere Karte', [m.size, anfragen.length], [0, 0])
    },
  )
  // Ein fehlgeschlagener Block wirft: Nichtauskunft ist kein Befund.
  await mitFetch(
    async (_a, nr) => (nr === 1 ? json({ data: { Page: { media: [{ id: 1 }] } } }) : json({ errors: [{ message: 'boom' }] })),
    async () => {
      const e = await wirft(() => anilist.mediaByIds(ids))
      gleich('mediaByIds: zweiter Block scheitert → wirft, kein Teilergebnis', meldung(e), 'AniList: boom')
    },
  )
}

// ---------- anilist: mediaByMalIds ----------
async function pruefeMediaByMalIds(): Promise<void> {
  const ids = Array.from({ length: 51 }, (_, i) => i + 1)
  const antwort = async (_a: Anfrage, nr: number) =>
    nr === 1 ? json({ data: { Page: { media: [{ id: 100, idMal: 7 }, { id: 101, idMal: null }] } } }) : json({ errors: [{ message: 'boom' }] })
  await mitFetch(antwort, async (anfragen) => {
    const fortschritt: number[][] = []
    const { wert, warn } = await mitKonsole(() => anilist.mediaByMalIds(ids, (fertig, gesamt) => void fortschritt.push([fertig, gesamt])))
    gleich('mediaByMalIds: Schlüssel sind die MAL-Kennungen, Medium ohne MAL-Kennung fehlt', [...wert.entries()].map(([k, v]) => [k, (v as { id: number }).id]), [[7, 100]])
    gleich('mediaByMalIds: 51 Kennungen → Blöcke 50 und 1', anfragen.map((a) => (a.body!.variables.ids as number[]).length), [50, 1])
    gleich('mediaByMalIds: Fortschritt nach jedem Block, der letzte gedeckelt auf die Gesamtzahl (auch nach Fehlschlag)', fortschritt, [[50, 51], [51, 51]])
    gleich('mediaByMalIds: nicht strikt → Fehlschlag des zweiten Blocks wird gewarnt', warn, ['Batch ab Index 50 fehlgeschlagen: AniList: boom'])
    pruefe('mediaByMalIds: Abfrage filtert nach idMal_in', anfragen[0]!.body!.query.includes('idMal_in: $ids'), anfragen[0]!.body!.query)
  })
  await mitFetch(antwort, async () => {
    const e = await wirft(() => anilist.mediaByMalIds(ids, undefined, true))
    gleich('mediaByMalIds: strikt → der fehlgeschlagene Block wirft', meldung(e), 'AniList: boom')
  })
  await mitFetch(antwort, async (anfragen) => {
    const m = await anilist.mediaByMalIds([])
    gleich('mediaByMalIds: keine Kennungen → keine Anfrage', [m.size, anfragen.length], [0, 0])
  })
}

// ---------- anilist: searchMedia ----------
async function pruefeSearchMedia(): Promise<void> {
  await mitFetch(
    async () => json({ data: { Page: { media: [{ id: 1 }, { id: 2 }] } } }),
    async (anfragen) => {
      const m = await anilist.searchMedia('Foo', 2026)
      gleich('searchMedia: mit Jahr → der erste Treffer', m, { id: 1 })
      gleich('searchMedia: mit Jahr → Suchwort und Muster „2026%"', anfragen[0]!.body!.variables, { search: 'Foo', year: '2026%' })
      pruefe('searchMedia: mit Jahr → Variable als String und startDate_like gesetzt', anfragen[0]!.body!.query.includes('$year: String') && anfragen[0]!.body!.query.includes('startDate_like: $year'), anfragen[0]!.body!.query)
    },
  )
  await mitFetch(
    async () => json({ data: { Page: { media: [] } } }),
    async (anfragen) => {
      const m = await anilist.searchMedia('Bar')
      gleich('searchMedia: kein Treffer → undefined', m, undefined)
      gleich('searchMedia: ohne Jahr → nur das Suchwort in den Variablen', anfragen[0]!.body!.variables, { search: 'Bar' })
      pruefe('searchMedia: ohne Jahr → weder $year noch startDate_like in der Abfrage', !anfragen[0]!.body!.query.includes('$year') && !anfragen[0]!.body!.query.includes('startDate_like'), anfragen[0]!.body!.query)
    },
  )
}

// ---------- anilist: germanVoicesFor ----------
async function pruefeGermanVoicesFor(): Promise<void> {
  const kante = (rolle: string | null, figur: string | null, stimmen: (string | null)[]) => ({
    role: rolle,
    node: { name: { full: figur } },
    voiceActors: stimmen.map((s) => ({ name: { full: s } })),
  })
  const erster = {
    Page: {
      media: [
        {
          id: 1,
          characters: {
            edges: [
              kante('MAIN', 'Figur A', ['Sprecher A', 'Zweiter']),
              kante(null, 'Figur B', ['Sprecher B']),
              kante('SUPPORTING', 'Figur C', []),
              kante('MAIN', null, ['Sprecher D']),
              kante('BACKGROUND', 'Figur E', [null]),
            ],
          },
        },
        { id: 2, characters: { edges: [kante('MAIN', 'Figur F', [])] } },
        { id: 3, characters: null },
      ],
    },
  }
  const ids = Array.from({ length: 11 }, (_, i) => i + 1)
  await mitFetch(
    async (_a, nr) => (nr === 1 ? json({ data: erster }) : json({ errors: [{ message: 'boom' }] })),
    async (anfragen) => {
      const fortschritt: number[][] = []
      const { wert, warn } = await mitKonsole(() => anilist.germanVoicesFor(ids, (fertig, gesamt) => void fortschritt.push([fertig, gesamt])))
      gleich(
        'germanVoicesFor: nur Titel mit Rollen; erste Stimme je Figur; Rolle null → fehlt; ohne Stimme oder Figur → keine Rolle',
        [...wert.entries()],
        [[1, [{ character: 'Figur A', actor: 'Sprecher A', role: 'MAIN' }, { character: 'Figur B', actor: 'Sprecher B' }]]],
      )
      gleich('germanVoicesFor: 11 Kennungen → Bündel zu 10 und 1', anfragen.map((a) => (a.body!.variables.ids as number[]).length), [10, 1])
      gleich('germanVoicesFor: das zweite Bündel beginnt bei Kennung 11', (anfragen[1]!.body!.variables.ids as number[])[0], 11)
      gleich('germanVoicesFor: Fortschritt je Bündel, der letzte gedeckelt (auch nach Fehlschlag)', fortschritt, [[10, 11], [11, 11]])
      gleich('germanVoicesFor: Fehlschlag eines Bündels wird gewarnt, der Lauf geht weiter', warn, ['Sprecher-Bündel ab Index 10 fehlgeschlagen: AniList: boom'])
      pruefe('germanVoicesFor: Abfrage verlangt genau die deutsche Sprache', anfragen[0]!.body!.query.includes('voiceActors(language: GERMAN)') && !anfragen[0]!.body!.query.includes('JAPANESE'), anfragen[0]!.body!.query)
    },
  )
  await mitFetch(
    async () => json({ data: erster }),
    async (anfragen) => {
      const m = await anilist.germanVoicesFor([])
      gleich('germanVoicesFor: keine Kennungen → keine Anfrage, leere Karte', [m.size, anfragen.length], [0, 0])
    },
  )
}

// ---------- offiziell-abruf: netzHoler ----------
async function pruefeNetzHoler(): Promise<void> {
  await mitFetch(
    async () => new Response('<rss/>', { status: 200 }),
    async (anfragen) => {
      const a = await abruf.netzHoler()('https://news.example.org/feed.xml')
      gleich('netzHoler: 200 → Status und Text, kein Retry-After', a, { status: 200, text: '<rss/>' })
      const kopf = anfragen[0]!.init?.headers as Record<string, string>
      gleich('netzHoler: Kennung als User-Agent, Accept */*, Weiterleitungen nicht folgen', [kopf['User-Agent'], kopf.Accept, anfragen[0]!.init?.redirect], [abruf.UA, '*/*', 'manual'])
      pruefe('netzHoler: die Kennung nennt anime-kalender.de', abruf.UA.includes('anime-kalender.de'), abruf.UA)
    },
  )
  await mitFetch(
    async () => new Response('Gesperrt-Text', { status: 429, headers: { 'retry-after': '30' } }),
    async () => gleich('netzHoler: 429 → leerer Text, Retry-After als Zahl', await abruf.netzHoler()('https://news.example.org/a'), { status: 429, text: '', retryAfter: 30 }),
  )
  await mitFetch(
    async () => new Response('x', { status: 503, headers: { 'retry-after': '0' } }),
    async () => gleich('netzHoler: Retry-After 0 zählt nicht', await abruf.netzHoler()('https://news.example.org/a'), { status: 503, text: '' }),
  )
  await mitFetch(
    async () => new Response('x', { status: 503, headers: { 'retry-after': 'bald' } }),
    async () => gleich('netzHoler: Retry-After kein Zahlenwert → fehlt', await abruf.netzHoler()('https://news.example.org/a'), { status: 503, text: '' }),
  )
  await mitFetch(
    async () => new Response('Seite fehlt', { status: 404 }),
    async () => gleich('netzHoler: 404 → Text bleibt leer, auch wenn die Antwort einen hat', await abruf.netzHoler()('https://news.example.org/a'), { status: 404, text: '' }),
  )
  await mitFetch(
    async () => {
      throw new Error('Netz weg')
    },
    async () => gleich('netzHoler: Netzfehler → Status 0, nie ein Wurf', await abruf.netzHoler()('https://news.example.org/a'), { status: 0, text: '' }),
  )
}

// ---------- offiziell-abruf: cacheDatei, nurCache ----------
function pruefeCacheDatei(): void {
  const teile = ['data', 'cache', 'offizielle-news']
  gleich('cacheDatei: Cache-Ordner, Host, die ersten zehn Zeichen des SHA-1 der Adresse', abruf.cacheDatei('https://news.example.org/feed.xml'), [...teile, 'news.example.org', 'f9ba447667.txt'].join('/'))
  gleich('cacheDatei: andere Adresse, anderer Host, anderer Name', abruf.cacheDatei('https://other.example.net/a?b=1'), [...teile, 'other.example.net', '702e161ac9.txt'].join('/'))
  pruefe('cacheDatei: dieselbe Adresse ergibt denselben Pfad', abruf.cacheDatei('https://news.example.org/feed.xml') === abruf.cacheDatei('https://news.example.org/feed.xml'))
}
async function pruefeNurCache(): Promise<void> {
  const treffer = 'https://news.example.org/feed.xml'
  const pfad = join(wurzel, abruf.cacheDatei(treffer))
  mkdirSync(dirname(pfad), { recursive: true })
  writeFileSync(pfad, '<rss>aus dem Cache</rss>', 'utf8')
  const holer = abruf.nurCache()
  gleich('nurCache: Adresse im Cache → 200 mit dem gespeicherten Text', await holer(treffer), { status: 200, text: '<rss>aus dem Cache</rss>' })
  gleich('nurCache: Adresse nicht im Cache → 404 ohne Text', await holer('https://news.example.org/anderes.xml'), { status: 404, text: '' })
  gleich('nurCache: anderer Host, gleicher Pfad → 404', await holer('https://other.example.net/feed.xml'), { status: 404, text: '' })
}

// ---------- offiziell-abruf: mitTakt ----------
async function pruefeMitTakt(): Promise<void> {
  // Feste Uhr, deren `now` der Test selbst vorstellt (kein Lesen der echten Uhr).
  const uhrZurueck = festeUhr('2026-12-09T10:00:00Z')
  let jetzt = 1_000_000
  Date.now = () => jetzt
  const ablauf: string[] = []
  try {
    const innen: import('./lib/offiziell-abruf.ts').Holer = async (url) => {
      ablauf.push(`holen ${url}`)
      return { status: 200, text: url }
    }
    const holer = abruf.mitTakt(innen, 500, async (ms) => void ablauf.push(`schlafen ${ms}`))
    const erste = await holer('u1')
    gleich('mitTakt: die Antwort des inneren Holers kommt unverändert zurück', erste, { status: 200, text: 'u1' })
    jetzt = 1_000_200
    await holer('u2')
    jetzt = 1_000_700
    await holer('u3')
    jetzt = 1_001_199
    await holer('u4')
    jetzt = 1_001_700
    await holer('u5')
    gleich(
      'mitTakt: erster Abruf ohne Wartezeit; 200 ms nach dem letzten → 300 schlafen; genau am Mindestabstand → keine Wartezeit; eine Millisekunde zu früh → 1; weit danach → keine',
      ablauf,
      ['holen u1', 'schlafen 300', 'holen u2', 'holen u3', 'schlafen 1', 'holen u4', 'holen u5'],
    )
    // Der Takt gilt je Holer, nicht je Adresse oder Host: zwei Hosts nacheinander warten genauso.
    jetzt = 5_000
    const ablauf2: number[] = []
    const holerZwei = abruf.mitTakt(async () => ({ status: 200, text: '' }), 1000, async (ms) => void ablauf2.push(ms))
    await holerZwei('https://a.example.org/x')
    jetzt = 5_400
    await holerZwei('https://b.example.net/y')
    gleich('mitTakt: auch ein anderer Host wartet auf den Mindestabstand', ablauf2, [600])
  } finally {
    uhrZurueck()
  }
}

// ---------- offiziell-abruf: leseHost ----------
// Gemeinsame Bausteine der leseHost-Fälle (Fixture: eine Feed-Seite mit zwei Meldungen).
const jetzt = new Date('2026-12-09T10:00:00Z')
const seite = {
  host: 'news.example.org',
  url: 'https://news.example.org/feed.xml',
  muster: 'feed' as const,
  sprache: 'de',
}
const feed = (...zeilen: string[]) => `<rss><channel>${zeilen.join('')}</channel></rss>`
const meldungXml = (titel: string, tag: string) => `<item><title>${titel}</title><link>https://news.example.org/${titel}</link><pubDate>${tag}</pubDate></item>`
const gutesFeed = feed(meldungXml('alt', '2026-12-07'), meldungXml('neu', '2026-12-08'))
const hole = (antworten: Record<string, { status: number; text: string; retryAfter?: number }>, besucht: string[]) => async (url: string) => {
  besucht.push(url)
  return antworten[url] ?? { status: 404, text: '' }
}
const robotsUrl = 'https://news.example.org/robots.txt'
const schlaf = (ms: number[]) => async (n: number) => void ms.push(n)

async function pruefeLeseHostStand(): Promise<void> {
  // 1. Frischer Stand: robots.txt wird nicht geholt, ihr Tag bleibt.
  {
    const besucht: string[] = []
    const schlaefe: number[] = []
    const alt = { robots: '', robotsAm: '2026-12-08', fehler: 2 }
    const l = await abruf.leseHost(seite, alt, jetzt, hole({ [seite.url]: { status: 200, text: gutesFeed } }, besucht), schlaf(schlaefe))
    gleich('leseHost: frischer Stand → nur die Liste wird geholt', besucht, [seite.url])
    gleich(
      'leseHost: Meldungen neueste zuerst mit Titel, Tag und Adresse',
      l.eintraege,
      [
        { titel: 'neu', datum: '2026-12-08', url: 'https://news.example.org/neu' },
        { titel: 'alt', datum: '2026-12-07', url: 'https://news.example.org/alt' },
      ],
    )
    gleich('leseHost: Ausgang ok, Fehlerzähler zurück auf 0, Tag der Lesung heute, robots-Tag unverändert', [l.stand.ausgang, l.stand.fehler, l.stand.zuletztAm, l.stand.robotsAm], ['ok', 0, '2026-12-09', '2026-12-08'])
    gleich('leseHost: ohne Crawl-delay kein Schlaf', schlaefe, [])
  }
  // 2. Kein Stand: robots.txt fehlt (404 und 410) → Regeln leer, robots-Tag heute.
  for (const status of [404, 410]) {
    const besucht: string[] = []
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status, text: '' }, [seite.url]: { status: 200, text: gutesFeed } }, besucht), schlaf([]))
    gleich(`leseHost: robots.txt ${status} → erst robots.txt, dann die Liste`, besucht, [robotsUrl, seite.url])
    gleich(`leseHost: robots.txt ${status} → Stand merkt leere Regeln und den Tag`, [l.stand.robots, l.stand.robotsAm, l.stand.ausgang, l.eintraege.length], ['', '2026-12-09', 'ok', 2])
  }
}

async function pruefeLeseHostCrawl(): Promise<void> {
  // 3. Crawl-delay: geholte robots.txt → schlafen; Grenze 60 gilt noch, 61 nicht.
  {
    const schlaefe: number[] = []
    await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 200, text: 'User-agent: *\nCrawl-delay: 5\n' }, [seite.url]: { status: 200, text: gutesFeed } }, []), schlaf(schlaefe))
    gleich('leseHost: Crawl-delay 5 der frisch geholten robots.txt → 5000 ms schlafen', schlaefe, [5000])
  }
  {
    const schlaefe: number[] = []
    await abruf.leseHost({ ...seite, pause: 8 }, undefined, jetzt, hole({ [robotsUrl]: { status: 200, text: 'User-agent: *\nCrawl-delay: 5\n' }, [seite.url]: { status: 200, text: gutesFeed } }, []), schlaf(schlaefe))
    gleich('leseHost: Pause der Seite (8) größer als der Crawl-delay (5) → die größere gilt', schlaefe, [8000])
  }
  {
    const schlaefe: number[] = []
    await abruf.leseHost({ ...seite, pause: 3 }, undefined, jetzt, hole({ [robotsUrl]: { status: 200, text: 'User-agent: *\nCrawl-delay: 5\n' }, [seite.url]: { status: 200, text: gutesFeed } }, []), schlaf(schlaefe))
    gleich('leseHost: Pause der Seite (3) kleiner als der Crawl-delay (5) → der Crawl-delay gilt', schlaefe, [5000])
  }
  {
    const schlaefe: number[] = []
    const alt = { robots: 'User-agent: *\nCrawl-delay: 5\n', robotsAm: '2026-12-08' }
    await abruf.leseHost({ ...seite, pause: 8 }, alt, jetzt, hole({ [seite.url]: { status: 200, text: gutesFeed } }, []), schlaf(schlaefe))
    gleich('leseHost: robots.txt aus dem Stand (nicht neu geholt) → kein Schlaf', schlaefe, [])
  }
  {
    const schlaefe: number[] = []
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 200, text: 'User-agent: *\nCrawl-delay: 60\n' }, [seite.url]: { status: 200, text: gutesFeed } }, []), schlaf(schlaefe))
    gleich('leseHost: Crawl-delay genau 60 (Grenze) → wird abgewartet', [schlaefe, l.stand.ausgang], [[60000], 'ok'])
  }
  {
    const besucht: string[] = []
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 200, text: 'User-agent: *\nCrawl-delay: 61\n' }, [seite.url]: { status: 200, text: gutesFeed } }, besucht), schlaf([]))
    gleich('leseHost: Crawl-delay 61 (über der Grenze) → Host übersprungen, Liste nicht geholt', [besucht, l.eintraege, l.stand.ausgang], [[robotsUrl], [], 'robots'])
    gleich('leseHost: übersprungen = Fehlschlag 1 mit Pause bis morgen', [l.stand.fehler, l.stand.pauseBis], [1, '2026-12-10T10:00:00Z'])
  }
  // 4. robots.txt verbietet den Pfad.
  {
    const besucht: string[] = []
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 200, text: 'User-agent: *\nDisallow: /feed\n' }, [seite.url]: { status: 200, text: gutesFeed } }, besucht), schlaf([]))
    gleich('leseHost: Disallow auf den Pfad → Ausgang robots, Liste nicht geholt', [l.stand.ausgang, besucht], ['robots', [robotsUrl]])
  }
  {
    const besucht: string[] = []
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 200, text: 'User-agent: *\nDisallow: /privat\n' }, [seite.url]: { status: 200, text: gutesFeed } }, besucht), schlaf([]))
    gleich('leseHost: Disallow auf einen anderen Pfad → erlaubt', [l.stand.ausgang, besucht.length], ['ok', 2])
  }
}

async function pruefeLeseHostRobots(): Promise<void> {
  // 5. robots.txt nicht lesbar: Stand des Hosts, nie ein Abbruch.
  {
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 403, text: '' } }, []), schlaf([]))
    gleich('leseHost: robots.txt 403 → gesperrt, Status 403, Pause 1 Stunde (Mindestmaß)', [l.eintraege, l.stand.ausgang, l.stand.status, l.stand.pauseBis], [[], 'gesperrt', 403, '2026-12-09T11:00:00Z'])
    pruefe('leseHost: nicht lesbare robots.txt hinterlässt keine robots-Angabe im Stand', l.stand.robots === undefined && l.stand.robotsAm === undefined, l.stand)
  }
  {
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 429, text: '', retryAfter: 7200 } }, []), schlaf([]))
    gleich('leseHost: robots.txt 429 mit Retry-After 7200 → gesperrt, Pause 2 Stunden', [l.stand.ausgang, l.stand.pauseBis], ['gesperrt', '2026-12-09T12:00:00Z'])
  }
  {
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 401, text: '' } }, []), schlaf([]))
    gleich('leseHost: robots.txt 401 → gesperrt', l.stand.ausgang, 'gesperrt')
  }
  {
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 500, text: '' } }, []), schlaf([]))
    gleich('leseHost: robots.txt 500 → Fehler 1, noch keine Pause', [l.stand.ausgang, l.stand.status, l.stand.fehler, l.stand.pauseBis], ['fehler', 500, 1, undefined])
  }
  {
    const l = await abruf.leseHost(seite, undefined, jetzt, hole({ [robotsUrl]: { status: 0, text: '' } }, []), schlaf([]))
    gleich('leseHost: robots.txt nicht erreichbar (Status 0) → Fehler', l.stand.ausgang, 'fehler')
  }
}

async function pruefeLeseHostListe(): Promise<void> {
  // 6. Die Liste selbst.
  {
    const frisch = { robots: '', robotsAm: '2026-12-09' }
    const liste = (status: number, text = '', retryAfter?: number) => hole({ [seite.url]: { status, text, retryAfter } }, [])
    const l200leer = await abruf.leseHost(seite, frisch, jetzt, liste(200, feed()), schlaf([]))
    gleich('leseHost: 200 ohne lesbare Meldung → Ausgang leer, kein Fehlschlag', [l200leer.eintraege, l200leer.stand.ausgang, l200leer.stand.fehler], [[], 'leer', 0])
    for (const status of [403, 429, 503]) {
      const l = await abruf.leseHost(seite, frisch, jetzt, liste(status), schlaf([]))
      gleich(`leseHost: Liste ${status} → gesperrt mit Status`, [l.stand.ausgang, l.stand.status], ['gesperrt', status])
    }
    for (const status of [404, 500, 0]) {
      const l = await abruf.leseHost(seite, frisch, jetzt, liste(status), schlaf([]))
      gleich(`leseHost: Liste ${status} → Fehler 1 ohne Pause`, [l.stand.ausgang, l.stand.status, l.stand.fehler, l.stand.pauseBis], ['fehler', status, 1, undefined])
    }
    const l429 = await abruf.leseHost(seite, frisch, jetzt, liste(429, '', 10_000), schlaf([]))
    gleich('leseHost: Liste 429 mit Retry-After 10000 → Pause 10000 s', l429.stand.pauseBis, '2026-12-09T12:46:40Z')
    const dritter = await abruf.leseHost(seite, { ...frisch, fehler: 2 }, jetzt, liste(500), schlaf([]))
    gleich('leseHost: dritter Fehler in Folge → Pause bis morgen', [dritter.stand.fehler, dritter.stand.pauseBis], [3, '2026-12-10T10:00:00Z'])
    const zweiter = await abruf.leseHost(seite, { ...frisch, fehler: 1 }, jetzt, liste(500), schlaf([]))
    gleich('leseHost: zweiter Fehler in Folge → noch keine Pause', [zweiter.stand.fehler, zweiter.stand.pauseBis], [2, undefined])
  }
}

// ---------- crunchyroll-zugang: beschaffeZugang ----------
const ZUGANG_SCHLUESSEL = ['CR_ZUGANG', 'LAUF_TOKEN', 'LAUF_WORKER'] as const
async function mitZugangUmgebung<T>(werte: Partial<Record<(typeof ZUGANG_SCHLUESSEL)[number], string>>, lauf: () => Promise<T>): Promise<T> {
  const alt = Object.fromEntries(ZUGANG_SCHLUESSEL.map((k) => [k, process.env[k]]))
  for (const k of ZUGANG_SCHLUESSEL) {
    if (werte[k] === undefined) delete process.env[k]
    else process.env[k] = werte[k]
  }
  try {
    return await lauf()
  } finally {
    for (const k of ZUGANG_SCHLUESSEL) {
      if (alt[k] === undefined) delete process.env[k]
      else process.env[k] = alt[k]
    }
  }
}
const paket = (bis: string) => ({
  land: 'DE',
  bucket: '/DE/M2/-',
  policy: 'wegwerf-policy',
  signature: 'wegwerf-signatur',
  key_pair_id: 'wegwerf-key',
  gueltig_bis: bis,
})
async function pruefeBeschaffeZugang(): Promise<void> {
  const spaeter = '2999-01-01T00:00:00Z'
  const frueher = '2000-01-01T00:00:00Z'
  const keinNetz = async () => json({}, 500)
  // Umgebung gilt und hat Vorrang vor dem Worker.
  await mitFetch(keinNetz, (anfragen) =>
    mitZugangUmgebung({ CR_ZUGANG: JSON.stringify(paket(spaeter)), LAUF_TOKEN: 'tok' }, async () => {
      const z = await beschaffeZugang()
      gleich('beschaffeZugang: gültiges Paket in der Umgebung → genau dieses', z, paket(spaeter))
      gleich('beschaffeZugang: Umgebung hat Vorrang → der Worker wird nicht gefragt', anfragen.length, 0)
    }),
  )
  // Weder Paket noch Token.
  await mitFetch(keinNetz, (anfragen) =>
    mitZugangUmgebung({}, async () => {
      const e = await wirft(() => beschaffeZugang())
      pruefe('beschaffeZugang: ohne Paket und Token → ZugangspaketFehlt', e instanceof ZugangspaketFehlt, meldung(e))
      pruefe('beschaffeZugang: Meldung nennt den Grund und den fehlenden LAUF_TOKEN', meldung(e).startsWith('Kein Zugangspaket in CR_ZUGANG') && meldung(e).endsWith('Und ohne LAUF_TOKEN ist auch der Worker nicht zu fragen.'), meldung(e))
      gleich('beschaffeZugang: ohne Token kein Netzabruf', anfragen.length, 0)
    }),
  )
  // Abgelaufenes Paket in der Umgebung + Worker mit „gilt_bis".
  const vomWorker = { ...paket('x'), gilt_bis: spaeter, gueltig_bis: undefined }
  await mitFetch(async () => json(vomWorker), (anfragen) =>
    mitZugangUmgebung({ CR_ZUGANG: JSON.stringify(paket(frueher)), LAUF_TOKEN: 'tok', LAUF_WORKER: 'https://worker.invalid' }, async () => {
      const z = await beschaffeZugang()
      gleich('beschaffeZugang: Worker nennt „gilt_bis" → wird zu „gueltig_bis" des Pakets', [z.gueltig_bis, z.bucket, z.land], [spaeter, '/DE/M2/-', 'DE'])
      gleich('beschaffeZugang: Anfrage an LAUF_WORKER/cr-zugang mit Bearer-Token', [anfragen.length, anfragen[0]!.url, (anfragen[0]!.init?.headers as Record<string, string>).Authorization], [1, 'https://worker.invalid/cr-zugang', 'Bearer tok'])
    }),
  )
  // Ohne LAUF_WORKER gilt der Standard-Worker; „gueltig_bis" im Worker-Paket genügt.
  await mitFetch(async () => json(paket(spaeter)), (anfragen) =>
    mitZugangUmgebung({ LAUF_TOKEN: 'tok2' }, async () => {
      const z = await beschaffeZugang()
      gleich('beschaffeZugang: Worker-Paket mit „gueltig_bis" wird übernommen', z.gueltig_bis, spaeter)
      gleich('beschaffeZugang: ohne LAUF_WORKER die Standardadresse des Workers', anfragen[0]!.url, 'https://newsletter.animekalender.workers.dev/cr-zugang')
      gleich('beschaffeZugang: das Token kommt aus LAUF_TOKEN', (anfragen[0]!.init?.headers as Record<string, string>).Authorization, 'Bearer tok2')
    }),
  )
  // Der Worker hat selbst ein abgelaufenes Paket.
  await mitFetch(async () => json({ ...paket('x'), gilt_bis: frueher }), () =>
    mitZugangUmgebung({ LAUF_TOKEN: 'tok' }, async () => {
      const e = await wirft(() => beschaffeZugang())
      pruefe('beschaffeZugang: Worker liefert ein abgelaufenes Paket → ZugangspaketFehlt „abgelaufen"', e instanceof ZugangspaketFehlt && meldung(e).startsWith('Zugangspaket abgelaufen (galt bis 2000-01-01T00:00:00Z)'), meldung(e))
    }),
  )
  // HTTP 410: abgelaufen im Worker, eigene Meldung ohne den Umgebungsgrund.
  await mitFetch(async () => json({}, 410), () =>
    mitZugangUmgebung({ LAUF_TOKEN: 'tok' }, async () => {
      const e = await wirft(() => beschaffeZugang())
      pruefe('beschaffeZugang: Worker 410 → „Paket im Worker ist abgelaufen"', e instanceof ZugangspaketFehlt && meldung(e).startsWith('Das Paket im Worker ist abgelaufen.'), meldung(e))
    }),
  )
  // Anderer HTTP-Fehler.
  await mitFetch(async () => json({}, 500), () =>
    mitZugangUmgebung({ LAUF_TOKEN: 'tok' }, async () => {
      const e = await wirft(() => beschaffeZugang())
      pruefe('beschaffeZugang: Worker 500 → Meldung nennt „HTTP 500" nach dem Grund', e instanceof ZugangspaketFehlt && meldung(e).startsWith('Kein Zugangspaket in CR_ZUGANG') && meldung(e).endsWith('Der Worker antwortet mit HTTP 500.'), meldung(e))
    }),
  )
  // Worker nicht erreichbar; zusätzlich kaputtes JSON in der Umgebung als Grund.
  await mitFetch(
    async () => {
      throw new Error('boom')
    },
    () =>
      mitZugangUmgebung({ CR_ZUGANG: 'kein json', LAUF_TOKEN: 'tok' }, async () => {
        const e = await wirft(() => beschaffeZugang())
        pruefe('beschaffeZugang: Netzfehler → „Worker ist nicht erreichbar: boom" nach dem Umgebungsgrund', e instanceof ZugangspaketFehlt && meldung(e).startsWith('CR_ZUGANG ist kein JSON') && meldung(e).endsWith('Der Worker ist nicht erreichbar: boom'), meldung(e))
      }),
  )
}

// ---------- folgenzahl-belegt: hebeFolgenzahlAnnahmeAuf ----------
function tag(nr: number): string {
  return new Date(Date.UTC(2026, 6, nr)).toISOString().slice(0, 10)
}
function beobachtet(anzahl: number): Record<string, string> {
  return Object.fromEntries(Array.from({ length: anzahl }, (_, i) => [String(i + 1), tag(i + 1)]))
}
const release = (slug: string, titleId: number, platform: string, schedule: Record<string, unknown>) => ({ slug, titleId, platform, schedule }) as unknown as Release
async function pruefeHebeFolgenzahlAnnahmeAuf(): Promise<void> {
  const quelle24 = release('quelle-24', 900001, 'crunchyroll', { episodeCount: 24, firstEpisodeNumber: 1, observed: beobachtet(24), lastEpisodeDate: tag(24) })
  const passt = release('annahme-passt', 900001, 'netflix', {
    episodeCount: 16,
    firstEpisodeNumber: 9,
    episodeCountAssumed: true,
    episodeCountNurGesichtet: true,
    episodeCountSource: 'netflix',
  })
  const weicht = release('annahme-weicht', 900001, 'prime', { episodeCount: 12, firstEpisodeNumber: 1, episodeCountAssumed: true, episodeCountSource: 'prime' })
  const quelle12 = release('quelle-12', 900002, 'adn', { episodeCount: 12, firstEpisodeNumber: 1, observed: beobachtet(12), lastEpisodeDate: tag(12) })
  const passt2 = release('annahme-passt-zwei', 900002, 'disney', { episodeCount: 12, firstEpisodeNumber: 1, episodeCountAssumed: true })
  const ohneQuelle = release('annahme-allein', 900003, 'netflix', { episodeCount: 10, firstEpisodeNumber: 1, episodeCountAssumed: true })
  const joynQuelle = release('quelle-joyn', 900004, 'joyn', { episodeCount: 12, firstEpisodeNumber: 1, observed: beobachtet(12), lastEpisodeDate: tag(12) })
  const joynAnnahme = release('annahme-nach-joyn', 900004, 'netflix', { episodeCount: 12, firstEpisodeNumber: 1, episodeCountAssumed: true })
  const unberuehrt = release('ohne-annahme', 900005, 'netflix', { episodeCount: 5, firstEpisodeNumber: 1 })
  const alle = [quelle24, passt, weicht, quelle12, passt2, ohneQuelle, joynQuelle, joynAnnahme, unberuehrt]
  const lauf1 = await mitKonsole(() => hebeFolgenzahlAnnahmeAuf(alle))
  gleich('hebeFolgenzahlAnnahmeAuf: gibt nichts zurück (verändert die Releases)', lauf1.wert, undefined)
  gleich(
    'hebeFolgenzahlAnnahmeAuf: Protokoll — aufgehoben mit Zahl und Quelle (Folgen 9 bis 24 passen zu 24), je zweites Glied auch bei Titel 900002',
    lauf1.log,
    ['Folgenzahl "annahme-passt": ≈ aufgehoben, 24 Folgen belegt durch "quelle-24"', 'Folgenzahl "annahme-passt-zwei": ≈ aufgehoben, 12 Folgen belegt durch "quelle-12"'],
  )
  gleich(
    'hebeFolgenzahlAnnahmeAuf: Warnung bei abweichendem Ende (12 statt 24), nichts für Titel ohne Quelle oder mit Joyn-Quelle',
    lauf1.warn,
    ['Folgenzahl "annahme-weicht": "quelle-24" belegt 24 Folgen, die Folgen dieses Releases enden anderswo — ≈ bleibt'],
  )
  gleich(
    'hebeFolgenzahlAnnahmeAuf: bei passender Quelle fallen Annahme, Nur-gesichtet-Marke und Herkunft weg, die Zahl bleibt',
    (passt as unknown as { schedule: unknown }).schedule,
    { episodeCount: 16, firstEpisodeNumber: 9 },
  )
  gleich('hebeFolgenzahlAnnahmeAuf: abweichender Release behält Annahme und Herkunft', (weicht as unknown as { schedule: unknown }).schedule, {
    episodeCount: 12,
    firstEpisodeNumber: 1,
    episodeCountAssumed: true,
    episodeCountSource: 'prime',
  })
  gleich('hebeFolgenzahlAnnahmeAuf: Release ohne belegte Zahl im Titel behält die Annahme', (ohneQuelle as unknown as { schedule: { episodeCountAssumed?: boolean } }).schedule.episodeCountAssumed, true)
  gleich('hebeFolgenzahlAnnahmeAuf: Joyn belegt nichts (Tage sind abgeleitet) → Annahme bleibt', (joynAnnahme as unknown as { schedule: { episodeCountAssumed?: boolean } }).schedule.episodeCountAssumed, true)
  gleich('hebeFolgenzahlAnnahmeAuf: Release ohne Annahme bleibt unverändert', (unberuehrt as unknown as { schedule: unknown }).schedule, { episodeCount: 5, firstEpisodeNumber: 1 })
  const lauf2 = await mitKonsole(() => hebeFolgenzahlAnnahmeAuf(alle))
  gleich('hebeFolgenzahlAnnahmeAuf: zweiter Lauf → nichts mehr aufzuheben, nur die Abweichung wird wieder gewarnt', [lauf2.log, lauf2.warn.length], [[], 1])
  const leer = await mitKonsole(() => hebeFolgenzahlAnnahmeAuf([]))
  gleich('hebeFolgenzahlAnnahmeAuf: keine Releases → keine Ausgabe', [leer.log, leer.warn], [[], []])
}

// ---------- rtlplus-folgen: folgeAusSeite ----------
function pruefeFolgeAusSeite(): void {
  const seite = (episode: string, staffel: string) =>
    `<script type="application/ld+json">{"@context":"https://schema.org","@type":"TVEpisode","name":"Titel","episodeNumber":${episode},"partOfSeason":{"@type":"TVSeason","seasonNumber":${staffel}}}</script>`
  gleich('folgeAusSeite: Staffel 3, Folge 15 aus der schema.org-Angabe', folgeAusSeite(seite('15', '3')), { staffel: 3, folge: 15 })
  gleich('folgeAusSeite: zweistellige Nummern', folgeAusSeite(seite('51', '12')), { staffel: 12, folge: 51 })
  gleich('folgeAusSeite: Zahlen werden Zahlen, keine Zeichenketten', typeof folgeAusSeite(seite('7', '2'))!.folge, 'number')
  gleich(
    'folgeAusSeite: Umbrüche zwischen TVEpisode und episodeNumber stören nicht',
    folgeAusSeite('{"@type":"TVEpisode",\n"name":"X",\n"episodeNumber":4,"partOfSeason":{"@type":"TVSeason","seasonNumber":1}}'),
    { staffel: 1, folge: 4 },
  )
  gleich(
    'folgeAusSeite: zwei Folgen auf der Seite → die erste zählt',
    folgeAusSeite('{"@type":"TVEpisode","episodeNumber":2,"partOfSeason":{"@type":"TVSeason","seasonNumber":1}},{"@type":"TVEpisode","episodeNumber":9,"partOfSeason":{"@type":"TVSeason","seasonNumber":5}}'),
    { staffel: 1, folge: 2 },
  )
  gleich('folgeAusSeite: ohne Staffelangabe → undefined', folgeAusSeite('{"@type":"TVEpisode","episodeNumber":4}'), undefined)
  gleich('folgeAusSeite: ohne Folgennummer → undefined', folgeAusSeite('{"@type":"TVEpisode","partOfSeason":{"@type":"TVSeason","seasonNumber":1}}'), undefined)
  gleich('folgeAusSeite: Nummer ohne TVEpisode (etwa ein Film) → undefined', folgeAusSeite('{"@type":"Movie","episodeNumber":4,"partOfSeason":{"@type":"TVSeason","seasonNumber":1}}'), undefined)
  gleich('folgeAusSeite: Staffel nicht als TVSeason ausgezeichnet → undefined', folgeAusSeite('{"@type":"TVEpisode","episodeNumber":4,"partOfSeason":{"@type":"Thing","seasonNumber":1}}'), undefined)
  gleich('folgeAusSeite: leere Seite → undefined', folgeAusSeite(''), undefined)
}

try {
  await pruefeMediaById()
  await pruefeMediaByIds()
  await pruefeMediaByMalIds()
  await pruefeSearchMedia()
  await pruefeGermanVoicesFor()
  await pruefeNetzHoler()
  pruefeCacheDatei()
  await pruefeNurCache()
  await pruefeMitTakt()
  await pruefeLeseHostStand()
  await pruefeLeseHostCrawl()
  await pruefeLeseHostRobots()
  await pruefeLeseHostListe()
  await pruefeBeschaffeZugang()
  await pruefeHebeFolgenzahlAnnahmeAuf()
  pruefeFolgeAusSeite()
} finally {
  globalThis.fetch = echtesFetch
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-ae: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-ae: alle Prüfungen bestanden')
