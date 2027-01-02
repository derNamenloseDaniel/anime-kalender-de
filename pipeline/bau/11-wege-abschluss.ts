import { baueIstTot, type IstTot } from '../lib/adresse-tot.ts'
import { type DubCheck } from '../lib/dub-confirmed.ts'
import { type Title, type Release, type ReleaseEvent } from '../../shared/types.ts'
import { type EntfernterVerweis } from './grundlagen.ts'
import { type AnisearchEintrag } from './01-quellen.ts'
import { fuehreAusgabenZusammen } from './11-4-ausgaben.ts'
import { bereinigeWege } from './11-3-bereinigung.ts'
import { streicheMagentaPartner } from './11-5-magenta-partner.ts'
import { kennzeichneDeutschLautJustwatch } from './11-6-jw-vertrauen.ts'
import { ergaenzeWegeAusJustwatch } from './11-2-justwatch.ts'
import { ergaenzeWegeNachBegrenzung, titelMitStream } from './11-2-5-wege-nach-begrenzung.ts'
import { todayIso } from '../../shared/time.ts'
import { ergaenzeWegeAusTerminen, ueberholteNeins } from './11-7-wege-aus-terminen.ts'
import { ergaenzeWegAdressenAusAudio } from './11-2-8-weg-adresse-aus-jw.ts'
import { vermerkeGeteilteAdressen } from './geteilte-adressen.ts'
import { begrenzeBereicheImBau } from './11-10-bereich-begrenzen.ts'
import { kennzeichneFreenetLautSchwester } from './11-8-schwester-shop.ts'
import { verwirfKapitelShopWege } from './11-9-kapitel-shop.ts'
import { uebernehmeFskAusJustwatch } from './11-2-1-fsk-justwatch.ts'
import { uebernehmeFskVonHand } from '../lib/fsk-von-hand.ts'
import { uebernehmeFskAusFranchise } from './11-2-1-fsk-franchise.ts'
import { uebernehmeFskAusTermin } from './11-2-1-fsk-termin.ts'
import { uebernehmeFskAusGeteiltemFilm } from './11-2-1-fsk-tmdb-geteilt.ts'
import { uebernehmeGenreAusTmdb } from './genre-aus-tmdb.ts'
import { ergaenzeDiscUndZugang } from './11-1-disc-und-zugang.ts'
import { entferneFremdeNachStaffeln, kennungAusAdresse, type CrStaffel } from './cr-serie-geteilt.ts'
import { begrenzeWegeAufBelege } from './wege-begrenzen.ts'
import { baueEanHaendlerWege } from '../lib/disc-haendler-weg.ts'
import { setzeCoverNachRegel } from './cover-regel.ts'
import { setzeProduktFelder } from './produkt-regel.ts'
import { setzeBannerJeStaffel } from './banner-franchise.ts'
import { log, readJson } from '../lib/util.ts'
import { entferneBezugswegeTrotzNein } from '../lib/handbeleg-bezugswege.ts'
import { entferneWegeAndererTitel } from './11-3-4-wege-anderer-titel.ts'
import { joynAdressenVonJw } from '../lib/handbeleg-weg.ts'
import { ladeHandwege } from '../lib/handwege.ts'
import { fuehrePrimeSeitenZusammen } from './aniverse-wird-kanal.ts'
import { richteTermineNachRelease } from './termine-wie-release.ts'
import { type GtiBelegt } from '../lib/prime-gleiche-gti.ts'

export function schliesseWegeAb({
  titles,
  anisearch,
  releases,
  zugangJeAdresse,
  tmdbMehrdeutig,
  toteAdressen,
  linkBefunde,
  verweiseEntfernt,
  crAdresseZu,
  beantworteteSuchen,
  suchOffen,
  alleChecks,
  lautPruefungTot,
  checksJePlattform,
  belegFuer,
}: {
  titles: Map<number, Title>
  anisearch: Record<string, AnisearchEintrag>
  releases: Release[]
  zugangJeAdresse: Map<string, 'abo' | 'kauf'>
  tmdbMehrdeutig: Set<string>
  toteAdressen: Set<string>
  linkBefunde: Record<string, { status: number | string; prime?: boolean; geprueftAm?: string; }>
  verweiseEntfernt: EntfernterVerweis[]
  crAdresseZu: (name: string) => string | undefined
  beantworteteSuchen: Set<string>
  suchOffen: { id: number; titel: string; plattform: string; url: string; }[]
  alleChecks: DubCheck[]
  lautPruefungTot: (url: string) => boolean
  checksJePlattform: Map<string, DubCheck[]>
  belegFuer: Parameters<typeof ergaenzeWegeAusTerminen>[0]['belegFuer']
}) {
  ergaenzeDiscUndZugang({ titles, anisearch, releases, zugangJeAdresse })

  const istTot = baueIstTot(toteAdressen, lautPruefungTot)

  const hatteStream = titelMitStream(titles)
  fuelleWegeAusJustwatch({ titles, tmdbMehrdeutig, istTot })
  uebernehmeFskVonHand(titles)
  uebernehmeFskAusJustwatch({ titles, tmdbMehrdeutig })
  uebernehmeFskAusGeteiltemFilm({ titles, tmdbMehrdeutig, releases })
  uebernehmeFskAusFranchise(titles, releases)
  uebernehmeFskAusTermin(titles, releases)
  uebernehmeGenreAusTmdb({ titles, tmdbMehrdeutig })

  bereinigeWege({
    titles,
    anisearch,
    istTot,
    linkBefunde,
    verweiseEntfernt,
    crAdresseZu,
    beantworteteSuchen,
    suchOffen,
  })

  streicheMagentaPartner(titles)

  begrenzeWege({ titles, alleChecks })
  ergaenzeWegeNachBegrenzung({ titles, hatteStream, tmdbMehrdeutig, istTot, alleChecks, verweiseEntfernt })

  fuehreAusgabenZusammen({ alleChecks, titles, tmdbMehrdeutig, anisearch, lautPruefungTot, checksJePlattform })
  kennzeichneDeutschLautJustwatch({ titles, tmdbMehrdeutig, alleChecks })

  /* Zuletzt: Wer einen sicheren Termin bei einem Anbieter hat, aber noch keinen Weg dorthin, bekommt einen. Ohne Tonurteil, außer ein Handbeleg gilt: dann dessen Urteil, bei „nicht verfügbar“ kein Weg. */
  ergaenzeWegeAusTerminen({ titles, releases, istTot, verweiseEntfernt, belegFuer, nein: ueberholteNeins(alleChecks, releases, todayIso()) })
  ergaenzeWegAdressenAusAudio({ titles, tmdbMehrdeutig, istTot }) /* nach den Wegen aus Terminen: Deren leere Adressen füllt JustWatch (N-385) */
  kennzeichneFreenetLautSchwester(titles)
  entferneBezugswegeTrotzNein(titles, alleChecks)
  entferneWegeAndererTitel(titles) /* nach allen Verweisen und Wegen: Geschwister-Verweise sind hier endgültig */
  fuehrePrimeSeitenZusammen(titles.values(), releases, readJson<GtiBelegt>('data/amazon-gti-belegt.json', {}), alleChecks)
  baueEanHaendlerWege(titles)
  vermerkeGeteilteAdressen(titles.values())
  begrenzeBereicheImBau(titles, alleChecks)
  // Das Cover steht nach allen Wege-Änderungen fest und vor `baueMeta`, damit Hauptbestand, Verschobene, Reihen und Meldungen dasselbe Bild sehen.
  setzeCoverNachRegel(titles)
  setzeProduktFelder(titles)
  setzeBannerJeStaffel(titles)
}

/** Der Abschluss der Wege samt Terminen: Was er an der Plattform eines Release ändert, steht danach auch an dessen Terminen. */
export function schliesseWegeUndTermineAb({ events, ...wege }: Parameters<typeof schliesseWegeAb>[0] & { events: ReleaseEvent[] }): void {
  schliesseWegeAb(wege)
  const gerichtet = richteTermineNachRelease(events, wege.releases)
  if (gerichtet.length) log(`${gerichtet.length} Termine auf die Plattform ihres Release gerichtet: ${gerichtet.join(', ')}`)
}

/** Wege ohne Beleg und Crunchyroll-Wege ohne Staffel der Serie fliegen hier endgültig raus. */
function begrenzeWege({ titles, alleChecks }: { titles: Map<number, Title>; alleChecks: DubCheck[] }) {
  /*
    **Titel nur bei aniSearch tragen keine Wege, die der Name erraten hat** (07.10.2026: „Sword Art Online II: Debriefing" und acht weitere bekamen über den Namen die Crunchyroll-Serie
    ihrer Hauptfassung — samt „Neu auf Deutsch bei Crunchyroll" in den News). Eine Kennung bei aniSearch belegt, dass es den Titel gibt, nicht, wo er läuft.
  */
  const jwJoyn = joynAdressenVonJw(readJson('data/justwatch-audio.json', {}))
  begrenzeWegeAufBelege(titles.values(), alleChecks, jwJoyn, ladeHandwege())

  /* Die Wege aus JustWatch und aniSearch kommen nach der Katalog-Runde noch einmal dazu: Was keiner Staffel der Serie entspricht, fliegt hier endgültig (07.10.2026). */
  const fremd = entferneFremdeNachStaffeln(titles, kennungAusAdresse())
  if (fremd) log(`${fremd} Crunchyroll-Wege nach dem Abschluss entfernt: sie gehören keiner Staffel der Serie`)
}

/**
 * JustWatch füllt Lücken erst, nachdem die Serien-Wege weg sind, die keiner Staffel ihrer Serie entsprechen.
 * Sonst besetzt der falsche Weg den Crunchyroll-Platz, den JustWatch mit der eigenen Film-Adresse füllen würde
 * (Kabaneri-Zusammenfassungsfilme zeigten auf die Serienseite und standen danach ganz ohne Weg da).
 */
export function fuelleWegeAusJustwatch({ titles, tmdbMehrdeutig, istTot, staffeln }: {
  titles: Map<number, Title>
  tmdbMehrdeutig: Set<string>
  istTot: IstTot
  staffeln?: Map<string, CrStaffel[]>
}) {
  const fremd = entferneFremdeNachStaffeln(titles, kennungAusAdresse(), staffeln)
  if (fremd) log(`${fremd} Crunchyroll-Wege vor der Ergänzung aus JustWatch entfernt: sie gehören keiner Staffel der Serie`)
  ergaenzeWegeAusJustwatch({ titles, tmdbMehrdeutig, istTot })
  verwirfKapitelShopWege(titles)
}
