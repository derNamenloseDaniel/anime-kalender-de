/**
 * **Gezielte RTL+-Suche für Termine ohne Adresse** (17.12.2026, Heidi und Wickie). Läuft täglich direkt nach Anime2You
 * (`refresh-data.yml`): Ein neuer RTL+-Termin ohne Adresse wartet nicht mehr auf den wöchentlichen Tiefendurchlauf über alle Teilkarten.
 * Gelesen werden nur die neuesten Teilkarten der Programm-Sitemap (`robots.txt`: `Allow: /`) und nur die Seiten, deren Slug mit dem
 * Titel beginnt; jede Seite muss gegen den Titel bestehen (`pipeline/lib/rtlplus-gezielt.ts`). Ohne offenen Titel kein einziger Abruf.
 *
 * Schreibt bestandene Funde mit `beleg` nach `data/rtlplus-katalog.json`; der Bau füllt damit den leeren RTL+-Weg (`13-1`).
 *
 * Aufruf: npx tsx pipeline/fetch-rtlplus-gezielt.ts [--karten N] [--pause MS]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import yaml from 'js-yaml'
import { todayIso } from '../shared/time.ts'
import { gezielteSuche, offeneTitel, type SuchAblauf, type TitelZeile } from './lib/rtlplus-gezielt.ts'

const KENNUNG = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127 Safari/537.36'

/** RTL+-Zeilen einer Handliste ohne bzw. mit Adresse. */
const rtlKennungen = (zeilen: Record<string, unknown>[], mitAdresse: boolean) =>
  new Set(zeilen.filter((z) => z.platform === 'rtlplus' && Boolean(z.url) === mitAdresse).map((z) => Number(z.anilistId)))

/**
 * Der ganze Lauf über den Dateien unter `wurzel`; Abruf, Pause und Meldungen kommen von außen (`check-rtlplus-gezielt-lauf.ts` legt eine
 * Kulisse an und liefert die Sitemap selbst). Gibt den Exit-Code zurück.
 */
export async function rtlplusGezieltLauf(wurzel: string, a: Omit<SuchAblauf, 'maxSeiten'>): Promise<number> {
  const lies = <T>(pfad: string, vorgabe: T): T => (existsSync(resolve(wurzel, pfad)) ? (JSON.parse(readFileSync(resolve(wurzel, pfad), 'utf8')) as T) : vorgabe)
  const liesYaml = (pfad: string): Record<string, unknown>[] => {
    const roh = existsSync(resolve(wurzel, pfad)) ? yaml.load(readFileSync(resolve(wurzel, pfad), 'utf8')) : []
    return Array.isArray(roh) ? (roh as Record<string, unknown>[]) : []
  }
  const katalogPfad = 'data/rtlplus-katalog.json'
  const katalog = lies<Record<string, Record<string, unknown>>>(katalogPfad, {})
  const geprueft = new Set(Object.entries(katalog).filter(([k, e]) => !k.startsWith('_') && typeof e.beleg === 'string').map(([k]) => Number(k)))
  const handbelege = liesYaml('data/dub-confirmed.yaml')
  /* Ein Handbeleg „nein“ (`available: false`, `dub: false`) ist ein Urteil über RTL+, keine Lücke: die Suche darf es nicht überstimmen
     (Demon Slayer Mugen Train 112151: „Seite zeigt nicht diesen Titel“, Prüfer-Befund an #7134). */
  const verneint = handbelege.filter((z) => z.platform === 'rtlplus' && (z.available === false || z.dub === false)).map((z) => Number(z.anilistId))
  const abgedeckt = new Set([...geprueft, ...rtlKennungen(liesYaml('data/verweise-von-hand.yaml'), true), ...verneint])
  const tmdb = lies<Record<string, { folgen?: { titel?: string }[] }>>('data/tmdb-folgen.json', {})
  const wiki = lies<{ titel?: Record<string, { folgen?: { dt?: string }[] }> }>('data/wikipedia-folgen.json', {}).titel ?? {}
  const folgenVon = (id: number) =>
    [...(tmdb[String(id)]?.folgen ?? []).map((f) => f.titel), ...(wiki[String(id)]?.folgen ?? []).map((f) => f.dt)].filter((f): f is string => Boolean(f))
  const offen = offeneTitel(lies<TitelZeile[]>('public/data/titles.json', []), rtlKennungen(handbelege, false), abgedeckt, folgenVon)
  if (!offen.length) {
    a.melde('[rtlplus-gezielt] kein RTL+-Titel ohne Adresse offen — kein Abruf')
    return 0
  }
  a.melde(`[rtlplus-gezielt] ${offen.length} offen: ${offen.map((t) => `${t.namen[0]} (${t.id})`).join(', ')}`)
  const funde = await gezielteSuche(offen, { ...a, maxSeiten: 5 })
  if (!funde.size) return 0
  /* Ein Fund ersetzt einen ungeprüften Eintrag desselben Titels (Wickie: p_5062, die CGI-Neuauflage). */
  for (const [id, fund] of funde) katalog[String(id)] = fund
  writeFileSync(resolve(wurzel, katalogPfad), `${JSON.stringify(katalog, null, 2)}\n`, 'utf8')
  a.melde(`[rtlplus-gezielt] ${funde.size} von ${offen.length} offenen Titeln zugeordnet → ${katalogPfad}`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2)
  const zahl = (name: string, vorgabe: number) => {
    const i = args.indexOf(name)
    return i >= 0 && args[i + 1] ? Number(args[i + 1]) : vorgabe
  }
  const pauseMs = zahl('--pause', 400)
  process.exit(
    await rtlplusGezieltLauf(process.env.AK_ROOT ?? resolve(import.meta.dirname, '..'), {
      hole: async (url) => {
        const antwort = await fetch(url, { headers: { 'User-Agent': KENNUNG } })
        if (!antwort.ok) throw new Error(`HTTP ${antwort.status} für ${url}`)
        return antwort.text()
      },
      pause: () => new Promise((r) => setTimeout(r, pauseMs)),
      melde: (z) => console.log(z),
      heute: todayIso(),
      maxKarten: zahl('--karten', 40),
    }),
  )
}
