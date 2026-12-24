/**
 * Steht eine offene Wiedervorlage in Prüfliste und Prüfstand? Gemeinsam für `erneut-melden.mjs` und `wiedervorlage-bestand-pruefen.mjs`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { verdachtsfaelle } from './verdacht.mjs'

export const ANBIETER = {
  netflix: { liste: 'extension/offene-netflix.js', erzeuger: 'tools/extension-offene-liste.mjs' },
  primevideo: { liste: 'extension/offene-amazon.js', erzeuger: 'tools/extension-offene-amazon.mjs' },
  disneyplus: { liste: 'extension/offene-disney.js', erzeuger: 'tools/extension-offene-disney.mjs' },
}

/** @param {string} wurzel @param {Map<number, {streams?: {platform: string, url?: string, seite?: string}[]}>} titel */
export function wiedervorlagePruefung(wurzel, titel) {
  const lies = (p) => readFileSync(resolve(wurzel, p), 'utf8')
  /* Der Prüfstand wird je Aufruf von `luecken` gebraucht — einmal lesen (ein Vollauf prüft Tausende Einträge). */
  let pruefstandMerk = null

  /** Titelseiten, die nur am Termin stehen (DRAMAtical Murder, 23.12.2026: Prime-Termin ohne Prime-Weg am Titel). */
  const terminDatei = resolve(wurzel, 'public/data/releases.json')
  const terminSeiten = (id, plattform) =>
    (existsSync(terminDatei) ? JSON.parse(readFileSync(terminDatei, 'utf8')) : []).filter((r) => r.titleId === id && r.platform === plattform && r.platformUrl).map((r) => r.platformUrl)

  /** Steht der Titel in der Prüfliste und im Prüfstand seines Anbieters? Leer heißt: ja. */
  function luecken(id, plattform) {
    const fehlt = []
    const wege = (titel.get(id)?.streams ?? []).filter((s) => s.platform === plattform).flatMap((s) => [s.url, s.seite].filter(Boolean))
    const urls = wege.length ? wege : terminSeiten(id, plattform)
    const liste = lies(ANBIETER[plattform].liste)
    /*
      **Auch unter der Kennung des Anbieters** (24.09.2026). Hat Netflix seine Staffeln einmal
      gemeldet, führt die Liste den Titel mit Netflix' Staffeln — ohne unsere AniList-Kennung, nur
      unter `"80063153"`. Kuroko stand so auf der Liste, und die Prüfung meldete „fehlt", bis jede
      neue Eintragung scheiterte.
    */
    const anbieterKennungen = urls.map((u) => /\/title\/(\d+)/.exec(u)?.[1]).filter(Boolean)
    if (
      !liste.includes(String(id)) &&
      !urls.some((u) => liste.includes(u)) &&
      !anbieterKennungen.some((k) => liste.includes(`"${k}"`))
    )
      fehlt.push(ANBIETER[plattform].liste)
    pruefstandMerk ??= JSON.parse(lies('public/data/pruefstand.json'))
    const stand = pruefstandMerk.anbieter.find((a) => a.plattform === plattform)
    if (!(stand?.ziele ?? []).some((z) => urls.includes(z.url))) fehlt.push('public/data/pruefstand.json')
    return fehlt
  }

  return { luecken }
}

/** Alle offenen Wiedervorlagen aus der YAML-Datei, je Anbieter — dieselbe Funktion wie die Erzeuger. */
export function offeneWiedervorlagen(wurzel) {
  const offen = []
  for (const plattform of Object.keys(ANBIETER))
    for (const [id, v] of verdachtsfaelle(wurzel, plattform)) if (v.wiedervorlage) offen.push({ id, plattform })
  return offen
}
