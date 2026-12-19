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

/* Echter Stand. */
const bestand = Object.keys(JSON.parse(readFileSync(join(ROOT, 'data', 'justwatch-audio.json'), 'utf8'))).length
const paket = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
const wf = yaml.load(readFileSync(join(ROOT, '.github', 'workflows', 'refresh-weekly.yml'), 'utf8')) as { jobs: Record<string, { steps?: { run?: string }[] }> }
const woche = Object.values(wf.jobs).flatMap((j) => (j.steps ?? []).map((s) => wochenAbrufe(s.run ?? '')).filter((n): n is number => n !== null))
pruefe('der Wochenlauf ruft data:justwatch genau einmal auf', woche.length === 1, woche)
const jeWoche = woche[0] ?? 0
const jeTag = tagesAbrufe(paket.scripts['data:justwatch-nachlese'])
const umlauf = umlaufTage(bestand, jeWoche, jeTag)
const umlaufWachstum = umlaufTage(Math.ceil(bestand * WACHSTUM), jeWoche, jeTag)
pruefe(`Umlauf bei Bestand ${bestand} liegt unter ${ABRUF_ALTER_TAGE} Tagen`, umlauf <= ABRUF_ALTER_TAGE, { umlauf, jeWoche, jeTag })
pruefe(`Umlauf bei ${WACHSTUM}-fachem Bestand liegt unter ${ABRUF_ALTER_TAGE} Tagen`, umlaufWachstum <= ABRUF_ALTER_TAGE, { umlaufWachstum, jeWoche, jeTag })

console.log(`JustWatch-Takt: Bestand ${bestand}, je Woche ${jeWoche}, Nachlese ${jeTag} je Tag → Umlauf ${umlauf.toFixed(1)} Tage (Grenze ${ABRUF_ALTER_TAGE}); FEHLER: ${fehler}`)
process.exit(fehler ? 1 : 0)
