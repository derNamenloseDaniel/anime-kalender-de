import { TITEL_START_ELEMENT } from '../shared/titel-start.ts'
import { CARTOON_SEITEN_MUSTER } from '../shared/cartoon-seiten.ts'

/**
 * **Ein Titel in der Raute (`#/woche?t=<ak>`, `#/datenbank?t=<ak>`) startet aus seiner Titelseite** (26.12.2026). Vorher wartete das Panel auf die vollen Dateien
 * (rund 500 KB) und lud erst danach sein Paket: LCP am Handy rund 7 s, unter `/t/<ak>/` 0,9 s.
 *
 * Das Vorlade-Skript im Kopf (`vite-vorladen.ts`) holt die kleine Seite `/t/<ak>/`, sie trägt Name, Kurztext, Adresse des größten Bilds und die Startdaten des
 * Panels (`shared/titel-start.ts`), und lädt das Panel-Paket neben dem Bündel. Die App liest beides aus `window.__akTitelSeite` (`web/src/lib/geholte-titelseite.ts`).
 * Cartoons stehen unter ihrem Namen: Die Adresse nennt `cartoon-seiten/`, auch für zusammengelegte. Bei den übrigen zusammengelegten
 * Titeln liegt unter der alten Adresse eine Weiterleitung, ihr `canonical` nennt die neue. Gibt es keine Seite (Titel ohne Synchro, 404), lädt das Skript sofort
 * die vollen Dateien vor, und die App startet wie vorher.
 *
 * Der Block steht zwischen Marken: Titelseiten tragen ihre Daten selbst, dort nimmt ihn `ohneReiterListen` heraus (4.500 Kopien).
 */
export const TITEL_BLOCK = /\/\*titel>\*\/[\s\S]*?\/\*<titel\*\//g

/** Welche Adressen das betrifft: Woche oder Datenbank mit einer Kennung in der Raute, die nicht schon die der Seite ist. Setzt `fremd` und tut, als trüge die Seite den Titel. */
export const TITEL_WEICHE = `/*titel>*/if (mitPanel && !dabei && /^-?\\d+$/.test(q.get('t') || '')) { fremd = q.get('t'); dabei = true; }/*<titel*/`

/** Das Panel-Paket, nach den Vorlade-Links: Die Startdaten gehen vor. */
export const titelPakete = (panel: string[]): string => `/*titel>*/if (fremd) ${JSON.stringify(panel)}.forEach(paket);/*<titel*/`

/** Holt die Seite, vor allem anderen: Steht sie vor dem Bündel da, nennt schon das Gerüst Name und Kurztext (`useVorgerendert`). */
export function titelHolen(base: string): string {
  return `/*titel>*/
        if (fremd) (function (t) {
          function text(r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }
          function hole(pfad, letzte) {
            return fetch(pfad).then(text).then(function (html) {
              var s = new DOMParser().parseFromString(html, 'text/html'), neu = s.querySelector('link[rel=canonical]');
              if (s.getElementById(${JSON.stringify(TITEL_START_ELEMENT)})) return s;
              if (letzte || !neu) throw new Error('ohne Startdaten');
              return hole(new URL(neu.href).pathname, true);
            });
          }
          function adresse() {
            if (t > 0) return Promise.resolve(t);
            return fetch(A[${JSON.stringify(CARTOON_SEITEN_MUSTER)}].replace('/0.json', '/' + t.slice(-1) + '.json')).then(text).then(function (d) {
              var seite = JSON.parse(d)[-t];
              if (!seite) throw new Error('ohne Seite');
              return seite;
            });
          }
          var w = window.__akTitelSeite = { da: adresse().then(function (a) { return hole(${JSON.stringify(base)} + 't/' + a + '/'); }) };
          w.da.then(function (s) {
            w.seite = s;
            s.querySelectorAll('link[rel=preconnect],link[rel=preload][as=image]').forEach(function (l) { document.head.appendChild(document.importNode(l, true)); });
          }).catch(function () { voll.filter(function (n) { return nimm.indexOf(n) < 0; }).forEach(daten); });
        })(fremd);
        /*<titel*/`
}
