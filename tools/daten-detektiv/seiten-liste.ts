/** Die Regeln des Seiten-Detektivs in einer Liste (`tools/seiten-detektiv.ts`). Neue Invariante: hier eintragen. */
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'
import type { Regel } from './regel.ts'
import { faelligUnbestaetigt } from './regeln-seite-faellig.ts'
import { handbelegOhneWeg } from './regeln-seite-handbeleg.ts'
import { wegOhneBeleg, alleFolgenOhneGesehenBis, erstausgabeAmSelbenTag, katalogBelegWirktNicht, wegIstSuchadresse } from './regeln-seite.ts'
import { aboGegenKalender, newsGegenKalender } from './regeln-seite-abo.ts'
import { erstmalsTrotzGeschichte, geschichteGegenBestand } from './regeln-seite-geschichte.ts'
import { gruppeGegenKasten, kachelNenntKeinenStream, kastenVerneint, sucheFindetNameNicht, ueberschriftGegenPille } from './regeln-seite-datenbank.ts'
import { gesehenBisFalsch, kalenderknopfOhneTermin, verpasstGegenPanel } from './regeln-seite-meldungen.ts'
import { anbieterVomNamensvetter } from './regeln-seite-namensvetter.ts'
import { discZeileGegenKalender, erstausgabeNachPille, kanalVorAnbieter, pilleMehrAlsKasten } from './regeln-seite-panel.ts'
import { reiterGegenKasten } from './regeln-seite-reiter.ts'
import { neuTrotzRueckkehr } from './regeln-seite-rueckkehr.ts'
import { fremdeSkripte } from './regeln-seite-skripte.ts'
import { satzOhneAngabe, synchroTrotzOffen } from './regeln-seite-sprache.ts'
import { verpasstVerschwindet } from './regeln-seite-verpasst.ts'
import { startNieGemessen, tonNurAngenommen } from './regeln-seite-ungemessen.ts'
import { wegUnterVollmeldung } from './regeln-seite-vollmeldung.ts'
import { startTrotzFruehererFassung } from './regeln-seite-wiederholung.ts'
import { verpasstBeimErscheinen, verpasstImTageslauf, widerspruchNachDemTermin } from './regeln-seite-zeit.ts'
import { anbieterOderZielMehrfach } from './regeln-seite-ziel.ts'

/** Kennungen, die nur messen (Bestandsliste, kein Urteil): sie stehen im Sammel-Issue, lösen aber keine Meldung aus. */
export const MESSUNG = new Set(['DD-30', 'DD-64'])

/** Rundgang vom 22.12.2026: Datenbank, Panel, Disc, Suche, Abo und News gegeneinander (`docs/wissen/daten-detektiv/seiten-detektiv-rundgang.md`). */
const regelnRundgang = (b: Bestand): Regel[] => [
  ueberschriftGegenPille(b), gruppeGegenKasten(b), kastenVerneint(b), sucheFindetNameNicht(b), discZeileGegenKalender(b), erstausgabeNachPille(b),
  kanalVorAnbieter(b), kachelNenntKeinenStream(b), pilleMehrAlsKasten(b), aboGegenKalender(b), newsGegenKalender(b),
]

/** Daniels Meldungen vom 22.12.2026 (`docs/wissen/daten-detektiv/seiten-detektiv-meldungen.md`). */
const regelnMeldungen = (b: Bestand): Regel[] => [verpasstGegenPanel(b), anbieterOderZielMehrfach(b), kalenderknopfOhneTermin(b), gesehenBisFalsch(b)]

/** Zweiter Rundgang (23.12.2026): an kommenden Zeitpunkten gerechnet (`docs/wissen/daten-detektiv/seiten-detektiv-zeit.md`). */
const regelnZeit = (b: Bestand): Regel[] => [verpasstBeimErscheinen(b), widerspruchNachDemTermin(b), verpasstVerschwindet(b), verpasstImTageslauf(b)]

export const regelnSeite = (b: Bestand): Regel[] => [alleFolgenOhneGesehenBis(b), reiterGegenKasten(b), wegIstSuchadresse(b), wegOhneBeleg(b), katalogBelegWirktNicht(b), erstausgabeAmSelbenTag(b), ...regelnRundgang(b), ...regelnMeldungen(b), ...regelnZeit(b), startTrotzFruehererFassung(b), neuTrotzRueckkehr(b), startNieGemessen(b), tonNurAngenommen(b), wegUnterVollmeldung(b), faelligUnbestaetigt(b), handbelegOhneWeg(b), erstmalsTrotzGeschichte(b), synchroTrotzOffen(b), geschichteGegenBestand(b), anbieterVomNamensvetter(b), fremdeSkripte(b), satzOhneAngabe(b)]
