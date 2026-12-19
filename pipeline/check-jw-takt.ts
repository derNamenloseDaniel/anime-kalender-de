/**
 * Zusicherung: Der JustWatch-Takt schafft einen Umlauf unter `ABRUF_ALTER_TAGE`, auch bei wachsendem Bestand (19.12.2026: 3.977 Befunde bei 1.200 je Woche
 * = Umlauf über 23 Tage, 639 Befunde über der Gültigkeit von 28 Tagen). Gerechnet wird aus dem echten Bestand (`data/justwatch-audio.json`) und den
 * echten Aufrufen: Wochenlauf (`--limit N` oder `--limit auto --budget M`) in refresh-weekly.yml, Nachlese (`data:justwatch-nachlese`) in package.json.
 * Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import yaml from 'js-yaml'
import { ROOT } from './lib/util.ts'
import { ABRUF_ALTER_TAGE } from './lib/jw-vertrauen.ts'
import { limitNachBudget, umlaufTage, WOCHEN_BUDGET_MINUTEN } from './lib/jw-takt.ts'

/** Spielraum für Wachstum: der Takt muss auch einen um so viel größeren Bestand noch in `ABRUF_ALTER_TAGE` umlaufen. */
const WACHSTUM = 1.25

/** Abrufe je Wochenlauf aus dem Befehlstext (`--limit N`, oder `--limit auto` mit `--budget M`, sonst Vorgabe); null, wenn kein Aufruf. */
export function wochenAbrufe(befehl: string): number | null {
  const t = befehl.trim().split(/\s+/)
  if (!t.includes('data:justwatch')) return null
  const i = t.indexOf('--limit')
  if (i < 0) return 40
  if (t[i + 1] === 'auto') {
    const b = t.indexOf('--budget')
    return limitNachBudget(Number.POSITIVE_INFINITY, b >= 0 ? Number(t[b + 1]) : WOCHEN_BUDGET_MINUTEN)
  }
  return Number(t[i + 1])
}

/** Abrufe je Tag aus dem Skripttext von `data:justwatch-nachlese` (`--limit N`), 0 ohne Skript. */
export function tagesAbrufe(skript: string | undefined): number {
  const m = /--limit\s+(\d+)/.exec(skript ?? '')
  return m ? Number(m[1]) : 0
}

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${JSON.stringify(info)}`)
}

/* Rechenregel. */
pruefe('3977 bei 1200 je Woche: Umlauf 23,2 Tage (der alte Stand)', Math.abs(umlaufTage(3977, 1200) - 23.2) < 0.1, umlaufTage(3977, 1200))
pruefe('Budget 40 min bei 1,3 s: 1846 Titel', limitNachBudget(Number.POSITIVE_INFINITY, 40) === 1846, limitNachBudget(Number.POSITIVE_INFINITY, 40))
pruefe('Limit nie über den fälligen Titeln', limitNachBudget(300, 40) === 300)
pruefe('Limit nie unter 0', limitNachBudget(-5, 40) === 0)
pruefe('Nachlese zählt an sechs Tagen', umlaufTage(1200, 0, 100) === 14, umlaufTage(1200, 0, 100))
pruefe('Aufruf mit festem Limit', wochenAbrufe('npm run data:justwatch -- --limit 1200') === 1200)
pruefe('Aufruf mit auto und Budget', wochenAbrufe('npm run data:justwatch -- --limit auto --budget 40') === 1846)
pruefe('fremder Aufruf zählt nicht', wochenAbrufe('npm run data:justwatch-frisch') === null)


type Workflow = { jobs: Record<string, { steps?: { run?: string }[] }> }

/** Fehlertexte für einen Stand (Bestand, Wochen-Workflow, Tages-Workflow, Nachlese-Skript aus package.json); leer = Umlauf unter `ABRUF_ALTER_TAGE`, auch bei Wachstum. */
export function taktFehler(bestand: number, woche: Workflow, tag: Workflow, nachleseSkript: string | undefined): string[] {
  const f: string[] = []
  const aufrufe = Object.values(woche.jobs).flatMap((j) => (j.steps ?? []).map((s) => wochenAbrufe(s.run ?? '')).filter((n): n is number => n !== null))
  if (aufrufe.length !== 1) f.push(`der Wochenlauf ruft data:justwatch ${aufrufe.length}-mal auf statt einmal`)
  /* Die Nachlese zählt nur, wenn der Tageslauf sie wirklich aufruft (ein Skript in package.json allein holt nichts). */
  const nachleseGerufen = Object.values(tag.jobs).some((j) => (j.steps ?? []).some((s) => /npm run data:justwatch-nachlese(?![\w-])/.test(s.run ?? '')))
  const jeTag = nachleseGerufen ? tagesAbrufe(nachleseSkript) : 0
  const jeWoche = aufrufe[0] ?? 0
  const umlauf = umlaufTage(bestand, jeWoche, jeTag)
  const umlaufWachstum = umlaufTage(Math.ceil(bestand * WACHSTUM), jeWoche, jeTag)
  if (!(umlauf <= ABRUF_ALTER_TAGE)) f.push(`Umlauf ${umlauf.toFixed(1)} Tage bei Bestand ${bestand} (je Woche ${jeWoche}, Nachlese ${jeTag}) liegt über ${ABRUF_ALTER_TAGE}`)
  if (!(umlaufWachstum <= ABRUF_ALTER_TAGE)) f.push(`Umlauf ${umlaufWachstum.toFixed(1)} Tage bei ${WACHSTUM}-fachem Bestand liegt über ${ABRUF_ALTER_TAGE}`)
  return f
}

/* Fixtures: der alte Stand vom 19.12.2026 muss rot sein, der neue grün, und jede Verdrahtungslücke einzeln rot. */
const schritt = (run: string): Workflow => ({ jobs: { tmdb: { steps: [{ run }] } } })
const wocheAlt = schritt('bash tools/schritt.sh --zeit 35m "JW" -- npm run data:justwatch -- --limit 1200')
const wocheNeu = schritt('bash tools/schritt.sh --zeit 45m "JW" -- npm run data:justwatch -- --limit auto --budget 40')
const tagMit = schritt('bash tools/schritt.sh --zeit 10m "JW" -- npm run data:justwatch-nachlese')
const tagOhne = schritt('bash tools/schritt.sh --zeit 10m "JW" -- npm run data:justwatch-frisch')
const nachlese = 'tsx pipeline/fetch-justwatch-audio.ts --limit 150'
pruefe('Fixture alter Stand (1200, keine Nachlese, 3977) ist rot', taktFehler(3977, wocheAlt, tagOhne, undefined).length === 2, taktFehler(3977, wocheAlt, tagOhne, undefined))
pruefe('Fixture neuer Stand (auto 40, Nachlese 150, 3977) ist grün', taktFehler(3977, wocheNeu, tagMit, nachlese).length === 0, taktFehler(3977, wocheNeu, tagMit, nachlese))
pruefe('Fixture: Nachlese im Skript, aber nicht im Tageslauf aufgerufen, ist rot', taktFehler(7000, wocheNeu, tagOhne, nachlese).length > 0)
pruefe('Fixture: fester Wert 1200 trotz Nachlese ist bei 7000 Titeln rot', taktFehler(7000, wocheAlt, tagMit, nachlese).length > 0)
pruefe('Fixture: Bestand wächst über die Tragfähigkeit → rot', taktFehler(9000, wocheNeu, tagMit, nachlese).length > 0)
pruefe('Fixture: zwei Wochenaufrufe sind ein Fehler', taktFehler(3977, { jobs: { a: { steps: [{ run: 'npm run data:justwatch -- --limit auto' }, { run: 'npm run data:justwatch -- --limit 5' }] } } }, tagMit, nachlese).length > 0)

/* Echter Stand. */
const bestand = Object.keys(JSON.parse(readFileSync(join(ROOT, 'data', 'justwatch-audio.json'), 'utf8'))).length
const paket = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
const lade = (datei: string) => yaml.load(readFileSync(join(ROOT, '.github', 'workflows', datei), 'utf8')) as Workflow
const echt = taktFehler(bestand, lade('refresh-weekly.yml'), lade('refresh-data.yml'), paket.scripts['data:justwatch-nachlese'])
for (const f of echt) pruefe(f, false)

console.log(`JustWatch-Takt: Bestand ${bestand}, Umlauf nach Rechnung ${umlaufTage(bestand, 1846, 150).toFixed(1)} Tage (Grenze ${ABRUF_ALTER_TAGE}); FEHLER: ${fehler}`)
process.exit(fehler ? 1 : 0)
