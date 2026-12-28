/**
 * Stil und Skript des Rohbaus (`ansicht-rohbau.ts`). Beide stehen nur in den Seiten mit Rohbau, nicht im Start-Bündel.
 *
 * Das Skript läuft vor dem ersten Zeichnen und entscheidet, ob der Rohbau gilt. Gilt er nicht, fällt er weg und das Bündel startet sofort. Sonst:
 * - Das Bündel startet, sobald das erste Cover gezeichnet ist, spätestens nach `BUENDEL_FRIST_MS`. Am langsamen Handy ist es dann noch unterwegs, dort wartet niemand.
 * - Der Rohbau geht, wenn die echte Liste da ist und ihr erstes Cover gezeichnet werden kann (hängt es auch hier, sofort); ebenso beim Scrollen, bei einer Fehlermeldung
 *   und nach `ROHBAU_FRIST_MS`.
 * - Ein Tippen davor geht nicht verloren: Es trifft danach dieselbe Stelle der echten Seite.
 */

/** Bis zu dieser Breite stehen die Karten in zwei Spalten (Tailwind `sm`), bis zu dieser Höhe füllen zwei Reihen das Bild. */
export const ROHBAU_BREITE = 640
export const ROHBAU_HOEHE = 960
export const BUENDEL_FRIST_MS = 600
/** Ab dem ersten Zeichnen der App: Kommt die Kopfdatei nicht (`DB_KOPF_FRIST_MS` in `start-daten.ts`: 4 s), stehen danach die vollen Dateien oder das Gerüst. */
export const ROHBAU_FRIST_MS = 8000

/** Über dem Ladeschirm (`web/index.html`); sichtbar macht ihn das Skript. */
export const ROHBAU_STIL = '#ak-rohbau{display:none;position:fixed;inset:0;overflow:hidden;z-index:10000;background:var(--ak-grund)}'

/** Was das Skript von der Seite wissen muss. */
export interface RohbauRegeln {
  /** Der Tag des Baus: Nur an ihm stimmt, was vorn steht. */
  tag: string
  /** Gemerktes, mit dem die Seite anders aussieht: Name im Speicher und Muster, auf das sein Wert passt. */
  ohne?: [schluessel: string, muster: string][]
  /** Name im Speicher und Wert, mit dem der Punkt „ungelesen“ entfällt. */
  gelesen?: [schluessel: string, stand: string]
}

/** Als Text, nicht als Funktion: Der Übersetzer des Baus hängte an `toString()` eigene Helfer an, die es im Browser nicht gibt. Aufruf mit der Adresse des Bündels und den `RohbauRegeln`. */
export const ROHBAU_SKRIPT = `function (p) {
var d = document, h = d.documentElement, r = d.getElementById('ak-rohbau'), bild = r.querySelector('img'), gestartet, fertig, frei, tipp, takt, gilt = false;
function start() {
if (gestartet) return;
gestartet = 1;
var s = d.createElement('script');
s.type = 'module'; s.crossOrigin = ''; s.src = p.buendel;
d.head.appendChild(s);
}
function naechstesBild(f) { requestAnimationFrame(function () { requestAnimationFrame(f); }); }
function weg() {
if (!r) return;
clearInterval(takt);
r.remove();
r = null;
var z = tipp && d.elementFromPoint(tipp[0], tipp[1]);
if (z) z.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: tipp[0], clientY: tipp[1] }));
}
function pruefe() {
if (d.getElementById('ak-fehler') || d.querySelector('#root [role=alert]')) return weg();
if (h.classList.contains('ak-laedt')) return;
frei = frei || Date.now();
var e = d.querySelector('#root img[data-kachel-bild]');
if (Date.now() - frei > ${ROHBAU_FRIST_MS}) return weg();
if (fertig || !e || (bild.complete && !e.complete)) return;
fertig = 1;
var f = function () { naechstesBild(weg); };
e.complete && e.decode ? e.decode().then(f, f) : f();
}
try {
var v = d.querySelector('link[rel=preload][as=image]');
gilt = h.classList.contains('ak-geruest') && bild && v && v.getAttribute('href') === bild.getAttribute('src')
&& innerWidth < ${ROHBAU_BREITE} && innerHeight <= ${ROHBAU_HOEHE} && performance.getEntriesByType('navigation')[0].type === 'navigate'
&& new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }) === p.tag
&& !(p.ohne || []).some(function (o) { return new RegExp(o[1]).test(localStorage.getItem(o[0]) || ''); });
if (p.gelesen && localStorage.getItem(p.gelesen[0]) === p.gelesen[1]) r.querySelector('.ak-ungelesen').remove();
} catch (e) {}
if (!gilt) { r.remove(); return start(); }
r.style.display = 'block';
setTimeout(start, ${BUENDEL_FRIST_MS});
bild.addEventListener('error', start);
try {
if (PerformanceObserver.supportedEntryTypes.indexOf('largest-contentful-paint') < 0) throw 0;
new PerformanceObserver(function (l, o) {
if (l.getEntries().some(function (e) { return e.url; })) { o.disconnect(); start(); }
}).observe({ type: 'largest-contentful-paint', buffered: true });
} catch (e) {
bild.complete ? naechstesBild(start) : bild.addEventListener('load', function () { naechstesBild(start); });
}
r.addEventListener('click', function (e) { tipp = [e.clientX, e.clientY]; });
addEventListener('scroll', weg, { once: true, passive: true });
takt = setInterval(pruefe, 50);
}`
