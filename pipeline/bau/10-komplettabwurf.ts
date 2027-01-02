import { log, readJson } from '../lib/util.ts'
import type { Release } from '../../shared/types.ts'
import { KATALOG_MIN_FOLGEN } from '../../shared/katalog-release.ts'
import { rolleTermineAus } from './10-termine.ts'
import { markiereZugangAlterFassung } from './alte-fassung-angebot.ts'
import { markiereErstausgabe, synchroPruefungen, type SynchroPruefungen } from './erstausgabe-markieren.ts'
import { markiereRueckkehr } from './rueckkehr-markieren.ts'
import { ladeGeschichten } from '../lib/titel-geschichte.ts'
import type { Geschichten } from '../../shared/news-typen.ts'
import { loadDubChecks, neinHandbelege, roheHandbelege } from '../lib/dub-confirmed.ts'
import { markiereExklusiv } from './exklusiv-markieren.ts'
import { schreibeNachOriginal } from './synchro-nach-original.ts'
import { ladeOriginalTermine } from '../lib/original-termine.ts'
import { FOLGENTAGE_DATEI, setzeFolgentage } from '../lib/prime-folgentage.ts'
import { adresseDesWegs } from './13-1-termin-adressen.ts'

/**
 * Hat Crunchyroll die ganze Staffel auf einmal gebracht? Belegt ist nur die letzte Folge als einzige Kachel: Ihre Nummer
 * ist die belegte Staffellänge, und keine frühere Woche war je im Kalender (Snowball Earth, 12.10.2026: Folge 13/13 am Mo,
 * dahinter zwölf zurückgerechnete Wochentermine ab 20.07.). Eine laufende Serie zeigt vor ihrem Finale andere Folgen.
 */
export function istKomplettabwurf(r: Release): boolean {
  const s = r.schedule
  const gesehen = Object.entries(s.observed ?? {})
  if (r.platform !== 'crunchyroll' || r.releaseType !== 'weekly' || !s.estimated || s.firstEpisodeNumber) return false
  if (gesehen.length !== 1 || s.episodeCountAssumed || !s.episodeCount || s.episodeCount < KATALOG_MIN_FOLGEN) return false
  return Number(gesehen[0]![0]) === s.episodeCount
}

/** Der Tag der einen Kachel wird der Termin „alle Folgen“; nichts wird zurückgerechnet. */
export function alsKomplettabwurf(r: Release): Release {
  const { episodeCount, observed, time } = r.schedule
  const [tag] = Object.values(observed!)
  return {
    ...r,
    releaseType: 'batch',
    herkunft: `Crunchyroll führt nur die letzte Folge (${episodeCount} von ${episodeCount}) als einzigen deutschen Termin, davor nie eine Folge: abgeleitet als Komplettabwurf.`,
    schedule: { firstEpisodeDate: tag!, time, episodeCount },
    year: Number(tag!.slice(0, 4)),
  }
}

/** Wandelt die Komplettabwürfe um; liefert deren Kennungen. */
export function wandleKomplettabwuerfeUm(releases: Release[]): string[] {
  const treffer = releases.filter(istKomplettabwurf)
  for (const r of treffer) releases[releases.indexOf(r)] = alsKomplettabwurf(r)
  return treffer.map((r) => r.slug)
}

/**
 * Phase 10 mit Komplettabwürfen: erst jetzt, nachdem die Phasen davor die Folgentage des Crunchyroll-Katalogs nachgetragen haben.
 * Vorher hätte „eine Kachel“ auch Serien getroffen, deren frühere Folgen der Katalog noch belegt (zwölf Folgen am 15.07., 04.-05.2026).
 */
export function rolleTermineAusMitKomplettabwurf(
  args: Parameters<typeof rolleTermineAus>[0],
  /* Austauschbar nur für die Prüfung: `rolleTermineAus` schreibt Dateien nach `data/`. Was fehlt, ist der echte Standard (die Prüfung hält ihn fest). */
  quelle: {
    rolle?: typeof rolleTermineAus
    handNein?: () => ReadonlySet<string>
    pruefungen?: () => SynchroPruefungen
    tmdb?: Parameters<typeof schreibeNachOriginal>[1]
    geschichten?: () => Geschichten
  } = {},
): ReturnType<typeof rolleTermineAus> {
  const slugs = wandleKomplettabwuerfeUm(args.releases)
  if (slugs.length) log(`${slugs.length} Crunchyroll-Komplettabwürfe statt Wochentakt: ${slugs.join(', ')}`)
  markiereZugangAlterFassung(args.releases, args.titles)
  markiereRueckkehr(args.releases, (quelle.geschichten ?? (() => ladeGeschichten()))())
  const handNein = (quelle.handNein ?? (() => neinHandbelege(loadDubChecks())))()
  const pruefungen = (quelle.pruefungen ?? (() => synchroPruefungen(roheHandbelege())))()
  markiereErstausgabe({ alle: args.releases, pruefen: args.releases, titles: args.titles, handNein, pruefungen })
  markiereExklusiv({ alle: args.releases, pruefen: args.releases, titles: args.titles, handNein, pruefungen })
  /* Erst alle beobachteten Tage, dann die Tabelle: Sie misst den Abstand an ihnen. Bis zum 02.01.2027 kamen die Prime-Tage danach, und „Die sieben Ritter …“ stand in der Sendepause mit Folge 13 im Kalender. */
  const mitFolgentagen = setzeFolgentage(args.releases, readJson(FOLGENTAGE_DATEI, {}), (r) => adresseDesWegs(r, args.titles.get(r.titleId)) ?? r.platformUrl)
  if (mitFolgentagen.length) log(`${mitFolgentagen.length} Prime-Wochenserie(n) mit gemessenen Folgentagen: ${mitFolgentagen.join(', ')}`)
  schreibeNachOriginal(args.releases, quelle.tmdb ?? readJson('data/tmdb-folgen.json', {}), ladeOriginalTermine())
  return (quelle.rolle ?? rolleTermineAus)(args)
}
