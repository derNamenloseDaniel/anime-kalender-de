import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import { Tooltip } from '../ui.tsx'
import { useLang, type Translate } from '../../lib/i18n.tsx'
import { primeUebersicht } from '@shared/prime-uebersicht.ts'
import type { PillenZiel } from '@shared/pillen-ziel.ts'
import { hinweisMitKopf } from './nummernluecke-hinweis.tsx'
import { belegArt, belegText, type BelegAngabe } from './beleg-text.ts'
import { SCHILD_KLASSE, STATUS_KLASSE, STATUS_TEXT, istVollDeutsch, schildSichtbar, type SchildArt } from './pille-schild.ts'

/*
  Fläche mit 1-px-Ring und 3-px-Markenstreifen links; die Markenfarbe steht nur im Zeichen und im Streifen (`--marke`),
  die Schrift in der Textfarbe (Daniel, 19.09.2026: „rot auf rot ist nicht so gut"; 12.10.2026: wieder Pillen statt Zeilen).
*/
const RING = '[--pille-ring:var(--pille-ring-wert)]'
const PILLE_MARKE = 'bg-ak-pille text-ak-text shadow-[inset_0_0_0_1px_var(--pille-ring),inset_3px_0_0_var(--marke)]'
const PILLE_OHNE_MARKE = 'bg-ak-pille text-ak-text shadow-[inset_0_0_0_1px_var(--pille-ring)]'
/** Hover nur, wenn die Pille ein Link ist (`href`); ohne Link („Link folgt“) bleibt die Fläche ruhig. */
const PILLE_HOVER = 'transition hover:bg-ak-pille-hover'
/* Mit Fußzeile malt das Kind (`<a>`) seinen Hover-Hintergrund über einen inset-Schatten des Außen-div; Ring und Streifen
   liegen deshalb auf einem Overlay darüber (20.11.2026, TOGGO plus: Streifen verschwand beim Hover). */
const FUSS_OVERLAY = "after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:content-['']"
const FUSS_RING = `bg-ak-pille text-ak-text ${FUSS_OVERLAY} after:shadow-[inset_0_0_0_1px_var(--pille-ring)]`
const FUSS_RING_MARKE = `bg-ak-pille text-ak-text ${FUSS_OVERLAY} after:shadow-[inset_0_0_0_1px_var(--pille-ring),inset_3px_0_0_var(--marke)]`

/**
 * **Ein Anbieter, eine Pille** (Daniel, 12.10.2026, Panel V2 nachgeschärft): Zeichen in Markenfarbe, Name, darunter Folgen und
 * nächster Termin; der Sprachzustand sitzt als Blase oben rechts (`status`). Der Kalenderknopf sitzt als `eckKnopf` unten rechts in der
 * Ecke (Daniel, 09.12.2026: „das kalender icon ist außerhalb der pill, das muss verbunden sein“); andere Knöpfe (`aktion`) stehen daneben.
 * Mindesthöhe 52 px (Tippziel).
 */
export function Pille({ name, farbe, ziel, url, unten, titel, titelKopf, icon, durchgestrichen, status, aktion, eckKnopf, fuss, breit, vollDeutsch }: {
  name: ReactNode
  farbe?: string
  /** Wohin die Pille führt (`pillenZiel`, `shared/pillen-ziel.ts`); ohne Ziel zeigt sie „Link folgt“ und ist kein Link. */
  ziel?: PillenZiel
  /** Nur für Bühne, Mockups und Messwerkzeuge (feste Adresse); in `web/src/components` verboten, dort gilt `ziel` (Wächter `pipeline/check-pillen-ziel.ts`). */
  url?: string
  unten?: ReactNode
  titel?: string
  titelKopf?: ReactNode // erste Zeile des Hinweises mit Hervorhebung (Nummernsprung), `titel` folgt darunter
  icon?: ReactNode
  /** Eine Ausgabe ohne deutschen Ton — sichtbar und anklickbar, aber durchgestrichen. */
  durchgestrichen?: boolean
  status?: ReactNode
  aktion?: ReactNode
  /** Eigener Knopf in der Ecke unten rechts (`MerkenKnopf` mit `farbe`); die Pille lässt ihm rechts Platz. */
  eckKnopf?: ReactNode
  /** Knöpfe als Fußzeile in derselben Fläche; die Chip nimmt die ganze Breite, `aktion` entfällt. */
  fuss?: ReactNode
  /** In einer Liste untereinander (Disc-Varianten): die Pille füllt die Zeile, damit alle gleich breit sind. */
  breit?: boolean
  /** Deutsch ohne Abweichung (kein sichtbares Schild); der Kasten sagt es im Kopf einmal für alle (`pilleIstVollDeutsch`). */
  vollDeutsch?: boolean
}) {
  const { t } = useLang()
  const href = primeUebersicht(ziel?.url ?? url) || undefined
  /* Ohne Titelseite kein Link und keine Suche (Daniel, 17.12.2026): die Pille sagt „Link folgt“ und reagiert nicht wie ein Link.
     Mit Fußzeile tragen deren Knöpfe die Links (TOGGO-Staffeln, TV-Programm), dort steht der Hinweis nicht. */
  const folgt = href || fuss ? undefined : t('detail.linkFolgt')
  const flaeche = farbe ? PILLE_MARKE : PILLE_OHNE_MARKE
  const form = fuss ? 'flex w-full rounded-b-none' : breit ? `flex flex-1 ${RING} ${flaeche}` : `inline-flex max-w-full ${RING} ${flaeche}`
  const marke = farbe ? ({ '--marke': farbe } as CSSProperties) : undefined
  const klasse = `relative min-h-[52px] min-w-0 items-center gap-2.5 rounded-xl py-1.5 pl-3.5 ${eckKnopf ? 'pr-7' : 'pr-4'} ${href ? PILLE_HOVER : ''} ${form}`
  const inhalt = (
    <>
      {icon && (
        <span className="flex shrink-0 items-center" style={farbe ? { color: farbe } : undefined}>
          {icon}
        </span>
      )}
      <span className={`flex min-w-0 flex-col ${breit ? 'flex-1' : ''}`}>
        <span className={`text-t3 font-semibold ${durchgestrichen ? 'line-through' : ''}`}>{name}</span>
        {unten && <span className="text-t4 text-ak-leise">{unten}</span>}
        {folgt && <span data-link-folgt className="text-t5 text-ak-leise">{folgt}</span>}
        {status}
      </span>
    </>
  )
  const haupt = href ? (
    <a href={href} target="_blank" rel="noreferrer noopener" style={fuss ? undefined : marke} className={klasse} data-voll-deutsch={vollDeutsch || undefined}>
      {inhalt}
    </a>
  ) : (
    <span style={fuss ? undefined : marke} className={klasse} data-voll-deutsch={vollDeutsch || undefined}>
      {inhalt}
    </span>
  )
  const hinweis = hinweisMitKopf(titelKopf, titel)
  const kopf = hinweis ? (
    <Tooltip text={hinweis} seite="oben" className="min-w-0 max-w-full">
      {haupt}
    </Tooltip>
  ) : (
    haupt
  )
  if (fuss) {
    return (
      <div style={marke} className={`relative w-full max-w-full rounded-xl ${RING} ${farbe ? FUSS_RING_MARKE : FUSS_RING}`}>
        {kopf}
        <div className="mx-1 flex items-center gap-1 border-t border-ak-linie pb-1 pt-1">{fuss}</div>
      </div>
    )
  }
  return (
    /* Mit Eckknopf so breit wie die Pille (`w-fit`): in einem Block-Elternteil säße der Knopf sonst am Rand des Bereichs (`tools/pille-eckknopf-messen.ts`). */
    <div className={`relative flex max-w-full items-center gap-1 ${eckKnopf ? 'w-fit' : ''} ${durchgestrichen ? 'opacity-70' : ''}`}>
      {kopf}
      {eckKnopf}
      {aktion}
    </div>
  )
}

/** Sprachzustand eines Wegs: Beleg am Weg, JustWatch-Ton an genau dieser Seite (`jwDeutsch`, sieht aus wie belegt, Herkunft im Hover), Hinweis laut JustWatch, nur Untertitel (die Quelle nennt nur den Originalton) oder offen. */
export type DubStatusArt = 'belegt' | 'jwDeutsch' | 'justwatch' | 'schwester' | 'annahme' | 'anbieter' | 'omu' | 'offen'

/** `stand` steht nur, wo die Angabe von JustWatch stammt (Datum des Abrufs). */
export function statusArt(dub: boolean | undefined, stand?: string): DubStatusArt {
  if (dub) return 'belegt'
  return stand ? 'justwatch' : 'offen'
}

/** Form der Blase oben rechts an der Pille; ihr Ring hat die Farbe des Kastens (`--kasten`), damit sie wie ausgeschnitten wirkt. */
const BLASE = 'absolute -right-0.5 -top-3.5 inline-flex h-5 items-center whitespace-nowrap rounded-full px-2 text-t5 font-bold ring-2 ring-[color:var(--kasten,transparent)]'

/* Der unsichtbare Zwilling ohne Höhe (Text nur per ::before, damit textContent ihn nicht doppelt zählt) gibt der Pille mindestens die Breite ihrer Blase; sonst ragt die rechtsbündige Blase an schmalen Pillen (Joyn) links heraus. */
function BlasenZwilling({ text }: { text: string }) {
  return <span aria-hidden data-blase-zwilling={text} className="invisible block h-0 overflow-hidden whitespace-nowrap px-2 text-t5 font-bold before:content-[attr(data-blase-zwilling)]" />
}

/** Wahr, wenn der Kopf des Kastens „Sprache offen“ schon sagt (`kasten-marke.tsx`). */
export const KopfSagtOffen = createContext(false)

/**
 * Das Schild an der Pille — nur bei Abweichung (`schildSichtbar`). Voll deutsch trägt kein sichtbares Schild; ein unsichtbarer Text
 * („Deutsche Synchro“, Vorlesen) und `data-beleg` bleiben, der Beleg-Hinweis steht im Tooltip der Pille (`wege-zeilen.tsx`).
 * `teilweise` ist der Bereich der deutschen Folgen („1–155“) einer nur zum Teil deutschen Pille.
 */
export function DubStatus({ art, beleg, teilweise }: { art: DubStatusArt | 'nurOmu'; beleg?: BelegAngabe; teilweise?: string }) {
  const { t } = useLang()
  const kopfOffen = useContext(KopfSagtOffen)
  const schild: SchildArt = teilweise && istVollDeutsch(art) ? 'teilweise' : art
  const belegAttr = art === 'belegt' || art === 'jwDeutsch' ? belegArt(art, beleg) : undefined
  if (!schildSichtbar(schild, kopfOffen)) {
    return istVollDeutsch(art) ? <span data-beleg={belegAttr} className="sr-only">{t('detail.statusDeutschLeise')}</span> : null
  }
  const text = schild === 'teilweise' ? t('detail.statusTeilweise', { bereiche: teilweise! }) : schild === 'nurOmu' ? t('detail.statusNurOmu') : t(STATUS_TEXT[schild as Exclude<DubStatusArt, 'omu'>])
  const klasse = schild === 'teilweise' || schild === 'nurOmu' ? SCHILD_KLASSE[schild] : STATUS_KLASSE[schild as Exclude<DubStatusArt, 'omu'>]
  /* Das Schild „Deutsch Fg. …“ trägt den Beleg-Hinweis (Hover, Tastatur, Antippen: `Tooltip`); die anderen Schilder erklärt die Legende darunter. */
  const sichtbar = schild === 'teilweise' && belegAttr ? <Tooltip text={belegText(art as 'belegt' | 'jwDeutsch', beleg, t)} seite="oben" bleibtOffen>{text}</Tooltip> : text
  return (
    <>
      <span data-beleg={belegAttr} className={`${BLASE} ${klasse}`}>
        {sichtbar}
      </span>
      <BlasenZwilling text={text} />
    </>
  )
}

/**
 * **Ab wann, an der Stelle des Deutsch-Zeichens** (Daniel, 09.12.2026, Banana Fish auf Netflix: „das datum in grau, ist zu unscheinbar
 * … beides kann nie gleichzeitig existieren"). Gleiche Form wie `DubStatus`, in der Akzentfarbe; vorgelesen wird das volle Datum.
 */
export function AbBlase({ ab }: { ab: AbAngabe }) {
  return (
    <>
      <span data-ab-blase role="img" aria-label={ab.vorlesen} className={`${BLASE} bg-ak-akzent text-ak-auf-akzent`}>
        <span aria-hidden>{ab.text}</span>
      </span>
      <BlasenZwilling text={ab.text} />
    </>
  )
}

/** Sichtbarer Kurztext („ab ≈ 10.12.“) und Vorlesetext („ab etwa 10.12.2026“) des Abzeichens. */
export type AbAngabe = { text: string; vorlesen: string }

/** Die Legende unter den Pillen: nur, was dort wirklich vorkommt — ein belegtes „✓ Deutsch“ braucht keine. */
export function legendeFuer(arten: Iterable<DubStatusArt>, geschaetzt: boolean, t: Translate, ohneAngabe = false): string | undefined {
  const da = new Set(arten)
  const saetze = [
    da.has('justwatch') ? t('detail.legendeJustwatch') : '',
    da.has('schwester') ? t('detail.legendeSchwester') : '',
    da.has('annahme') ? t('detail.legendeAnnahme') : '',
    da.has('anbieter') ? t('detail.legendeAnbieter') : '',
    ohneAngabe ? t('detail.legendeOhneAngabe') : '',
    geschaetzt ? t('detail.legendeGeschaetzt') : '',
  ].filter(Boolean)
  return saetze.length ? saetze.join(' ') : undefined
}
