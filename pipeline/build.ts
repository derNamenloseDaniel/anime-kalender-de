/**
 * Setzt aus Cache + kuratierten Daten die Dateien zusammen, die die Web-App lädt.
 * Ausgabe landet in public/data/ und wird mit ins Repo committet.
 *
 * Die Phasen liegen in `pipeline/bau/NN-*.ts`, die Nummer ist die Aufrufreihenfolge. Was eine
 * Phase braucht und liefert, steht in ihrer Signatur — die Reihenfolge steht in
 * `bau/phasenfolge.ts` und ist Teil der Logik (z. B. kommen die Disc-Wege in `schliesseWegeAb`
 * erst nach der letzten Entfernung).
 */
import { ladeQuellen } from './bau/01-quellen.ts'
import { bauePhasenfolge, type Phasenergebnis } from './bau/phasenfolge.ts'
import { vermerkeQuarantaene } from './bau/11-9-quarantaene.ts'
import { baueMeta } from './bau/12-meta.ts'
import { schreibeDatensatzGemessen } from './bau/anisearch-reihen-abweichungen.ts'
import { schreibeEmpfehlung } from './bau/13-10-empfehlung.ts'
import { schreibeCoverLuecken } from './bau/13-11-cover-luecken.ts'
import { schreibeMaengel } from './bau/13-12-maengel.ts'
import { schreibeOhneWeg } from './bau/13-13-ohne-weg.ts'
import { schreibeDatenbankKacheln } from './bau/13-14-datenbank-kacheln.ts'
import { schreibeDatenbankKopf } from './bau/13-14-1-datenbank-kopf.ts'
import { schreibeSaisonKopf } from './bau/13-14-2-saison-kopf.ts'
import { schreibeKatalogPruefliste } from './bau/13-15-katalog-pruefliste.ts'
import { schreibeAboFeeds } from './bau/14-ics.ts'
import { pruefeSchalter } from './bau/phasen-zustand.ts'
import { merkeBestandVorher } from './lib/bestand-vorher.ts'
import { teileStaffelTitel } from './bau/staffel-titel.ts'
import { kennzeichneGemeldet } from '../shared/anbieter-stand.ts'
import { loadDubChecks } from './lib/dub-confirmed.ts'
import { log } from './lib/util.ts'
import { meldeWarnungen } from './lib/warnungen-melden.ts'

function main(): void {
  liefereAus(bauePhasenfolge(ladeQuellen()))
  meldeWarnungen()
}

/** Ab `baueMeta` beginnt die Auslieferung: Meta, Datensatz, Abo-Feeds. */
function liefereAus({ synchro, quarantaene, ...rest }: Phasenergebnis): void {
  const { titles, releases, events } = rest
  /* Nach allen Wegen: Was nur ein Magazin sagt, heißt „gemeldet“. */
  const anbieterStand = kennzeichneGemeldet({ releases, events, titles, widerlegt: rest.ohneAngebot }, loadDubChecks())
  log(`Anbieter-Stand je Quelle: ${JSON.stringify(anbieterStand)}`)
  /* Nach allen Wegen, Zuordnungen und der Quarantäne, vor `baueMeta`: Sammeltitel werden zu einem Titel je Staffel. */
  const staffelSammel = teileStaffelTitel({ titles, releases, events })
  const { allTitles, meta, platforms, genres, keywords } = baueMeta({
    titles,
    releases,
    events,
    motnBelege: synchro.motnBelege,
  })
  vermerkeQuarantaene(meta, quarantaene)
  meta.anbieterStand = anbieterStand
  const { newsFuerRss } = schreibeDatensatzGemessen({
    ...rest,
    allTitles,
    kanalJeAdresse: synchro.kanalJeAdresse,
    motnTon: synchro.motnTon,
    suchOffen: synchro.suchOffen,
    meta,
  }, staffelSammel)
  schreibeAboFeeds({ newsFuerRss, events, platforms, allTitles, genres, meta, keywords })
  schreibeEmpfehlung()
  schreibeCoverLuecken()
  schreibeMaengel()
  schreibeOhneWeg()
  schreibeDatenbankKacheln()
  schreibeDatenbankKopf()
  schreibeSaisonKopf()
  schreibeKatalogPruefliste()
}

pruefeSchalter()
merkeBestandVorher()
main()
