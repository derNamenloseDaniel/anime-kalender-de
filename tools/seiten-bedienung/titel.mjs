/**
 * Titel-Auswahl für das Panel: aus jeder Gruppe (laufend, fertig, nur Disc, Film, Prime-Kanal, Kauf/Leihe, mehrere Staffeln, ohne Termin)
 * gleich viele, verteilt über den Bestand. Rein gerechnet, ohne Browser.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

const liste = (roh, feld) => (Array.isArray(roh) ? roh : (roh[feld] ?? []))

export function gruppen(titel, termine, releases, heute) {
  const jeTitel = new Map()
  for (const e of termine) jeTitel.set(e.titleId, [...(jeTitel.get(e.titleId) ?? []), e])
  const arten = new Map()
  for (const r of releases) arten.set(r.titleId, [...(arten.get(r.titleId) ?? []), r])
  const franchise = new Map()
  for (const t of titel) if (t.franchiseId) franchise.set(t.franchiseId, (franchise.get(t.franchiseId) ?? 0) + 1)
  const wege = (t) => [...(t.streams ?? []), ...(t.watchLinks ?? [])]
  return {
    laufend: titel.filter((t) => jeTitel.get(t.id)?.some((e) => e.date > heute && e.releaseType !== 'disc')),
    fertig: titel.filter((t) => jeTitel.has(t.id) && jeTitel.get(t.id).every((e) => e.date < heute)),
    nurDisc: titel.filter((t) => arten.get(t.id)?.every((r) => r.releaseType === 'disc') && !t.streams?.length),
    film: titel.filter((t) => t.format === 'MOVIE'),
    primeKanal: titel.filter((t) => wege(t).some((w) => /prime|amazon/i.test(`${w.platform ?? ''} ${w.name ?? ''}`) && /channel|kanal/i.test(JSON.stringify(w)))),
    kaufLeihe: titel.filter((t) => wege(t).some((w) => ['kauf', 'leihe'].includes(w.zugang))),
    staffeln: titel.filter((t) => franchise.get(t.franchiseId) > 2),
    ohneTermin: titel.filter((t) => !jeTitel.has(t.id) && !arten.has(t.id)),
  }
}

/** Mindestens `zahl` verschiedene Titel, reihum aus den Gruppen; innerhalb einer Gruppe gleichmäßig über die Liste gestreut. */
export function waehle(nachGruppe, zahl = 40) {
  const namen = Object.keys(nachGruppe)
  const je = Math.ceil(zahl / namen.length)
  const gewaehlt = new Map()
  const nimm = (name, anzahl) => {
    const g = nachGruppe[name]
    for (let i = 0, da = 0; i < g.length && da < anzahl; i += 1) {
      const t = g[(Math.floor((i * g.length) / anzahl) + Math.floor(i / anzahl)) % g.length]
      if (gewaehlt.has(t.id)) continue
      gewaehlt.set(t.id, { id: t.id, gruppe: name })
      da += 1
    }
  }
  for (const name of namen) nimm(name, je)
  for (const name of namen) if (gewaehlt.size < zahl) nimm(name, zahl - gewaehlt.size)
  return [...gewaehlt.values()]
}

/** Titel mit einem TV-Termin nach heute, der nächste zuerst. Ihre TV-Karte wird jeden Tag geprüft, nicht nur in der Scheibe des Tages. */
export function mitTvTermin(termine, heute, hoechstens = 6) {
  const kommend = termine.filter((e) => e.platform === 'tv' && e.date > heute).sort((a, b) => a.date.localeCompare(b.date))
  return [...new Set(kommend.map((e) => e.titleId))].slice(0, hoechstens).map((id) => ({ id, gruppe: 'tv' }))
}

const lesen = (dist, n) => JSON.parse(readFileSync(path.join(dist, 'data', n), 'utf8'))

export const tvTitelAus = (dist, heute) => mitTvTermin(liste(lesen(dist, 'events.json'), 'events'), heute)

export function titelAus(dist, heute, zahl) {
  const lies = (n) => lesen(dist, n)
  return waehle(gruppen(liste(lies('titles.json'), 'titles'), liste(lies('events.json'), 'events'), liste(lies('releases.json'), 'releases'), heute), zahl)
}
