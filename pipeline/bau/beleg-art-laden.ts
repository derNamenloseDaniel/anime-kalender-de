import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import type { Release, Title } from '../../shared/types.ts'
import { ausreisserAusArchiv, videoIdAusAdresse } from '../lib/adn-ausreisser.ts'
import { beurteileAdnVerweis, ladeAdnArchiv } from '../lib/adn-sprachen.ts'
import { ladeAdnStaffelzuordnung } from '../lib/adn-staffelzuordnung.ts'
import { loadDubChecks, roheHandbelege, type DubCheck } from '../lib/dub-confirmed.ts'
import { rohDeutsch } from '../lib/kanal-titel.ts'
import { kanalWissen } from '../lib/kanal-wissen.ts'
import { log, readJson, ROOT, warn } from '../lib/util.ts'
import { leseZugeordnet } from '../lib/prime-meldung-riegel.ts'
import { baueSeitenUrteil } from '../lib/prime-gelesene-seite.ts'
import type { GtiBelegt } from '../lib/prime-gleiche-gti.ts'
import { netflixOriginalMitSynchro } from '../lib/deutsch-belegt.ts'
import { ladeRoh } from '../lib/anbieter-roh-datei.ts'
import { anderswoQuelle, artikelQuelle, handQuelle, katalogQuelle, kennzeichneBelege, meldungQuelle, netflixMessungQuelle, rohStaffelDeutschAm, videoQuelle, youtubeAudioQuelle, type CrRohserie, type SeitenMeldung } from './beleg-art.ts'
import { belegteSammelseiten } from './13-1-prime-sammelseite.ts'
import { urteilJaJeWeg } from './urteil-schliesst-luecken.ts'

/** Der Abruftag, an dem die gespeicherte Rohantwort zur Crunchyroll-Serie eine deutsche Staffel führt; ohne lesbare Datei keiner. */
function rohSerieDeutschAm(seriesId: string): string | undefined {
  const datei = resolve(ROOT, 'data/crunchyroll-raw', `${seriesId}.de.json.gz`)
  if (!existsSync(datei)) return undefined
  try {
    return rohStaffelDeutschAm(JSON.parse(gunzipSync(readFileSync(datei)).toString()) as CrRohserie)
  } catch {
    warn(`Belegart am Weg: ${seriesId}.de.json.gz ist nicht lesbar — kein Beleg daraus.`)
    return undefined
  }
}

/**
 * Führt ADN jede Folge **des Titels** hinter der Adresse mit `vde`? Trailer zählen nie mit, OVAs und Ähnliches nicht bei TV-Titeln; eine Adresse
 * ohne Staffel meint die Staffel aus `data/adn-staffelzuordnung.yaml`. Eine einzelne Fehlangabe unter lauter Untertitel-Folgen (`adn-ausreisser.ts`) zählt nicht.
 */
function adnFuehrtDeutsch(titel: ReadonlyMap<number, Title>): (url: string, titleId: number) => boolean {
  const archiv = ladeAdnArchiv()
  const ausreisser = ausreisserAusArchiv(ROOT)
  const staffeln = ladeAdnStaffelzuordnung()
  return (url, titleId) => {
    const serie = titel.get(titleId)?.format?.startsWith('TV')
    const eng = { staffel: staffeln[titleId], zaehlt: (f: { beiwerk?: string }) => f.beiwerk !== 'vorschau' && !(serie && f.beiwerk) }
    return !ausreisser.has(videoIdAusAdresse(url) ?? -1) && (beurteileAdnVerweis(url, archiv, eng).dub ?? false)
  }
}

/** Die gemeldeten Seiten mit Deutsch, nach denselben zwei Urteilen wie das Häkchen der Prime-Phase (`09-3-0-prime-meldungen.ts`). */
function gemeldeteSeiten(checks: DubCheck[]): Set<string> {
  const meldungen = leseZugeordnet<SeitenMeldung>()
  const wissen = kanalWissen(checks)
  return meldungQuelle(meldungen, {
    deutsch: (url, m) => rohDeutsch(m.folgen, m.titleId, m.plattform === 'primevideo' ? { seite: m.seite, url } : null, wissen) === true,
    gilt: baueSeitenUrteil(meldungen, wissen, readJson<GtiBelegt>('data/amazon-gti-belegt.json', {})),
  })
}

/** Liest die Quelldateien und schreibt `dubBeleg` an die Wege (`beleg-art.ts`); läuft im Bau vor der Auslieferung, wenn `dub` feststeht. */
export function kennzeichneBelegeAusDateien(titel: Title[], motnTon: ReadonlySet<string>, releases: readonly Release[]): number {
  const checks = loadDubChecks()
  const jeTitel = new Map(titel.map((t) => [t.id, t]))
  const netflixEigen = new Set(releases.filter((r) => jeTitel.has(r.titleId) && netflixOriginalMitSynchro(r, jeTitel.get(r.titleId)!)).map((r) => r.titleId))
  const n = kennzeichneBelege(titel, {
    hand: new Map([...belegteSammelseiten(titel, roheHandbelege()), ...handQuelle(checks)]),
    artikel: artikelQuelle(checks),
    katalog: katalogQuelle(readJson<{ serien?: never[] }>('data/crunchyroll-dub.json', {}).serien ?? [], rohSerieDeutschAm),
    video: videoQuelle(titel, readJson('data/crunchyroll-offene.json', {})),
    adn: adnFuehrtDeutsch(jeTitel),
    meldung: gemeldeteSeiten(checks),
    youtube: youtubeAudioQuelle(readJson('data/youtube-befunde.json', {})),
    motnTon,
    netflixGemessen: netflixMessungQuelle(readJson('data/urteile.json', {}), ladeRoh().netflix ?? {}),
    netflixEigen,
    anderswo: anderswoQuelle(checks, urteilJaJeWeg()),
  })
  const belegt = titel.reduce((z, t) => z + (t.streams ?? []).filter((s) => s.dub === true && !s.dubAbgeleitet).length, 0)
  log(`Belegart am Weg: ${n} von ${belegt} belegten Wegen tragen mindestens einen Beleg (dubBeleg), der Rest bleibt beim Kernsatz`)
  return n
}
