import { writeJson, readJson, log } from '../lib/util.ts'
import { ladeVorstand } from '../lib/vorstand.ts'
import { pruefeInvarianten, zaehlworteStimmen } from '../lib/invarianten.ts'
import { zaehleBelegte } from '../lib/belegstaerke.ts'
import { OUT } from './grundlagen.ts'
import { schreibeEingabeStand } from '../lib/eingabe-stand.ts'
import { schreibeReleasesJson } from '../lib/release-ohne-notiz.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'
import type { MarkenBestand } from '../lib/widerspruch-marken.ts'
import { cartoonsAusReleases } from './cartoon-kern.ts'
import { auslieferungsInvarianten } from './auslieferung-pruefen.ts'
import { autoTerminOhneAdresseFehler } from './termin-adresse-waechter.ts'
import { ladeRtlKatalog } from './13-1-weg-adresse-katalog.ts'
import { deutschNurAusSpracheTermin, releasesAusNurOriginalton } from '../lib/pruefung.ts'
import { handJaSchluessel, ladeHandbelege } from '../lib/dub-confirmed.ts'
import { autoReleaseWidersprueche, type TitelZeile } from '../lib/auto-release-pruefung.ts'
import { termineTrotzOffen } from '../lib/deutsch-termin-offen.ts'
import { suchadressenFehler, termineOhneTitelseite } from '../lib/pillen-ziel-fehler.ts'
import { vorschlaegeAusAllenSammelartikeln } from '../lib/sammelartikel.ts'
import { alsMeldung } from '../lib/anime2you-uebernahme.ts'
import type { GespeicherterVorschlag } from '../lib/anime2you-bestand.ts'
import { baueNews, type NewsHistorie } from '../lib/news.ts'
import { ohneFalschesEndlich } from '../lib/news-schon-im-stream.ts'
import { kennungAusAdresse } from './cr-serie-geteilt.ts'
import { HAND_ALTBESTAND, traegeAltbestandEin, traegeHandAltbestandEin, vorigeWatchAdressen, type HandAltbestand } from '../lib/news-altbestand.ts'
import { ladeGeschichten, ohneWiderlegteErstmaligkeit } from '../lib/titel-geschichte.ts'
import { omuTitelAusKatalog, ohneUntertitelMeldungen } from '../lib/news-omu.ts'
import { belegeFuerAlle, type BelegGedaechtnis } from '../lib/beleg-lesung.ts'
import { entdoppeleUndMelde } from '../lib/beleg-anbieter.ts'
import { belegeNachTermin } from '../lib/news-beleg-termin.ts'
import { messungenFuerFolgen } from '../lib/news-messung.ts'
import { nimmVerlaufHeraus, setzeVerlaufEin, zurueckgestellt } from '../lib/quarantaene.ts'
import { nurOriginaltonMeldungen, type Vorschlag } from '../lib/meldungen.ts'
import { type Release, type ReleaseEvent, type Title, type DataMeta, type NewsEintrag } from '../../shared/types.ts'

/** Die Watchlink-Adressen der zuletzt ausgelieferten `titles.json`; `13-schreiben` liest sie, bevor der Bau die Datei neu schreibt. */
export function bekannteSeitenAusBestand(): Map<number, Set<string>> {
  return vorigeWatchAdressen(ladeVorstand<Title[]>(`${OUT}/titles.json`))
}

export function schreibeKernUndNews({ releases, events, titles, meta, bekannteSeiten }: {
  releases: Release[]
  events: ReleaseEvent[]
  titles: Map<number, Title>
  meta: DataMeta
  /** Watchlink-Adressen des vorigen Bestands je Titel: eine dieser Seiten als Stream desselben Titels ist kein neuer Anbieter (`news-altbestand.ts`). */
  bekannteSeiten: ReadonlyMap<number, ReadonlySet<string>>
}) {
  /*
    **Prime-Verweise gehen unter die Video-Adresse — einmal für alle, zum Schluss.**

    Die Adressen kommen aus sechs Quellen (AniList, JustWatch, MOTN, Meldungen,
    Handpflege, Kanal-Gegenprobe), und jede hat ihre eigene Schreibweise. Eine
    Stichprobe am 20.09.2026 zeigte, was das kostet: Sieben von fünfzehn
    `/dp/`-Verweisen mit Befund „lebt" antworteten selbst mit 404, weil die
    Prüfung bei einem 404 still auf die Video-Adresse ausweicht und den Erfolg
    unter der alten bucht. Fünfzehn von fünfzehn lebten unter
    `/gp/video/detail/`.

    Deshalb hier, hinter allen Quellen: Was als Prime-Video-Weg im Datensatz
    steht, trägt die Video-Adresse. Discs und Shop-Artikel laufen über
    `watchLinks` mit eigener Plattform und bleiben unberührt.
  */
  bruecheBeiWiderspruchAb(pruefeInvarianten(releases, events, titles))
  const bestand = { titles, releases, hinterToggle: () => readJson<Title[]>(`${OUT}/ohne-synchro.json`, []) }
  bruecheBeiWiderspruchAb({ fehler: [...auslieferungsInvarianten(releases), ...releasesAusNurOriginalton(releases, nurOriginaltonAdressen()), ...autoReleaseFehler(releases), ...autoTerminOhneAdresseFehler(releases, titles, ladeRtlKatalog())], warnungen: [] }, bestand)
  bruecheBeiWiderspruchAb({ fehler: deutschNurAusSpracheTermin(releases, titles, handJaSchluessel(ladeHandbelege())), warnungen: [] }, bestand)
  /* Nirgends eine Suchadresse (Daniel, 17.12.2026); jeder Termin ohne Titelseite steht namentlich im Bericht. */
  const ohneSeite = termineOhneTitelseite(releases, titles)
  log(`[pillen] ${ohneSeite.length} Termine ohne Titelseite (Pille „Link folgt“)`)
  bruecheBeiWiderspruchAb({ fehler: suchadressenFehler(releases, [...titles.values()]), warnungen: ohneSeite }, bestand)
  schreibeReleasesJson(releases, `${OUT}/releases.json`, writeJson)
  writeJson(`${OUT}/events.json`, events)

  /*
    **Die Nachrichten — aus dem, was ohnehin dasteht.** Kein neuer Abruf: neue
    Synchros, neue Folgen, Termine und verpasste Termine stehen bereits im
    Datensatz. Das Gedächtnis daneben hält fest, wann eine Meldung zum ersten
    Mal wahr war; ohne das rutschte bei jedem Bau alles auf heute.
  */
  let newsFuerRss: ReturnType<typeof baueNews> | undefined
  {
    const newsHistorie = readJson<NewsHistorie>('data/news-historie.json', { zuerst: {} })
    const gehalten = nimmVerlaufHeraus(newsHistorie, zurueckgestellt(meta).releases)
    traegeAltbestandEin(newsHistorie, [...titles.values()], bekannteSeiten)
    traegeHandAltbestandEin(newsHistorie, readJson<HandAltbestand[]>(HAND_ALTBESTAND, []))
    const meldungen = entdoppeleUndMelde(messungenFuerFolgen(belegeFuerAlle(baueNews(
      [...titles.values(), ...cartoonsAusReleases(releases)],
      releases,
      readJson<{ id: number; seit: string }[]>(`${OUT}/neu-mit-synchro.json`, []),
      readJson<{ folgen?: { serieId: string; serie: string; nummer?: number; gesehenAm: string }[] }>(
        'data/crunchyroll-neu.json',
        {},
      ).folgen ?? [],
      newsHistorie,
      /* Das zuvor ausgelieferte `news.json` speist beim ersten Lauf den Verlauf. */
      ladeVorstand<NewsEintrag[]>(`${OUT}/news.json`), omuTitelAusKatalog(OUT), nurOriginaltonAdressen(), undefined, undefined, kennungAusAdresse(),
    ), readJson<BelegGedaechtnis>('data/beleg-lesungen.json', {}))), belegeNachTermin(releases))
    const geschichten = ladeGeschichten()
    writeJson(`${OUT}/geschichte.json`, geschichten)
    const sichtbar = ohneFalschesEndlich(ohneWiderlegteErstmaligkeit(ohneUntertitelMeldungen(meldungen), geschichten), newsHistorie, releases)
    writeJson(`${OUT}/news.json`, sichtbar)
    newsFuerRss = sichtbar
    setzeVerlaufEin(newsHistorie, gehalten)
    writeJson('data/news-historie.json', newsHistorie)
    protokolliereNews(meldungen)
  }
  /* Releases kommen nach `baueMeta` noch hinzu (motn-*, Erstausgaben): gezählt wird, was in der Datei steht. */
  meta.releaseCount = releases.length
  meta.eventCount = events.length
  meta.belegtCount = zaehleBelegte(readJson<Pick<Title, 'dubConfidence' | 'westlich' | 'streams'>[]>(`${OUT}/titles.json`, []))
  schreibeEingabeStand(`${OUT}/eingabe-stand.json`)
  writeJson(`${OUT}/meta.json`, meta, true)
  bruecheBeiWiderspruchAb({ fehler: zaehlworteAusDateien(), warnungen: [] })
  return { newsFuerRss }
}

/** Eine Logzeile über die ausgelieferten Meldungen: Einträge, Meldungen, Arten, abgelöste. */
function protokolliereNews(meldungen: NewsEintrag[]): void {
  const jeArt = new Map<string, number>()
  let einzeln = 0
  let abgeloest = 0
  for (const e of meldungen)
    for (const m of e.meldungen) {
      einzeln++
      if (m.ersetzt || m.zurueckgezogen) abgeloest++
      jeArt.set(m.art, (jeArt.get(m.art) ?? 0) + 1)
    }
  log(
    `${meldungen.length} Einträge für die Nachrichtenseite, ${einzeln} Meldungen darin (` +
      [...jeArt].map(([a, n]) => `${a} ${n}`).join(', ') +
      `), davon ${abgeloest} abgelöst und sichtbar geblieben`,
  )
}

/** Die Zählworte der Oberfläche müssen zur Länge der ausgelieferten Dateien passen (B-07). */
function zaehlworteAusDateien(): string[] {
  const laenge = (datei: string) => readJson<unknown[]>(`${OUT}/${datei}`, []).length
  return zaehlworteStimmen(readJson(`${OUT}/meta.json`, { titleCount: -1, releaseCount: -1, eventCount: -1 }), {
    titles: laenge('titles.json'),
    belegt: zaehleBelegte(readJson<Pick<Title, 'dubConfidence' | 'westlich' | 'streams'>[]>(`${OUT}/titles.json`, [])),
    releases: laenge('releases.json'),
    events: laenge('events.json'),
  })
}

/** Ein Widerspruch im erzeugten Ergebnis bricht den Bau ab — lieber keine frischen Daten als falsche. */
function bruecheBeiWiderspruchAb({ fehler, warnungen }: { fehler: string[]; warnungen: string[] }, bestand?: MarkenBestand): void {
  for (const w of warnungen) log(`  ⚠ ${w}`)
  brichAbBeiWiderspruch(fehler, 'Widerspruch/Widersprüche im ausgelieferten Ergebnis — Bau abgebrochen.', bestand)
}

/** Adressen der Anime2You-Meldungen, die nur Originalton nennen — der Grund, wenn eine Ankündigung daraus zurückgezogen wird. */
function nurOriginaltonAdressen(): Set<string> {
  const vorschlaege = readJson<{ proposals?: Vorschlag[] }>('data/proposals/anime2you.json', {}).proposals ?? []
  return new Set(nurOriginaltonMeldungen(vorschlaege).map((v) => v.articleUrl))
}

/** Automatische Termine gegen ihre Meldungen (Einzel- und Sammelartikel): Sprachzusage oder Kennzeichnung, kein Wochentakt als „alle Folgen", kein Tag bei „Deutsch (Termin offen)“. */
export function autoReleaseFehler(releases: Release[], lies: typeof readJson = readJson): string[] {
  const roh = lies<{ proposals?: Vorschlag[] }>('data/proposals/anime2you.json', {}).proposals ?? []
  const claude = lies<{ vorschlaege?: GespeicherterVorschlag[] }>('data/proposals/anime2you-extraktion.json', {}).vorschlaege ?? []
  const meldungen = [...roh, ...vorschlaegeAusAllenSammelartikeln(roh), ...claude.map(alsMeldung)]
  return [...autoReleaseWidersprueche(releases, meldungen, titelZeilen(claude, lies)), ...termineTrotzOffen(releases, lies)]
}

/** Der Wortlaut je Titel und Artikel: aus der Claude-Lesung und aus den Zitaten des Aussagen-Lesers (`aussagen.json`). */
function titelZeilen(claude: GespeicherterVorschlag[], lies: typeof readJson): TitelZeile[] {
  const { aussagen = [] } = lies<{ aussagen?: { ergebnis: { quelle: { url: string }; titel: string; zusatz?: string; zitat: string } }[] }>('data/proposals/aussagen.json', {})
  return [
    ...claude.map((v) => ({ url: v.quelle, titel: v.titel, text: v.zitat })),
    ...aussagen.map(({ ergebnis: e }) => ({ url: e.quelle.url, titel: `${e.titel} ${e.zusatz ?? ''}`, text: e.zitat })),
  ]
}
