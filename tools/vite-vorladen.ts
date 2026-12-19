import { DB_KOPF_DATEI } from '../shared/datenbank-kopf.ts'
import { SAISON_KOPF_DATEI } from '../shared/saison-kopf.ts'
import { KACHEL_DATEI } from '../shared/wochen-kacheln.ts'
import { datenAdresse } from '../web/src/lib/daten-adresse.ts'

/**
 * Das Vorladen der Startdaten im `<head>` (Vite-Plugin `daten-vorladen`, Begründung in `vite.config.ts`).
 *
 * Welche Dateien der Erstaufruf braucht, hängt von der Adresse ab, die erst im Browser feststeht: Die Wochenansicht startet aus
 * `woche-kacheln.json` (`web/src/lib/start-daten.ts`), die Datenbank in ihrer Vorgabe aus `datenbank-kopf.json`, jede andere Adresse aus den drei vollen Dateien. Ein kleines Skript im Kopf entscheidet
 * das vor dem ersten Byte des Bündels — dieselbe Regel wie die App (Wochenansicht, kein Titel, keine Suche, Datum und heute in der
 * Woche des Baus; Datenbank ohne jeden Zusatz in der Adresse, ohne gemerkte Staffel-Zusammenfassung und ohne eingeschaltetes Ecchi, heute am Tag des Baus oder am Tag danach)
 * und die Saison (Reiter „Jetzt“, ohne Titel) aus `saison-kopf.json` samt `saison.json`, solange heute im Fenster der Kopfdatei liegt (`saisonKopfFenster`),
 * und teilt sie der App als `window.__akWoche`, `window.__akDbKopf` bzw. `window.__akSaison` mit — die App holt dann nicht erst die kleine Datei, um festzustellen, dass
 * sie nicht reicht. Fehlt die Angabe (Entwicklungsserver), entscheidet die App selbst.
 */
const VOLL = ['meta', 'titles-core', 'releases', 'events']
const WOCHE = ['meta', KACHEL_DATEI]
const DATENBANK = ['meta', DB_KOPF_DATEI]
const SAISON = ['meta', SAISON_KOPF_DATEI]
/** Dazu holt der Reiter „Jetzt“ der Saison `saison.json` (Japan-Starttage, Katalog); ohne sie wartet die erste Karte auf einen eigenen Abruf nach dem Bündel. */
const SAISON_DAZU = ['saison']

type Fenster = { von: string; bis: string }
type VorladeOptionen = { base: string; kennungen: Record<string, string>; ersatz: string; woche?: Fenster; datenbank?: Fenster; saison?: Fenster }

export function vorladeSkript(opt: VorladeOptionen): string {
  const { base, kennungen, ersatz, woche, datenbank, saison } = opt
  const adressen = Object.fromEntries([...VOLL, ...WOCHE, ...DATENBANK, ...SAISON, ...SAISON_DAZU, UMLEITUNG].map((n) => [n, datenAdresse(base, `${n}.json`, kennungen, ersatz)]))
  if (saison === undefined) delete adressen[SAISON_KOPF_DATEI] // nicht eingecheckt, ohne `schreibeSaisonKopf` keine Kennung: der Ersatz-Stempel fiele in `daten-adressen-pruefen` auf (PR 7442)
  return `<script>
      (function () {
        var A = ${JSON.stringify(adressen)}, voll = ${JSON.stringify(VOLL)}, teil = ${JSON.stringify(WOCHE)}, db = ${JSON.stringify(DATENBANK)}, sa = ${JSON.stringify([...SAISON, ...SAISON_DAZU])}, nimm = voll;
        try {
          var W = ${JSON.stringify(woche ?? null)}; var K = ${JSON.stringify(datenbank ?? null)}; var S = ${JSON.stringify(saison ?? null)};
          var h = location.hash.replace(/^#\\/?/, '').split('?'), q = new URLSearchParams(h[1] || '');
          var heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }), d = q.get('d') || heute;
          var eigenerTitel = /\\/t\\/\\d+\\/?$/.test(location.pathname);
          if (W && !eigenerTitel && ['', 'woche', 'agenda', 'favoriten'].indexOf(h[0]) >= 0 && !q.get('t') && !(q.get('q') || '').trim() && d >= W.von && d <= W.bis && heute >= W.von && heute <= W.bis) nimm = teil;
          else if (K && !eigenerTitel && h[0] === 'datenbank' && !h[1] && heute >= K.von && heute <= K.bis && localStorage.getItem('groupSeasons') !== '1' && localStorage.getItem('ecchiZeigen') !== '1') nimm = db;
          else if (S && !eigenerTitel && h[0] === 'saison' && !q.get('t') && (!q.get('s') || q.get('s') === 'jetzt') && heute >= S.von && heute <= S.bis) nimm = sa;
        } catch (e) {}
        window.__akWoche = nimm === teil;
        window.__akDbKopf = nimm === db;
        window.__akSaison = nimm === sa;
        var uk = /\\/t\\/\\d+\\/?$/.test(location.pathname) || /[?&]t=-?\\d+/.test(location.hash);
        try { uk = uk || ${JSON.stringify(UMLEITUNG_SPEICHER)}.some(function (k) { return localStorage.getItem(k) !== null; }); } catch (e) {}
        (uk ? [${JSON.stringify(UMLEITUNG)}].concat(nimm) : nimm).forEach(function (n) {
          var l = document.createElement('link');
          l.rel = 'preload'; l.as = 'fetch'; l.crossOrigin = 'anonymous'; l.href = A[n];
          document.head.appendChild(l);
        });
      })();
    </script>`
}

/**
 * `ak-umleitung.json` (`web/src/lib/ak-umleitung.ts`) hält das erste Rendern an, wenn die Adresse einen Titel trägt oder gemerkte Listen im Speicher liegen (N-645).
 * Ohne Vorladen startet der Abruf erst, wenn das Bündel läuft, und teilt sich dann die Leitung mit den großen Dateien; er steht deshalb als erster in der Reihe.
 * Der Speicher-Test entspricht `LISTEN` und `KARTEN` dort, die Adress-Muster `adresseHatTitel` in `ak-umleiten.ts`.
 */
const UMLEITUNG = 'ak-umleitung'
const UMLEITUNG_SPEICHER = ['favorites', 'hidden', 'favorites:seit', 'gesehenBis']
