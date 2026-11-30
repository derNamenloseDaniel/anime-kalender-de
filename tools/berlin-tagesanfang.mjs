/**
 * Druckt den heutigen Tagesanfang in Europe/Berlin als ISO-Zeit mit Offset (`2026-11-30T00:00:00+01:00`), für `created:>=` der GitHub-Suche.
 * Mit Node statt `TZ=Europe/Berlin date`: Git Bash unter Windows hat keine zoneinfo und lieferte still UTC.
 */
import { pathToFileURL } from 'node:url'

export function berlinTagesanfang(jetzt = new Date()) {
  const teil = (opt) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', ...opt }).format(jetzt)
  const tag = teil({ year: 'numeric', month: '2-digit', day: '2-digit' })
  // Der Offset gilt um Mitternacht, nicht jetzt (an Umstelltagen verschieden): zur Mitternacht dieses Tages in UTC-Näherung messen.
  const mitternacht = new Date(`${tag}T00:00:00Z`)
  const roh = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', timeZoneName: 'longOffset' }).formatToParts(new Date(mitternacht.getTime() - 2 * 3600e3)).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
  const offset = roh === 'GMT' ? '+00:00' : roh.replace('GMT', '')
  return `${tag}T00:00:00${offset}`
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(berlinTagesanfang())
