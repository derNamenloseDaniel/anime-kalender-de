#!/usr/bin/env node
/**
 * Titel-Quarantäne im Bestandsbau (18.10.2026): Ein roter Befund an einzelnen Titeln stellt genau diese Titel zurück, statt den
 * ganzen Datensatz zu sperren. Zeilen-Prüfungen drucken je betroffenem Titel eine Marke (`pipeline/lib/quarantaene.ts`, `melde`);
 * `tools/commit-data.sh` sammelt sie hier, baut ohne diese Titel neu (`BAU_QUARANTAENE`) und prüft erneut. Committet wird nur bei Grün.
 *
 * **Beleg statt Titel** (27.12.2026): Trägt eine Marke `beleg` (Seitenkennung), fällt nur dieser Handbeleg aus dem Neubau
 * (`pipeline/lib/beleg-sperre.ts`), der Titel bleibt mit seinen übrigen Wegen. Eigene Grenze `BELEG_OBERGRENZE`, auch für Cartoons.
 *
 * Gesperrt bleibt wie bisher, wenn die Fehler keine neue Kennung tragen (Struktur, `check:logic`, Prüfung ohne Marke), wenn eine
 * Kennung kein Anime ist (Cartoons haben negative Kennungen und eine eigene Datei) oder mehr als `OBERGRENZE` Titel betroffen wären.
 *
 * Aufruf (nur `tools/commit-data.sh`):
 *   node tools/quarantaene.mjs sammeln <prüfprotokoll> <liste.json>   Exit 0: Liste um die neuen Marken ergänzt; Exit 1: sperren (Grund auf stdout)
 *   node tools/quarantaene.mjs text <meta.json>                       Exit 0: eine Zeile für DATEN_WARNUNG; Exit 1: nichts zurückgestellt
 *   node tools/quarantaene.mjs schuldige <prüfprotokoll> [<liste.json>]  Exit 0: schuldige Titel des abgebrochenen Baus nach `schuldigenPfad` geschrieben
 *                                                                     (Leser: `tools/sammler-zuruecknehmen.mjs` über `tools/sammler-herkunft.mjs`)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const MARKE = 'QUARANTAENE '
/**
 * Zeile je Titel, dessen neuer Stand im Sammel-PR draußen bleiben kann (`tools/pr-bestand-vergleich.mjs`); Leser: `tools/sammel-zurueckhalten.mjs`.
 * Grün: der Bestandsbau stellte ihn nach dem Merge zurück. Rot: die Prüfung nennt ihn, zurückstellen lässt er sich nicht (Cartoon, Rot aus Rohdaten).
 */
export const WAHL = 'QUARANTAENE-WAHL '
/** Mehr betroffene Titel sind eher ein Fehler im Bau als in den Daten einzelner Titel. */
export const OBERGRENZE = 3
/** Dasselbe für einzelne Handbelege: Eine neu gemessene Sammelseite kann mehrere alte Belege treffen. */
export const BELEG_OBERGRENZE = 10

/** Je Titel ein Eintrag, je Titel und Seite ein Beleg-Eintrag. */
const schluessel = (e) => `${e.titleId}@${e.beleg ?? ''}`

/** Die Zeile, die eine Prüfung je betroffenem Titel druckt; `kennzeichen` (`tools/quarantaene-kennzeichen.mjs`) braucht nur, wer Quell-Einträge zuordnet. */
export function markenZeile(titleId, pruefung, grund, kennzeichen) {
  return MARKE + JSON.stringify({ titleId, pruefung, grund, ...kennzeichen })
}

/** Alle gültigen Marken eines Prüfprotokolls; eine unlesbare Marke zählt nicht (dann fehlt die Kennung, und es bleibt bei der Sperre). */
export function liesMarken(text, vorsatz = MARKE) {
  const marken = []
  for (const zeile of text.split('\n')) {
    const rest = zeile.trimStart()
    if (!rest.startsWith(vorsatz)) continue
    try {
      const m = JSON.parse(rest.slice(vorsatz.length))
      if (Number.isInteger(m.titleId)) marken.push({ titleId: m.titleId, pruefung: String(m.pruefung), grund: String(m.grund), ...(m.adressen ? { adressen: m.adressen, namen: m.namen ?? [] } : {}), ...(m.seite ? { seite: m.seite } : {}), ...(typeof m.beleg === 'string' ? { beleg: m.beleg } : {}) })
    } catch {
      continue
    }
  }
  return marken
}

/**
 * Neue Liste aus der bisherigen und den Marken dieses Prüflaufs — oder der Grund, warum gesperrt bleibt. `cartoons`: Auch negative Kennungen gehen, für den
 * Sammel-PR, der Quell-Einträge zurücksetzt; der Bestandsbau nimmt Titel aus dem Datensatz, und das kann er nur bei Anime (`pipeline/bau/11-9-quarantaene.ts`).
 */
export function entscheide(alt, marken, { cartoons = false } = {}) {
  const liste = [...alt]
  for (const m of marken) if (!liste.some((e) => schluessel(e) === schluessel(m))) liste.push(m)
  if (liste.length === alt.length) return { sperre: 'die Fehler tragen keine neue Titel-Kennung' }
  const titel = liste.filter((e) => !e.beleg)
  const keinAnime = titel.filter((e) => (cartoons ? e.titleId === 0 : e.titleId <= 0)).map((e) => e.titleId)
  if (keinAnime.length) return { sperre: `zurückgestellt werden nur Anime-Titel, nicht ${keinAnime.join(', ')}` }
  if (titel.length > OBERGRENZE) return { sperre: `${titel.length} Titel betroffen, zurückgestellt werden höchstens ${OBERGRENZE}` }
  const belege = liste.length - titel.length
  if (belege > BELEG_OBERGRENZE) return { sperre: `${belege} Handbelege betroffen, ausgesetzt werden höchstens ${BELEG_OBERGRENZE}` }
  return { liste }
}

/** Wo ein abgebrochener Bau seine schuldigen Titel ablegt: außerhalb des Repos, damit `git clean` der Sammler-Zurücknahme sie nicht löscht. */
export const schuldigenPfad = (env) => join(env.RUNNER_TEMP || tmpdir(), 'bau-schuldige.json')

/** Alle Titel, an denen der Abbruch rot war: die schon zurückgestellten und die Marken des letzten Prüfprotokolls, je Kennung einmal. */
export function schuldigeTitel(marken, zurueckgestellt) {
  const liste = []
  for (const m of [...zurueckgestellt, ...marken]) if (!liste.some((e) => e.titleId === m.titleId)) liste.push(m)
  return liste.sort((a, b) => a.titleId - b.titleId)
}

/** Kurztext für die Statusanzeige: Kennung und Prüfung je Titel, bei Belegen auch die Seite. */
export function warnText(liste) {
  const titel = liste.filter((e) => !e.beleg).map((e) => `${e.titleId} (${e.pruefung})`)
  const belege = liste.filter((e) => e.beleg).map((e) => `${e.titleId} an ${e.beleg} (${e.pruefung})`)
  return [
    ...(titel.length ? [`${titel.length} Titel zurückgestellt: ${titel.join(', ')}`] : []),
    ...(belege.length ? [`${belege.length} Handbeleg(e) nicht verwendet: ${belege.join(', ')}`] : []),
  ].join(' · ')
}

/** Fehlt die Datei, ist nichts zurückgestellt (erster Prüflauf, Bau ohne Quarantäne). */
const liesListe = (pfad) => (existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : [])

export function main(args, env = process.env) {
  const [befehl, a, b] = args
  if (befehl === 'schuldige' && a) {
    const liste = schuldigeTitel(liesMarken(readFileSync(a, 'utf8')), b ? liesListe(b) : [])
    writeFileSync(schuldigenPfad(env), JSON.stringify({ laufId: env.GITHUB_RUN_ID ?? '', schuldige: liste }, null, 2) + '\n')
    console.log(`Schuldige Titel des Abbruchs: ${liste.length ? liste.map((e) => `${e.titleId} (${e.pruefung})`).join(', ') : 'keine Titelkennung im Protokoll'}`)
    return 0
  }
  if (befehl === 'text' && a) {
    const meta = liesListe(a)
    const liste = [...(meta.quarantaene ?? []), ...(meta.belegeZurueckgestellt ?? [])]
    if (!liste.length) return 1
    console.log(warnText(liste))
    return 0
  }
  if (befehl !== 'sammeln' || !a || !b) {
    console.log('Aufruf: node tools/quarantaene.mjs sammeln <prüfprotokoll> <liste.json> | text <meta.json> | schuldige <prüfprotokoll> [<liste.json>]')
    return 2
  }
  const urteil = entscheide(liesListe(b), liesMarken(readFileSync(a, 'utf8')))
  if (urteil.sperre) {
    console.log(`keine Quarantäne: ${urteil.sperre}`)
    return 1
  }
  writeFileSync(b, JSON.stringify(urteil.liste, null, 2) + '\n')
  console.log(`Quarantäne: ${warnText(urteil.liste)}`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
