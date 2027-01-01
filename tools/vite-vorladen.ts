import { ANSICHT_SEITEN } from '../shared/ansicht-seiten.ts'
import { DB_KOPF_DATEI } from '../shared/datenbank-kopf.ts'
import { REISE_SCHLUESSEL } from '../shared/entdecken-mosaik.ts'
import { SAISON_KOPF_DATEI } from '../shared/saison-kopf.ts'
import { NEWS_REST } from '../shared/news-teil.ts'
import { START_KOEPFE, type KopfAnsicht } from '../shared/start-koepfe.ts'
import { TERMIN_DUENN_DATEI } from '../shared/termin-duenn.ts'
import { NAECHSTE_WOCHE, WOCHE_REST, WOCHE_START } from '../shared/wochen-teil.ts'
import { datenAdresse } from '../web/src/lib/daten-adresse.ts'
import { NUR_META } from '../web/src/lib/routen-daten.ts'
import { CARTOON_SEITEN_MUSTER } from '../shared/cartoon-seiten.ts'
import { TITEL_BLOCK, TITEL_WEICHE, titelHolen, titelPakete } from './vite-vorladen-titel.ts'
import type { PaketGruppe } from './vite-vorladen-pakete.ts'

/**
 * Das Vorladen der Startdaten im `<head>` (Vite-Plugin `daten-vorladen`, Begründung in `vite.config.ts`).
 *
 * Welche Dateien der Erstaufruf braucht, hängt von der Adresse ab, die erst im Browser feststeht: Die Wochenansicht startet aus
 * `woche-start.json` (`web/src/lib/start-daten.ts`), die Datenbank in ihrer Vorgabe aus `datenbank-kopf.json`, jede andere Adresse aus den drei vollen Dateien. Ein kleines Skript im Kopf entscheidet
 * das vor dem ersten Byte des Bündels — dieselbe Regel wie die App (Wochenansicht, kein Titel, keine Suche, Datum und heute in der
 * Woche des Baus; Datenbank ohne jeden Zusatz in der Adresse, ohne gemerkte Staffel-Zusammenfassung und ohne eingeschaltetes Ecchi, heute am Tag des Baus oder am Tag danach)
 * und die Saison (Reiter „Jetzt“, ohne Titel) aus `saison-kopf.json` samt `saison.json`, solange heute im Fenster der Kopfdatei liegt (`saisonKopfFenster`),
 * und teilt sie der App als `window.__akWoche`, `window.__akDbKopf` bzw. `window.__akSaison` mit — die App holt dann nicht erst die kleine Datei, um festzustellen, dass
 * sie nicht reicht. Fehlt die Angabe (Entwicklungsserver), entscheidet die App selbst.
 *
 * Beginnt vor dem nächsten Bau eine neue Woche, gilt ab Montag 0 Uhr das zweite Dateipaar (`NAECHSTE_WOCHE`): `naechsteSkript` tauscht Fenster und Dateien, alle Regeln bleiben.
 *
 * Eine Titelseite, die ihren Titel selbst trägt (`window.__akTitelStart`, `pipeline/lib/titel-start-seite.ts`), holt die vollen Dateien nicht vor: nur `meta.json` und,
 * wenn Datum und heute in der Woche des Baus liegen, die Wochen-Datei für die Ansicht hinter dem Panel (`web/src/lib/titel-start.ts`). Dasselbe gilt für einen Titel
 * in der Raute von Woche und Datenbank, dessen Seite das Skript holt (`vite-vorladen-titel.ts`).
 *
 * Den Reiter nennt die Raute oder, bei leerer Raute, der Pfad (`/saison/`, wie `parseHash`). Bis 26.12.2026 las das Skript nur die Raute und hielt jede Seite eines Reiters
 * für die Woche: Sie holte die Wochen-Datei umsonst und erst nach dem Bündel die vollen Dateien (LCP 5 bis 6 s). „News“ und „Entdecken“ starten aus ihrer Kopfdatei
 * (`window.__akKopf`, `web/src/lib/ansicht-start.ts`), Ansichten ohne Titeldaten aus `meta.json` allein (`NUR_META`; „Verpasst?“ mit Favoriten braucht alles).
 * Das Paket der Ansicht (`pakete`) lädt neben dem Bündel statt danach (nicht unter einem Panel: dort zählt dessen Bild zuerst), ebenso ihr größtes Bild (`kopfBilder`).
 */
/** Die vollen Dateien; die Termine dünn, sobald der Bau sie so führt (`ladeTermine` in `web/src/lib/data.ts`, dieselbe Bedingung). */
const vollAus = (kennungen: Record<string, string>): string[] => ['meta', 'titles-core', 'releases', `${TERMIN_DUENN_DATEI}.json` in kennungen ? TERMIN_DUENN_DATEI : 'events']
const WOCHE = ['meta', WOCHE_START]
const DATENBANK = ['meta', DB_KOPF_DATEI]
const SAISON = ['meta', SAISON_KOPF_DATEI]
/** Dazu holt der Reiter „Jetzt“ der Saison `saison.json` (Japan-Starttage, Katalog); ohne sie wartet die erste Karte auf einen eigenen Abruf nach dem Bündel. */
const SAISON_DAZU = ['saison']
/** Kopfdatei je Ansicht, bei „News“ mit den Meldungen; „Entdecken“ holt seinen Pool selbst, wenn die Einleitung steht. */
const KOEPFE: Record<KopfAnsicht, string[]> = { news: ['meta', START_KOEPFE.news], entdecken: ['meta', START_KOEPFE.entdecken] }

type Fenster = { von: string; bis: string }
export type KopfBild = { src: string; srcSet?: string; sizes?: string }
/** Das größte Bild einer Ansicht aus der Kopfdatei; mit Tag nur an diesem (`''`: immer). */
export type KopfBilder = Partial<Record<KopfAnsicht, [tag: string, bild: KopfBild][]>>
type VorladeOptionen = { base: string; kennungen: Record<string, string>; ersatz: string; woche?: Fenster; datenbank?: Fenster; saison?: Fenster; bilder?: KopfBild[]; bilderMorgen?: KopfBild[]; pakete?: PaketGruppe[]; kopfBilder?: KopfBilder; panel?: string[]; newsErst?: Fenster; wocheErst?: Fenster; wocheNaechste?: Fenster & { erst?: Fenster } }

export function vorladeSkript(opt: VorladeOptionen): string {
  const { base, kennungen, ersatz, woche, datenbank, saison, bilder = [], bilderMorgen = [], pakete = [], kopfBilder = {}, panel = [], newsErst, wocheErst, wocheNaechste } = opt
  const voll = vollAus(kennungen)
  /* Nur Kopfdateien, die der Bau geschrieben hat: ohne Kennung kein Link (wie bei der Saison). */
  const koepfe = Object.fromEntries(Object.entries(KOEPFE).filter(([a]) => kennungen[`${START_KOEPFE[a as KopfAnsicht]}.json`]))
  const adressen = Object.fromEntries([...voll, ...WOCHE, ...DATENBANK, ...SAISON, ...SAISON_DAZU, ...Object.values(koepfe).flat(), ...(newsErst ? [NEWS_REST] : []), ...(wocheErst ? [WOCHE_REST] : []), ...(wocheNaechste ? [NAECHSTE_WOCHE.start] : []), ...(wocheNaechste?.erst ? [NAECHSTE_WOCHE.rest] : []), CARTOON_SEITEN_MUSTER, UMLEITUNG].map((n) => [n, datenAdresse(base, `${n}.json`, kennungen, ersatz)]))
  if (saison === undefined) delete adressen[SAISON_KOPF_DATEI] // nicht eingecheckt, ohne `schreibeSaisonKopf` keine Kennung: der Ersatz-Stempel fiele in `daten-adressen-pruefen` auf (PR 7442)
  return `<script>
      (function () {
        var A = ${JSON.stringify(adressen)}, voll = ${JSON.stringify(voll)}, teil = ${JSON.stringify(WOCHE)}, db = ${JSON.stringify(DATENBANK)}, sa = ${JSON.stringify([...SAISON, ...SAISON_DAZU])}, koepfe = ${JSON.stringify(koepfe)}, kopfBilder = ${JSON.stringify(kopfBilder).replace(/</g, '\\u003c')}, pakete = ${JSON.stringify(pakete)}, nimm = voll, dazu = [], kopf = '', fremd = '';
        function paket(p) {
          var l = document.createElement('link');
          if (/\\.css$/.test(p)) { l.rel = 'preload'; l.as = 'style'; } else l.rel = 'modulepreload';
          l.crossOrigin = ''; l.href = p;
          document.head.appendChild(l);
        }
        function daten(n) {
          var l = document.createElement('link');
          l.rel = 'preload'; l.as = 'fetch'; l.crossOrigin = 'anonymous'; l.href = A[n];
          document.head.appendChild(l);
        }
        try {
          var W = ${JSON.stringify(woche ?? null)}; var K = ${JSON.stringify(datenbank ?? null)}; var S = ${JSON.stringify(saison ?? null)};
          var h = location.hash.replace(/^#\\/?/, '').split('?'), q = new URLSearchParams(h[1] || '');
          var seite = location.pathname.slice(${base.length}).replace(/\\/$/, '');
          if (!h[0] && ${JSON.stringify(ANSICHT_SEITEN)}.indexOf(seite) >= 0) h[0] = seite;
          var heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }), d = q.get('d') || heute;
${naechsteSkript(wocheNaechste)}          var eigenerTitel = /\\/t\\/\\d+\\/?$/.test(location.pathname);
          var kalender = ['', 'woche', 'agenda', 'favoriten'].indexOf(h[0]) >= 0;
          var mitPanel = kalender || h[0] === 'datenbank';
          var dabei = mitPanel && window.__akTitelStart && (q.get('t') || eigenerTitel && location.pathname.split('/t/')[1].replace('/', '')) == window.__akTitelStart;
          ${TITEL_WEICHE}
          if (dabei) nimm = ['meta'];
          if (W && (dabei || !eigenerTitel && !q.get('t')) && kalender && !(q.get('q') || '').trim() && d >= W.von && d <= W.bis && heute >= W.von && heute <= W.bis) nimm = teil;
          else if (K && !eigenerTitel && h[0] === 'datenbank' && !h[1] && heute >= K.von && heute <= K.bis && localStorage.getItem('groupSeasons') !== '1' && localStorage.getItem('ecchiZeigen') !== '1') nimm = db;
          else if (S && !eigenerTitel && h[0] === 'saison' && !q.get('t') && (!q.get('s') || q.get('s') === 'jetzt') && heute >= S.von && heute <= S.bis) nimm = sa;
          else if (!eigenerTitel && !q.get('t')) {
            if (${JSON.stringify(NUR_META)}.indexOf(h[0]) >= 0 && (h[0] !== 'verpasst' || !/\\d/.test(localStorage.getItem('favorites') || ''))) nimm = ['meta'];
            else if (koepfe[h[0]] && (h[0] !== 'entdecken' || localStorage.getItem('ecchiZeigen') !== '1' && localStorage.getItem(${JSON.stringify(REISE_SCHLUESSEL)}) === null)) nimm = koepfe[kopf = h[0]];
          }
${newsRestSkript(newsErst)}${wochenRestSkript(wocheErst, wocheNaechste)}          if (!q.get('t')) ((pakete.filter(function (g) { return g[0].indexOf(h[0]) >= 0; })[0] || [])[1] || []).forEach(paket);
        } catch (e) {}
        window.__akWoche = nimm === teil;
        window.__akDbKopf = nimm === db;
        window.__akSaison = nimm === sa;
        window.__akKopf = kopf;
        function bild(b) {
          var l = document.createElement('link');
          l.rel = 'preload'; l.as = 'image'; l.href = b.src; l.setAttribute('fetchpriority', 'high');
          if (b.srcSet) { l.setAttribute('imagesrcset', b.srcSet); l.setAttribute('imagesizes', b.sizes || '100vw'); }
          document.head.appendChild(l);
        }
        (kopfBilder[kopf] || []).forEach(function (x) { if (!x[0] || x[0] === heute) bild(x[1]); });
        var uk = /\\/t\\/\\d+\\/?$/.test(location.pathname) || /[?&]t=-?\\d+/.test(location.hash);
        try { uk = uk || ${JSON.stringify(UMLEITUNG_SPEICHER)}.some(function (k) { return localStorage.getItem(k) !== null; }); } catch (e) {}
${bilderSkript(bilder, bilderMorgen)}        ${titelHolen(base)}
        (uk ? [${JSON.stringify(UMLEITUNG)}].concat(nimm) : nimm).concat(dazu).forEach(daten);
        ${titelPakete(panel)}
      })();
    </script>`.replace(/\n +/g, '\n') // ohne Einrückung: 95 B gepackt je Seite
}

/**
 * Mit Favoriten oder an einem Tag, für den die großen Kacheln nicht feststehen, wartet „News“ auf alle Meldungen (`newsZumStart` in `web/src/lib/ansicht-start.ts`):
 * Dann holt das Skript auch `news-rest.json`. Ohne geteilte Kopfdatei leer.
 */
const newsRestSkript = (erst: Fenster | undefined): string =>
  erst ? `          if (kopf === 'news' && (heute < '${erst.von}' || heute > '${erst.bis}' || /\\d/.test(localStorage.getItem('favorites') || ''))) nimm = nimm.concat('${NEWS_REST}');
` : ''

/**
 * Steht heute nicht ganz in der Startdatei oder ist der Kalender gefiltert, wartet die Woche auf beide Teile (`erstReicht` in `web/src/lib/wochen-rest.ts`): Dann holt das
 * Skript auch `woche-rest.json`. Nicht hinter einem Panel, dort zählt dessen Bild zuerst. Ohne geteilte Woche leer. Im Zweifel nimmt der Test zu viel mit, nie zu wenig.
 */
const FILTER_SPEICHER = ['vorlieben', 'vorlieben.kalender', 'vorlieben.kalender.listen']
const wochenRestSkript = (erst: Fenster | undefined, naechste: VorladeOptionen['wocheNaechste']): string =>
  erst || naechste?.erst ? `          var E = ${restWahl(erst, naechste)};
          if (E && nimm === teil && !dabei && (heute < E[0] || heute > E[1] || localStorage.getItem('tvAus') === '1' || localStorage.getItem('ecchiZeigen') === '1' || Array.from(q.keys()).some(function (k) { return k !== 'd'; }) || ${JSON.stringify(FILTER_SPEICHER)}.some(function (k) { return /true|\\[["\\d]|"minScore":[1-9]/.test(localStorage.getItem(k) || ''); }))) dazu = [E[2]];
` : ''

/** Von, bis und Datei des Rests, je nachdem, welche Woche läuft; `null`, wenn sie ganz in ihrer Startdatei steht. */
function restWahl(erst: Fenster | undefined, naechste: VorladeOptionen['wocheNaechste']): string {
  const eine = (e: Fenster | undefined, datei: string): string => (e ? JSON.stringify([e.von, e.bis, datei]) : 'null')
  const jetzt = eine(erst, WOCHE_REST)
  return naechste ? `heute < '${naechste.von}' ? ${jetzt} : ${eine(naechste.erst, NAECHSTE_WOCHE.rest)}` : jetzt
}

/** Ab dem Montag nach der Woche des Baus startet der Kalender aus dem zweiten Dateipaar; danach gilt alles wie mit dem ersten. */
const naechsteSkript = (n: VorladeOptionen['wocheNaechste']): string =>
  n ? `          if (heute >= '${n.von}') { W = ${JSON.stringify({ von: n.von, bis: n.bis })}; teil = ${JSON.stringify(['meta', NAECHSTE_WOCHE.start])}; }
` : ''

/** Die Startseite ohne die Kommentare ihres Quelltexts (sie gingen an jeden Besucher und standen in jeder Titelseite); die Marken `social:` braucht `pipeline/build-share-pages.ts`. */
export const ohneKommentare = (html: string): string => html.replace(/\n *<!--(?! social:)[^]*?-->/g, '')

/**
 * Das HTML einer Titelseite ohne die Listen der Reiter (Kopfdateien, Bilder, Pakete; rund 2 KB) und ohne das Holen einer fremden Titelseite: Die Seite öffnet ihren Titel
 * über der Woche und braucht beides nie, es stünde dort aber 4.500-mal. Der übrige Ablauf bleibt gleich.
 */
export const ohneReiterListen = (html: string): string => html.replace(TITEL_BLOCK, '').replace(/koepfe = \{.*\}, kopfBilder = \{.*\}, pakete = \[.*\], nimm = voll/, 'koepfe = {}, kopfBilder = {}, pakete = [], nimm = voll')

/**
 * `ak-umleitung.json` (`web/src/lib/ak-umleitung.ts`) hält das erste Rendern an, wenn die Adresse einen Titel trägt oder gemerkte Listen im Speicher liegen (N-645).
 * Ohne Vorladen startet der Abruf erst, wenn das Bündel läuft, und teilt sich dann die Leitung mit den großen Dateien; er steht deshalb als erster in der Reihe.
 * Der Speicher-Test entspricht `LISTEN` und `KARTEN` dort, die Adress-Muster `adresseHatTitel` in `ak-umleiten.ts`.
 */
const UMLEITUNG = 'ak-umleitung'
const UMLEITUNG_SPEICHER = ['favorites', 'hidden', 'favorites:seit', 'gesehenBis']

/**
 * Die Kachelbilder der Datenbank im Kopf der Seite (N-843, 20.12.2026): Lighthouse (Lantern) fand das LCP-Bild erst, wenn das Bündel gelaufen war (Anfrage bei rund 3,5 s,
 * „Request is discoverable in initial document: false“), das Bild kam eine Kette später als nötig. Wählt das Skript die Kopfdatei der Datenbank (`nimm === db`), holt es
 * das erste Kachelbild gleich mit, mit hohem Vorrang und mit demselben `srcset` und `sizes` wie die Kachel (`kopfBilder`), sonst lädt der Browser das Bild doppelt.
 * Das zweite folgt erst danach (`kachel-bild.ts`), liegt aber oft auf einem anderen Rechner (AniList, TMDB): Dorthin steht die Verbindung dann schon.
 * Nicht bei Titel in der Adresse oder gemerkten Listen (`uk`): dann kann die erste Karte eine andere sein (versteckte Titel). Leer ohne Bilder.
 * `morgen`: die Bilder der ersten Karten am Folgetag des Baus; sie stehen nur im Skript, wenn sie andere sind.
 */
function bilderSkript(bilder: KopfBild[], morgen: KopfBild[]): string {
  if (bilder.length === 0) return ''
  const text = (b: KopfBild[]): string => JSON.stringify(b).replace(/</g, '\\u003c')
  const daten = morgen.length === 0 || text(morgen) === text(bilder) ? text(bilder) : `(heute === K.von ? ${text(bilder)} : ${text(morgen)})`
  return `        if (nimm === db && !uk) ${daten}.forEach(function (b, i) {
          if (!i) return bild(b);
          var l = document.createElement('link');
          l.rel = 'preconnect'; l.href = new URL(b.src).origin;
          document.head.appendChild(l);
        });
`
}
