/**
 * Alte Titeladressen (`/t/<alt>/`, in Mails, Kalendern und bei Suchmaschinen): zusammengeführte Kennungen, Cartoons mit Termin
 * und Cartoons, die als Anime geführt werden. Ziel ist die Titelseite des Nachfolgers, ohne Titelseite (Titel ohne Synchro)
 * sein Panel; alles ohne Eintrag im Index (`noindex`) und ohne Sitemap.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { teilenPfad } from '../../shared/teilen.ts'
import { mitHandkorrekturen } from './cartoon-aufnahme.ts'
import { alsTitel, type CartoonEintrag } from './cartoons.ts'
import type { AkVon } from './ausgabe-kennung.ts'
import { SITE } from './titel-seite.ts'

/** `von`: die alte Adresse unter `/t/`; `ak` und `adresse`: Kennung und Seitenadresse des Titels, der dort heute steht. */
export interface AlteAdresse {
  von: string | number
  ak: number
  adresse: string
}

function sammleAdressen(q: {
  zusammengefuehrt: [number, number][]
  cartoonsMitTermin: [number, string][]
  cartoonUmzug: [number, number][]
  /** Rohdaten der Cartoons (`data/cartoons.json`): Aus ihnen folgt der Name der früheren Seite. */
  cartoons: Record<string, CartoonEintrag>
  /** Früher veröffentlichte Schreibweisen (`data/cartoon-alte-adressen.json`), die sich nicht mehr ableiten lassen. */
  fruehere: [number, string][]
  akVon: AkVon
}): AlteAdresse[] {
  const nachfolger = new Map(q.zusammengefuehrt)
  const umgezogen = q.cartoonUmzug.flatMap(([cartoon, anime]) => {
    const ak = q.akVon(anime)
    const ziel = nachfolger.get(ak) ?? ak
    const roh = q.cartoons[String(cartoon)]
    const namen = [...(roh ? [alsTitel(roh).slug] : []), ...q.fruehere.filter(([id]) => id === cartoon).map(([, slug]) => slug)]
    return namen.map((von) => ({ von, ak: ziel, adresse: String(ziel) }))
  })
  /* Cartoons mit früherem Namen, die Cartoon geblieben sind: TMDB hat sie umbenannt, die alte Adresse führt zur neuen. */
  const alsAnime = new Set(q.cartoonUmzug.map(([cartoon]) => cartoon))
  const umbenannt = q.fruehere.flatMap(([id, von]) => {
    const roh = q.cartoons[String(id)]
    return !alsAnime.has(id) && roh ? [{ von, ak: id, adresse: alsTitel(roh).slug }] : []
  })
  return [
    ...umbenannt,
    ...q.zusammengefuehrt.map(([alt, neu]) => ({ von: alt, ak: neu, adresse: String(neu) })),
    ...q.cartoonsMitTermin.map(([id, slug]) => ({ von: id, ak: id, adresse: slug })),
    ...umgezogen,
  ]
}

/**
 * Alle alten Adressen mit ihrem Ziel. Führt eine zu einem Cartoon, trägt dessen Seite seinen Namen, nicht die Kennung; bei einem doppelten Cartoon
 * (`SERIE_VON_HAND`) ist das der Name nach dem Zusammenlegen, den die Rohdaten allein nicht kennen.
 */
export function alteAdressen(q: Parameters<typeof sammleAdressen>[0] & { westlicheSeiten?: ReadonlyMap<number, string> }): AlteAdresse[] {
  const cartoons = mitHandkorrekturen(q.cartoons)
  return sammleAdressen(q).map((a) => {
    const ziel = a.ak < 0 ? cartoons[String(a.ak)] : undefined
    if (ziel) return { ...a, adresse: alsTitel(ziel).slug }
    /* Eine Serie, die als Film geführt wird: Der Film steht nicht in den Cartoon-Rohdaten, seine Seite kennt nur der Seitenbau. */
    const seite = q.westlicheSeiten?.get(a.ak)
    return seite ? { ...a, adresse: seite } : a
  })
}

function weiterleitung(ziel: string, zurSeite: boolean): string {
  /* Das Panel steht im Hash: kein `canonical` (Suchmaschinen läsen die Startseite) und kein angehängter alter Hash. */
  const canonical = zurSeite ? `<link rel="canonical" href="${ziel}">` : ''
  const sprung = `location.replace(${JSON.stringify(ziel)}${zurSeite ? '+location.hash' : ''})`
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Weiterleitung</title><meta name="robots" content="noindex">${canonical}<meta http-equiv="refresh" content="0; url=${ziel}"><script>${sprung}</script></head><body><a href="${ziel}">Weiter zum Titel</a></body></html>`
}

/**
 * `seiten`: die Adressen aller geschriebenen Titelseiten. Eine Seite wird nie überschrieben. `zurueckgestellt`: Titel in Quarantäne
 * (`meta.quarantaene`) haben gerade weder Seite noch Panel, ihre alten Adressen führen bis zum nächsten sauberen Bau zur Datenbank.
 */
export function schreibeUmleitungen(dist: string, alte: AlteAdresse[], seiten: ReadonlySet<string>, zurueckgestellt: ReadonlySet<number> = new Set()): { seite: number; panel: number } {
  const zahl = { seite: 0, panel: 0 }
  for (const { von, ak, adresse } of alte) {
    if (seiten.has(String(von))) continue
    const zurSeite = seiten.has(adresse)
    const panel = zurueckgestellt.has(ak) ? '' : `?t=${ak}`
    const ziel = zurSeite ? `${SITE}${teilenPfad(adresse)}` : `${SITE}#/datenbank${panel}`
    const dir = resolve(dist, teilenPfad(von))
    mkdirSync(dir, { recursive: true })
    writeFileSync(resolve(dir, 'index.html'), weiterleitung(ziel, zurSeite))
    zahl[zurSeite ? 'seite' : 'panel']++
  }
  return zahl
}
