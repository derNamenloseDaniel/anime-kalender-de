/**
 * **Belegte Geschichte je Titel** (Issue 7938): laden, prüfen und die Meldungen berichtigen, die durch sie falsch wären.
 * Quelle `data/titel-geschichte.yaml`; ohne `sources` kein Eintrag, ein fehlerhafter Eintrag bricht den Bau ab.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import type { GeschichteArt, GeschichteEintrag, Geschichten, NewsEintrag, NewsMeldung } from '../../shared/news-typen.ts'
import { ROOT } from './util.ts'
import { PLATFORMS, type PlatformId } from '../../shared/types.ts'
import { hostVon, istLink } from '../../shared/quelle.ts'

export const GESCHICHTE_DATEI = 'data/titel-geschichte.yaml'

const ARTEN: readonly GeschichteArt[] = ['lief', 'abgang', 'rueckkehr', 'disc', 'messung']
/** Arten, die ein Magazin meldet: sie brauchen Zitat und Veröffentlichungstag. */
const MAGAZIN: ReadonlySet<GeschichteArt> = new Set<GeschichteArt>(['lief', 'abgang', 'rueckkehr'])
/** Arten, die deutschen Ton behaupten: ihr Zitat muss ihn nennen; „Deutschland“ allein sagt nichts über den Ton. */
const MIT_TON: ReadonlySet<GeschichteArt> = new Set<GeschichteArt>(['lief', 'rueckkehr'])
const TON_WORT = /deutsch(?!land)|\bdub\b|synchro/i
const TAG = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

type Roh = Record<string, unknown>

/** Was an einem Eintrag fehlt oder falsch ist; leer heißt in Ordnung. */
export function fehlerAm(e: Roh): string[] {
  const fehler: string[] = []
  const art = e.art as GeschichteArt
  const tag = (wert: unknown) => typeof wert === 'string' && TAG.test(wert)
  if (!ARTEN.includes(art)) fehler.push(`unbekannte art ${String(e.art)}`)
  if (!tag(e.am)) fehler.push('am fehlt oder ist kein Tag')
  if (!Array.isArray(e.sources) || !e.sources.length || !e.sources.every((s) => typeof s === 'string' && istLink(s))) fehler.push('sources fehlt')
  if (e.platform !== undefined && !PLATFORMS[e.platform as PlatformId]) fehler.push(`unbekannte platform ${String(e.platform)}`)
  if (art !== 'disc' && !e.platform) fehler.push('platform fehlt')
  if (art === 'disc' && !e.ausgabe) fehler.push('ausgabe fehlt')
  if (MAGAZIN.has(art) && (!e.zitat || !tag(e.veroeffentlichtAm))) fehler.push('zitat oder veroeffentlichtAm fehlt')
  if ((MIT_TON.has(art) || e.etwa) && e.zitat && !TON_WORT.test(String(e.zitat))) fehler.push('zitat nennt den Ton nicht (Deutsch, Dub, Synchro)')
  if (art === 'messung' && (!e.ton || !tag(e.gemessenAm))) fehler.push('ton oder gemessenAm fehlt')
  if (e.etwa && (art !== 'abgang' || e.spaetestens)) fehler.push('etwa nur an abgang ohne spaetestens')
  if (e.widerlegt !== undefined && (art !== 'messung' || !tag(e.widerlegt))) fehler.push('widerlegt nur an messung, mit Tag')
  return fehler
}

function alsEintrag(e: Roh): GeschichteEintrag {
  const url = (e.sources as string[])[0]!
  const feld = (name: keyof GeschichteEintrag & string) => (e[name] !== undefined ? { [name]: e[name] } : {})
  return {
    art: e.art as GeschichteArt,
    am: e.am as string,
    ...(e.spaetestens ? { spaetestens: true as const } : {}),
    ...(e.etwa ? { etwa: true as const } : {}),
    ...feld('platform'),
    ...feld('kanal'),
    ...feld('ausgabe'),
    ...feld('ton'),
    ...feld('widerlegt'),
    beleg: {
      url,
      name: hostVon(url),
      ...(e.veroeffentlichtAm ? { veroeffentlichtAm: e.veroeffentlichtAm as string } : {}),
      ...(e.gemessenAm ? { gemessenAm: e.gemessenAm as string } : {}),
    },
  }
}

/** Neuestes zuerst nach Ereignistag; eine widerlegende Messung steht direkt unter dem Eintrag, den sie widerlegt. */
export function ordneGeschichte(liste: GeschichteEintrag[]): GeschichteEintrag[] {
  const platz = (e: GeschichteEintrag) => e.widerlegt ?? e.am
  return [...liste].sort((a, b) => platz(b).localeCompare(platz(a)) || Number(Boolean(a.widerlegt)) - Number(Boolean(b.widerlegt)))
}

export function leseGeschichten(text: string): Geschichten {
  const roh = (yaml.load(text, { schema: yaml.JSON_SCHEMA }) ?? []) as { anilistId: number; eintraege?: Roh[] }[]
  const geschichten: Geschichten = {}
  const fehler: string[] = []
  for (const titel of roh) {
    if (!Number.isInteger(titel.anilistId)) fehler.push(`anilistId fehlt: ${JSON.stringify(titel).slice(0, 80)}`)
    for (const e of titel.eintraege ?? []) fehler.push(...fehlerAm(e).map((f) => `${titel.anilistId} ${String(e.am)}: ${f}`))
    if (fehler.length) continue
    geschichten[titel.anilistId] = ordneGeschichte([...(geschichten[titel.anilistId] ?? []), ...(titel.eintraege ?? []).map(alsEintrag)])
  }
  if (fehler.length) throw new Error(`${GESCHICHTE_DATEI}: ${fehler.join('; ')}`)
  return geschichten
}

export function ladeGeschichten(pfad = GESCHICHTE_DATEI): Geschichten {
  const voll = resolve(ROOT, pfad)
  return existsSync(voll) ? leseGeschichten(readFileSync(voll, 'utf8')) : {}
}

/** Die belegten deutschen Streams eines Titels vor `tag` (`lief` und `abgang`; eine Disc ist kein Stream). */
export function fruehereStreams(geschichten: Geschichten, titelId: number, tag: string): GeschichteEintrag[] {
  return (geschichten[titelId] ?? []).filter((g) => (g.art === 'lief' || g.art === 'abgang') && g.am < tag)
}

/** Sagt die Meldung etwas, das ein früherer deutscher Stream widerlegt („erstmals“, „neu“, „Nach N Jahren“)? */
export const sagtErstmals = (m: NewsMeldung): boolean => Boolean(m.jahre || m.discSeitText || (m.art === 'neu' && !m.weiterer && !m.frueher))

const tagDer = (e: NewsEintrag, m: NewsMeldung): string => (m.art === 'neu' ? e.am : (m.datum ?? e.am))

export const fruehererStreamBelegt = (geschichten: Geschichten) => (e: NewsEintrag, m: NewsMeldung): boolean =>
  fruehereStreams(geschichten, m.teilId ?? e.titelId, tagDer(e, m)).length > 0

/** Nimmt „Nach N Jahren“ und „erstmals“ von den Meldungen, vor deren Tag die Geschichte einen deutschen Stream belegt. */
export function ohneWiderlegteErstmaligkeit(liste: NewsEintrag[], geschichten: Geschichten): NewsEintrag[] {
  return liste.map((e) => ({
    ...e,
    meldungen: e.meldungen.map((m) => {
      const frueher = fruehereStreams(geschichten, m.teilId ?? e.titelId, tagDer(e, m))
      if (!frueher.length || !sagtErstmals(m)) return m
      const { jahre: _jahre, discSeitText: _disc, ...rest } = m
      if (m.art !== 'neu' || m.weiterer) return rest
      return { ...rest, frueher: frueher.some((g) => g.platform === m.platform) ? ('gleich' as const) : ('anderer' as const) }
    }),
  }))
}
