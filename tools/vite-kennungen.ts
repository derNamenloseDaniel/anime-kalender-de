/**
 * **Vite-Baustein: die Seite spricht unsere eigene Kennung** (Stufe 1, `docs/wissen/konzept-eigene-ids.md`).
 *
 * Beim Bau schreibt er `dist/data/` um (`pipeline/lib/ausgabe-kennung.ts`); im Entwicklungsserver liefert er
 * unter `/data/` eine umgeschriebene Kopie aus `node_modules/.cache/ak-data`. `public/data/` selbst bleibt unberührt.
 */
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import type { Plugin } from 'vite'
import { uebersetzeVerzeichnis } from '../pipeline/lib/ausgabe-kennung.ts'
import { ergaenzeFeeds } from '../pipeline/lib/abo-feeds.ts'
import { ergaenzeNaechsteWoche } from '../pipeline/lib/naechste-woche.ts'
import { ergaenzeNewsGesicht } from '../pipeline/lib/news-gesicht.ts'
import { ergaenzeCartoonSeiten, ergaenzeStartKoepfe } from '../pipeline/lib/start-koepfe.ts'
import { ergaenzeDuenneTermine } from '../pipeline/lib/termine-ausduennen.ts'
import { ergaenzeWochenTeile, teilungZeile } from '../pipeline/lib/wochen-teilen.ts'
import { NAECHSTE_WOCHE } from '../shared/wochen-teil.ts'

const KENNUNGEN = 'data/kennungen.json'
const MARKE = '.eigene-kennungen'

/** Übersetzte Kopie von `public/data` (die Fassung, die `dist/data` bekommt): Dev-Server liefert sie aus, die Inhalts-Kennungen werden an ihr gerechnet. */
export function uebersetzteKopie(wurzel = process.cwd()): string {
  const kopie = join(wurzel, 'node_modules/.cache/ak-data')
  rmSync(kopie, { recursive: true, force: true })
  cpSync(join(wurzel, 'public/data'), kopie, { recursive: true })
  uebersetzeVerzeichnis(kopie, join(wurzel, KENNUNGEN))
  ergaenzeFeeds(kopie)
  ergaenzeNewsGesicht(kopie)
  ergaenzeStartKoepfe(kopie)
  ergaenzeCartoonSeiten(kopie)
  ergaenzeDuenneTermine(kopie)
  const teilung = ergaenzeWochenTeile(kopie)
  if (teilung) console.log(teilungZeile(teilung))
  const naechste = ergaenzeNaechsteWoche(kopie)
  if (naechste) console.log(teilungZeile(naechste, NAECHSTE_WOCHE))
  return kopie
}

export function eigeneKennungen(kopie: string): Plugin {
  return {
    name: 'eigene-kennungen',
    configureServer(server) {
      server.middlewares.use('/data', (req, res, next) => {
        const pfad = normalize(join(kopie, decodeURIComponent((req.url ?? '').split('?')[0]!)))
        if (!pfad.startsWith(kopie) || !existsSync(pfad) || extname(pfad) !== '.json') return next()
        res.setHeader('Content-Type', 'application/json')
        res.end(readFileSync(pfad))
      })
    },
    closeBundle() {
      const ziel = join(process.cwd(), 'dist/data')
      if (!existsSync(ziel) || existsSync(join(ziel, MARKE))) return
      uebersetzeVerzeichnis(ziel, join(process.cwd(), KENNUNGEN))
      ergaenzeFeeds(ziel)
      ergaenzeNewsGesicht(ziel)
      ergaenzeStartKoepfe(ziel)
      ergaenzeCartoonSeiten(ziel)
      ergaenzeDuenneTermine(ziel)
      ergaenzeWochenTeile(ziel)
      ergaenzeNaechsteWoche(ziel)
      writeFileSync(join(ziel, MARKE), '')
    },
  }
}
