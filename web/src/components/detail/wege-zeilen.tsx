import { PLATFORMS, type Release, type Title, type DiscAusgabe, type StreamLink } from '@shared/types.ts'
import type { ReactNode } from 'react'
import { grundName } from '@shared/titles.ts'
import { farbeZuAnbieter, istToggo } from './pillen.tsx'
import { DiscBereich } from './disc-bereich.tsx'
import { TerminZeile } from './termin-zeile.tsx'
import { wegZiel } from './pillen-ziel.ts'
import { Pille, DubStatus, AbBlase } from './pille.tsx'
import { istVollDeutsch, teilweiseBereich } from './pille-schild.ts'
import { belegText } from './beleg-text.ts'
import { shopName } from './pille-name.ts'
import { anbieterDesShops } from '../../lib/anbieter-des-wegs.ts'
import { deutschAbgeschlossen } from './antwort-regeln.ts'
import { nummernlueckeHinweis } from './nummernluecke-hinweis.tsx'
import { istAnnahme, streamStatus, streamWegStatus } from './legende-zeilen.ts'
import { DiscZeichen } from '../ui.tsx'
import type { PillenAnbieter } from './prime-zugaenge.tsx'
import { AnbieterIcon, anbieterDatei } from '../../lib/anbieter-icon.tsx'
import { MerkenKnopf } from './merken.tsx'
import { toggoAngabe, jetztBerlin } from '../../lib/toggo.ts'
import type { TvZuletzt } from '../../lib/tv-zuletzt.ts'
import { tvVorbeiPillen } from './tv-vorbei.tsx'
import type { Translate } from '../../lib/i18n.tsx'
import { pillenSchluessel, type sortiereNachZugang } from './wege-sortieren.ts'
import { tvAngabe } from '../../lib/tv-angabe.ts'
import { teilAngaben } from './wege-falten.ts'
import { teilFolgen } from '@shared/teile-falten.ts'
import { joynAblaufZeile } from './joyn-ablauf.ts'
import { staffelAngabe } from './staffel-angabe.ts'
import { pillenAngabenMitFolge } from './pille-naechste-folge.tsx'
import { pillenHinweis } from './kasten-hinweise.ts'
import type { StaffelZeile } from '@shared/staffel-folge.ts'
import { ausgabenJeKanal, kanalTerminQuelle } from './chips-regeln.ts'
import { kuenftigerTeil, terminZumMerken, termineDesWegs } from './weg-termine.ts'
import { NAECHSTER_TEIL } from './stream-pillen.ts'
import { abBlasenAngabe } from './seit-datum.ts'

/** Eine Zeile je Termin (`jetzt`: die Uhr des Panels, „2026-12-01T19:00“): Sender oder Anbieter, Datum, Folge; ein Prime-Kanal-Termin mit deutschem Anbieter-Weg trägt dessen Folgen und „Deutsch“. */
export function terminPillen(rs: Release[], title: Title, releases: Release[], today: string, folgenAngabeFuer: FolgenAngabeFuer, jetzt: string = jetztBerlin()) {
  return rs.map((r) => {
    const quelle = kanalTerminQuelle(r, title)
    return (
      <TerminZeile
        key={r.slug}
        release={r}
        titel={grundName(title)}
        today={today}
        tvText={tvAngabe(r, title, releases, today, jetzt.slice(11, 16))}
        deutsch={quelle ? { folgen: folgenAngabeFuer(quelle) } : undefined}
      />
    )
  })
}

type Sortiert = ReturnType<typeof sortiereNachZugang>
type StreamWeg = Sortiert[number]['streamWege'][number]
type Zugang = Sortiert[number]['art']
type FolgenAngabeFuer = (s: { platform?: string; url?: string; nurFolge?: number; dubRanges?: StreamLink['dubRanges']; dub?: boolean; nachzumessen?: true; fenster?: StreamLink['fenster'] } | undefined) => string

/** Die Zeilen unter „Stream" im Antwortkasten (Anbieter, Ausgaben ohne Deutsch, Bezugswege, Termine, TV). */
export function streamZeilen({ sortiertNachZugang, title, t, today, folgenAngabeFuer, dubZeilen, streamReleases, releases, tvVorbei, staffeln, jetzt }: {
  sortiertNachZugang: Sortiert
  title: Title
  t: Translate
  today: string
  folgenAngabeFuer: FolgenAngabeFuer
  dubZeilen: (s: { dubRanges?: StreamLink['dubRanges'] }) => string[]
  releaseJePlattform: Map<string, Release>
  streamReleases: Release[]
  releases: Release[]
  tvVorbei: TvZuletzt[]
  /** Deutsche Staffelgrenzen des Titels (`s` der Folgenliste): die Anbieterzeilen zählen dann in Staffeln. */
  staffeln?: StaffelZeile[]
  /** Uhrzeit Berlin („2026-12-01T19:00“) für TV-Termine und die Joyn-Ablaufwarnung; Standard: jetzt. */
  jetzt?: string
}) {
  return anbieterPillen({ sortiertNachZugang, title, t, today, folgenAngabeFuer, dubZeilen, releases, staffeln, jetzt })
    /*
      **Ein Abgang ist eine Auskunft, kein Loch — und er gehört zu
      den anderen Wegen.**

      Bis zum 01.09.2026 fiel ein Verweis stillschweigend heraus,
      sobald er ins Leere führte. Daniel damals: „auch bei titeln
      die aus dem katalog eines anbieters fliegen entsprechend
      anzeigen … sie sind schließlich nicht mehr klickbar."

      Er stand danach als eigene Zeile über den Pillen — zwei
      Zeilen für eine Auskunft, die in eine Pille passt (Daniel,
      03.09.2026: „nicht mehr abrufbar auf netflix -> umstylen zu
      grauer netflix-pill und in box schieben"). Das Datum steht
      jetzt im Tooltip; sichtbar bleibt, was zählt: dieser Weg ist
      zu.
    */
    /*
      **Zwei Ausgaben derselben Staffel — die ohne Deutsch steht
      daneben, durchgestrichen.**

      Daniel am 14.09.2026 an Digimon: Prime führt die Serie „In
      Prime enthalten" mit deutscher Synchro und über den
      Crunchyroll-Kanal nur mit Untertiteln. Wer bei Prime sucht,
      findet beide; die Pille sagt, welche es nicht ist, statt sie
      zu verschweigen („sodass nutzer sich selbst ein bild machen
      können"). Welche Ausgaben es gibt, entscheidet der Bau
      (`ausgabenOhneDe`).
    */
    .concat(ausgabePillen(title, t))
    /* Ein Abo, das über einen Dritten läuft — „Crunchyroll über
       Prime Video". Es steht bei den Streams, weil man es ansieht
       und nicht kauft. */
    .concat(streamWegPillen({ sortiertNachZugang, title, t, folgenAngabeFuer }))
    .concat(
      terminPillen(streamReleases, title, releases, today, folgenAngabeFuer, jetzt),
    ).concat(tvVorbeiPillen(tvVorbei, grundName(title), today, t('detail.tvNurVorbei')))
}

/** Eine Pille je Anbieter mit deutscher Fassung, nach Zugangsart sortiert. */
function anbieterPillen({ sortiertNachZugang, title, t, today, folgenAngabeFuer, dubZeilen, releases, staffeln, jetzt }: {
  sortiertNachZugang: Sortiert
  title: Title
  t: Translate
  today: string
  folgenAngabeFuer: FolgenAngabeFuer
  dubZeilen: (s: { dubRanges?: StreamLink['dubRanges'] }) => string[]
  releases: Release[]
  staffeln?: StaffelZeile[]
  jetzt?: string
}) {
  /*
    **Stream ist, wo man es ansehen kann.** Die Zugangsart
    (kostenlos, Abo, Kauf) stand bis zum 03.09.2026 als eigene Zwischenüberschrift darüber; sie steht jetzt an der Pille
    selbst, wo sie hingehört — drei Überschriften über je einer
    Pille waren mehr Gliederung als Inhalt.
  */
  return sortiertNachZugang.flatMap(({ plattformen }) =>
    plattformen.flatMap((s) => {
      /*
        **Was da ist, nicht was fehlt.**

        Der Verlag hat von „Date a Live" genau Folge 1 auf YouTube.
        `dubLuecken` machte daraus „✕ DE 2–12" —
        richtig, aber von hinten gedacht: Wer die Pille sieht, will
        wissen, was er bekommt, nicht was ihm fehlt.

        Der Fall ist eng gefasst — **ein** deutscher Bereich, und
        der ist Folge 1. Alles Übrige bleibt bei der Lücken-Form,
        die dort die kürzere Auskunft ist.
      */
      /* Regeln an `folgenAngabeFuer()` — Film, Bereiche, laufend, abgeschlossen. */
      const folgenAngabe = folgenAngabeFuer(s)
      const ablauf = joynAblaufZeile(s, t, jetzt ?? jetztBerlin())
      const art = streamStatus(title, s, releases)
      /* Nur zum Teil deutsch: das Schild nennt den Bereich, die zweite Zeile wiederholt ihn nicht (Daniel, 20.12.2026). */
      const teil = istVollDeutsch(art) ? teilweiseBereich(s.dubRanges, title.episodes, deutschAbgeschlossen(title, releases, today)) : undefined
      const staffelText = staffelAngabe(staffeln, s, releases, today, t)
      const { unten, ab } = pillenAngabenMitFolge({ title, s, releases, folgenAngabe: teil ? '' : folgenAngabe, today, t, staffelAngabe: staffelText })
      const beleg = { herkunft: s.herkunft, stand: s.dubQuelle === 'justwatch' ? s.dubStand : undefined, beleg: s.dubBeleg }
      const nurLuecke = Boolean(teil) && !s.dubRanges?.some((r) => !r.dub)
      const naechster = kuenftigerTeil(s, releases, today)
      const merken = naechster ? undefined : terminZumMerken(s, releases, today)
      const pille = (
        <Pille
          /*
            Anbieter **und** Adresse (21.09.2026): Mit `key={s.platform}` trugen zwei
            Prime-Pillen denselben Schlüssel, und beim Umschalten auf „Disc" blieb eine
            als verwaister Knoten stehen — Lupin III. Part 6 zeigte die Kanal-Pille
            unter „Disc".
          */
          key={pillenSchluessel(s)}
          name={PLATFORMS[s.platform].name}
          anbieter={anbieterDesWegs(s)}
          farbe={PLATFORMS[s.platform].color}
          icon={<AnbieterIcon was={s.platform} />}
          ziel={wegZiel(s.platform, s.url)}
          unten={mitQuelle(ablauf ? <>{unten}<span data-joyn-ablauf className="block text-ak-warnung-text">{ablauf.text}</span></> : unten, s, t)}
          /*
            **Was in der Pille kürzt, steht hier ausgeschrieben.**

            Die Unterzeile trägt seit dem 03.09.2026 nur noch
            „✕ DE 2–33" statt „Ohne deutschen Ton: Folge 2–33" — sie
            wurde sonst ausgepunktet, und eine halbe Auskunft ist
            schlechter als eine kurze. Der Tooltip nennt beides:
            was fehlt, und wozu die Adresse sonst noch führt.
          */
          titelKopf={nummernlueckeHinweis(s.nummernLuecke, PLATFORMS[s.platform].name, t)}
          titel={anbieterHinweis({ title, s, t, releases, dubZeilen, folgenAngabe, ablaufTitel: ablauf?.titel, art, teil, beleg })}
          vollDeutsch={istVollDeutsch(art) && !ab && !teil}
          deutschTeil={nurLuecke}
          folgen={teilFolgen(s)}
          status={ab ? <AbBlase ab={ab} /> : <DubStatus art={art} beleg={beleg} teilweise={teil} nurLuecke={nurLuecke} />}
          eckKnopf={merken && <MerkenKnopf release={merken} today={today} farbe={PLATFORMS[s.platform].color} anbieter={PLATFORMS[s.platform].name} />}
        />
      )
      return naechster ? [pille, <NaechsterTeil key={pillenSchluessel(s) + NAECHSTER_TEIL} anbieter={anbieterDesWegs(s)} deutschTeil={naechster.termin.sprache === undefined} s={s} naechster={naechster} today={today} t={t} />] : [pille]
    }),
  )
}

/** Der angekündigte Teil eines Wegs (Berserk, Folgen 14–25 ab 24.12. im Aniverse-Kanal): eigene Angabe mit Kalenderknopf neben dem, was schon da ist. */
function NaechsterTeil({ anbieter, s, naechster, today, t }: {
  anbieter: PillenAnbieter
  /** Gelesen von `alleDeutsch`. */
  deutschTeil: boolean
  s: StreamLink
  naechster: NonNullable<ReturnType<typeof kuenftigerTeil>>
  today: string
  t: Translate
}) {
  const { von, bis, date, tagGeschaetzt } = naechster.teil
  const { name, color } = PLATFORMS[s.platform]
  const ab = abBlasenAngabe(date, today, t, tagGeschaetzt)
  return (
    <Pille
      name={name}
      anbieter={anbieter}
      farbe={color}
      icon={<AnbieterIcon was={s.platform} />}
      ziel={wegZiel(s.platform, s.url)}
      titel={naechster.termin.hinweis}
      status={<b className="font-semibold text-ak-text">{t('detail.folgenBereich', { bereich: bis > von ? `${von}–${bis}` : `${von}` })}</b>}
      unten={ab && <AbBlase ab={ab} />}
      eckKnopf={<MerkenKnopf release={naechster.termin} today={today} farbe={color} anbieter={name} />}
    />
  )
}

/** Ausgaben derselben Staffel ohne Deutsch, als durchgestrichene Pille. */
function ausgabePillen(title: Title, t: Translate) {
  return ausgabenJeKanal(title).map(({ a, zahl }) => (
    <Pille
      key={`ausgabe-${a.url}`}
      name={PLATFORMS[a.platform]?.name ?? a.platform}
      anbieter={PLATFORMS[a.platform] && { id: a.platform, kanal: a.kanal }}
      farbe={PLATFORMS[a.platform]?.color}
      ziel={wegZiel(a.platform, a.url)}
      durchgestrichen
      unten={a.kanal ? undefined : zahl > 1 ? t('detail.ausgabenAndere', { n: zahl }) : t('detail.ausgabeAndere')}
      titel={t('detail.ausgabeTitel', { anbieter: PLATFORMS[a.platform]?.name ?? a.platform })}
      status={<DubStatus art="nurOmu" />}
    />
  ))
}

/** Bezugswege, die man ansieht statt kauft (Abo über einen Dritten). */
function streamWegPillen({ sortiertNachZugang, title, t, folgenAngabeFuer }: {
  sortiertNachZugang: Sortiert
  title: Title
  t: Translate
  folgenAngabeFuer: FolgenAngabeFuer
}) {
  return sortiertNachZugang.flatMap(({ art, streamWege }) =>
    streamWege.map((g) => (
      <Pille
        key={`sw-${g.shop}-${g.eintraege[0].url}`}
        name={shopName(g.shop)}
        anbieter={anbieterDesShops(g.shop)}
        ziel={wegZiel('unbekannt', g.eintraege[0].url)}
        /*
          **Dasselbe Zeichen wie am Verweis mit derselben Adresse.**

          Daniel am 07.09.2026 an „Kill Blue": „warum ist bei
          ‚… über prime' pills kein ‚DE' zeichen?" Die Pille
          „Aniverse über Prime Video" und der Prime-Verweis
          zeigen auf dieselbe Kennung — der eine trug „DE ✓",
          die andere nichts.

          Das Urteil erbt der Bezugsweg beim Bauen (`build.ts`,
          „Ein Weg, ein Urteil"); hier wird es nur angezeigt.
          Wo keins geerbt wurde, zeigt `DubMark` weiterhin das
          Fragezeichen — das ist die ehrliche Antwort.
        */
        /*
          **Ein Weg zu einem Anbieter, den wir kennen, sieht aus wie einer.**

          Die Bezugswege standen weiß und randlos neben den
          farbigen Anbieter-Pillen, obwohl beide dasselbe
          beantworten: wo man es sehen kann. Daniel am
          07.09.2026: „vom blau gefärbten button style ist es
          deutlich besser als die weiße pill daneben, deshalb
          mach das so wie beschrieben für alle pills die
          aktuell noch das weiße style haben".

          Die Farbe kommt aus dem Namen, und der ist unsere
          eigene Erzeugung („Amazon Prime
          (Crunchyroll)"): Wo er mit dem Namen einer bekannten
          Plattform beginnt, gilt deren Farbe. Ein Shop, den
          wir nicht als Plattform führen (Videobuster,
          maxdome), bleibt neutral — dort gibt es keine Farbe,
          die etwas bedeuten würde.
        */
        farbe={farbeZuAnbieter(g.shop)}
        icon={g.shop === 'aniSearch' ? <DiscZeichen /> : <AnbieterIcon was={g.shop} />}
        /*
          **Ein Weg zu einer einzelnen Folge sagt das.**

          Bei „Banana Fish" führt die Akibapass-Pille auf eine
          Dub-Vorschau der ersten Folge, und daneben stand als
          Termin der 06.11.2026 — der zweite Blu-ray-Band.
          Beides zusammen las sich, als gäbe es bis November
          gar nichts. Die Angabe steht am Weg, weil sie zu ihm
          gehört, nicht zum Titel.
        */
        unten={mitQuelle(wegUnten(g, title, t, folgenAngabeFuer, art), g.eintraege[0], t)}
        vollDeutsch={istVollDeutsch(streamWegStatus(g, title))}
        status={<DubStatus art={streamWegStatus(g, title)} />}
      />
    )),
  )
}

/*
  **Eine Folgenzahl nur, wo die deutsche Fassung an diesem Weg belegt ist.**

  „Amazon Prime (Crunchyroll) · 100 Fg." stand über „Dragon Quest: The
  Adventure of Dai" — der Kanal führt die Serie nur auf Japanisch (Daniel,
  16.09.2026, mit Bild; Crunchyrolls deutscher Katalog: 0 von 101 Folgen
  deutsch). Die Zahl stammte aus der Titelregel von `folgenAngabeFuer()`,
  die für Verweise mit `dub: true` gemessen war und hier ohne jeden Verweis
  griff. 160 Titel zeigten so eine Stream-Pille mit Folgenzahl, ohne dass
  dort Deutsch belegt war.

  Ohne Urteil also keine Zahl — und rechts das Zeichen, das der Kommentar
  darüber schon lange versprach: „DE ?", die ehrliche Antwort.
*/
function wegUnten(g: StreamWeg, title: Title, t: Translate, folgenAngabeFuer: FolgenAngabeFuer, art: Zugang): string | undefined {
  if (istToggo(g.eintraege[0].url))
    return toggoAngabe((title.watchLinks ?? []).find((w) => w.url === g.eintraege[0].url)?.toggo)
  if (g.eintraege[0].nurFolge) return t('detail.nurFolge', { n: g.eintraege[0].nurFolge })
  if (g.eintraege[0].dubRanges?.length && !istAnnahme(g.eintraege[0])) return folgenAngabeFuer({ dubRanges: g.eintraege[0].dubRanges, url: g.eintraege[0].url, nurFolge: g.eintraege[0].nurFolge }) || undefined
  const verweis = (title.streams ?? []).find((x) => x.url === g.eintraege[0].url)
  if (verweis?.dub === true) return folgenAngabeFuer(verweis) || undefined
  return title.westlich && title.format === 'MOVIE' ? zugangText(art, t) : undefined
}

/** Filme bei Shops ohne Sprachbeleg stehen unter „Weitere Anbieter“: Ob es dort Geld kostet, sagt nur die Pille selbst. */
function zugangText(zugang: Zugang, t: Translate): string | undefined {
  if (zugang === 'kauf') return t('bereich.kauf')
  if (zugang === 'abo') return t('bereich.abo')
  return zugang === 'kostenlos' ? t('kostenlos.ganz') : undefined
}

/** Die Kaufweg-Pillen unter „Disc": eine Pille je Shop; die aniSearch-Ausgaben ersetzen die eine aniSearch-Pille, sobald sie geladen sind. */
function kaufwegPillen({ sortiertNachZugang, t, folgenAngabeFuer, discAusgaben }: {
  sortiertNachZugang: Sortiert
  t: Translate
  folgenAngabeFuer: FolgenAngabeFuer
  discAusgaben: DiscAusgabe[]
}) {
  return sortiertNachZugang.flatMap(({ shops }) =>
    shops
      .filter((g) => !(g.shop === 'aniSearch' && discAusgaben.length))
      .map((g) => {
        const ranges = g.eintraege[0].dubRanges
        const deutsch = Boolean(ranges?.some((r) => r.dub))
        /* Wie an den Anbieter-Pillen: nur zum Teil deutsch (Folgen ohne Ton am Weg) trägt das Schild mit Bereich; die zweite Zeile wiederholt ihn nicht. Die Folgenzahl des Titels ist hier unbekannt, ein laufender Titel zählt nicht als „teilweise“. */
        const teil = deutsch ? teilweiseBereich(ranges, undefined, false) : undefined
        return (
        <Pille
          key={g.shop + g.eintraege[0].url}
          name={g.shop}
          ziel={wegZiel('disc', g.eintraege[0].url)}
          unten={
            g.eintraege.length > 1
              ? t('where.angebote', { count: g.eintraege.length })
              : ranges?.length && !teil
                ? folgenAngabeFuer({ dubRanges: ranges }) || undefined
                : undefined
          }
          vollDeutsch={deutsch && !teil}
          status={deutsch ? <DubStatus art="belegt" teilweise={teil} /> : undefined}
          /* Der Weg trägt die Farbe seines Anbieters; aniSearch bekommt die Silberscheibe. */
          farbe={farbeZuAnbieter(g.shop)}
          icon={anbieterDatei(g.shop) ? <AnbieterIcon was={g.shop} /> : <DiscZeichen />}
        />
        )
      }),
  )
}

/** Die Zeilen unter „Disc": Händler, aniSearch-Ausgaben, Disc-Termine. */
export function discZeilen({ sortiertNachZugang, title, t, today, folgenAngabeFuer, discAusgaben, discReleases }: {
  sortiertNachZugang: Sortiert
  title: Title
  t: Translate
  today: string
  folgenAngabeFuer: FolgenAngabeFuer
  discAusgaben: DiscAusgabe[]
  discReleases: Release[]
}) {
  /*
    **Disc ist, was man kauft** — Händler und Vorbestellungen. Vier Ausgaben desselben Verlags
    sind **eine** Auskunft: eine Pille je Shop, die Zahl der Ausgaben in der zweiten Zeile.
  */
  const kaufwege = kaufwegPillen({ sortiertNachZugang, t, folgenAngabeFuer, discAusgaben })
  /* Die Varianten stehen als Matrix (Mockup B3, F96); ohne Ausgabe und Termin bleiben nur die Kaufwege. */
  if (!discAusgaben.length && !discReleases.length) return kaufwege
  return [<DiscBereich key="disc-bereich" title={title} today={today} discAusgaben={discAusgaben} discReleases={discReleases} kaufwege={kaufwege} />]
}

/** Nennt nur ein Magazin den Anbieter, steht das sichtbar unter der Pille. */
function mitQuelle(unten: ReactNode, s: Pick<StreamLink, 'gemeldet'>, t: Translate): ReactNode {
  if (!s.gemeldet) return unten
  return <>{unten}<span data-gemeldet className="block text-ak-leise">{t('kal.laut', { quelle: s.gemeldet })}. {t('kal.nichtBestaetigt')}</span></>
}

/** Anbieter und Zugänge eines Verweises; danach fasst der Kasten zusammen. */
const anbieterDesWegs = (s: StreamLink): PillenAnbieter => ({ id: s.platform, kanal: s.kanal, kanaele: s.kanaele, imPrimeAbo: s.imPrimeAbo, kauf: s.zugang === 'kauf' })

/** Der Hinweis einer Anbieter-Pille: voller Kanalname, Beleg (voll deutsch trägt kein Schild mehr), Folgen ohne Ton, Teilbereich, Ablauf, geteilte Adresse. */
function anbieterHinweis({ title, s, t, releases, dubZeilen, folgenAngabe, ablaufTitel, art, teil, beleg }: {
  title: Title
  s: StreamLink
  t: Translate
  releases: Release[]
  dubZeilen: (s: { dubRanges?: StreamLink['dubRanges'] }) => string[]
  folgenAngabe: string
  ablaufTitel: string | undefined
  art: ReturnType<typeof streamStatus>
  teil: string | undefined
  beleg: Parameters<typeof belegText>[1]
}): string | undefined {
  return (
    [
      !teil && istVollDeutsch(art) ? `${t('detail.statusDeutschLeise')}. ${belegText(art as 'belegt' | 'jwDeutsch', beleg, t)}` : '',
      ...dubZeilen(s),
      s.teilBereich ? teilAngaben(title, s.teilBereich, t, folgenAngabe).titel : '',
      ablaufTitel ?? '',
      s.kanal ? '' : pillenHinweis(termineDesWegs(s, releases), s.platform),
      (s.sharedWith ?? 0) > 1 ? t('detail.sharedUrlNote', { count: s.sharedWith! }) : '',
    ]
      .filter(Boolean)
      .join('\n') || undefined
  )
}
