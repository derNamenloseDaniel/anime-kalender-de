/**
 * Test zur Workflow-Freigabe des Dirigenten (10.12.2026): Ein Workflow-PR (berührt `.github/workflows/`) ist für den Nacht-Merger Kandidat, wenn
 * der Inhaber einen Kommentar mit der ersten Zeile `## Workflow-Freigabe (Dirigent) — Kopf <9 Zeichen>` zum aktuellen Kopf oder zu einem
 * Vorgänger-Kopf gesetzt hat (Vorgänger = reine zug-Merges davor, `vorgaengerKette`). Prüfer-ok und grüne Kette bleiben Pflicht.
 * Erwartete Werte stehen fest im Test; reine Funktionen, kein gh, kein git.
 */
import { kandidat, nachzugGrund } from './nacht-merger-wahl.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`)
  }
}

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const VORKOPF = '0badc0de0badc0de0badc0de0badc0de0badc0de'
const FREMD = 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef'
const kurz = (k) => k.slice(0, 9)
const urteil = (kopf, titel = 'ok') => ({ login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-10T10:00:00Z', body: `**Prüfer-Review** für ${kurz(kopf)} - Urteil: **${titel}**\n\nProtokoll` })
const freigabe = (kopf, extra = {}) => ({ login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-10T09:00:00Z', body: `## Workflow-Freigabe (Dirigent) — Kopf ${kurz(kopf)}\nWorkflow-Änderung gelesen`, ...extra })
const gruen = [{ __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS' }]
const wf = (o = {}) => ({
  nummer: 6460,
  titel: 'Workflow-Änderung',
  beschreibung: '',
  kopf: KOPF,
  zweig: 'fix/workflow',
  basis: 'main',
  entwurf: false,
  offen: true,
  erstellt: '2026-12-10T08:00:00Z',
  reviewDecision: 'APPROVED',
  mergeStateStatus: 'CLEAN',
  geaenderteDateien: 2,
  stufe: 2,
  pfade: ['.github/workflows/x.yml', 'tools/y.mjs'],
  checks: gruen,
  kommentare: [urteil(KOPF)],
  ...o,
})

// 1. ohne Freigabe: wie bisher
{
  const k = kandidat(wf())
  pruefe('Workflow-PR ohne Freigabe: übersprungen', k.kandidat === false && k.grund.includes('Workflow-PR nur von Hand'), k)
  pruefe('ohne jede Freigabe ist kein Vorgänger-Abruf nötig (kein freigabeFehlt)', k.freigabeFehlt !== true, k)
}

// 2. Freigabe am aktuellen Kopf
{
  const k = kandidat(wf({ kommentare: [urteil(KOPF), freigabe(KOPF)] }))
  pruefe('Freigabe am aktuellen Kopf: Kandidat', k.kandidat === true, k)
}

// 3. Freigabe am Vorkopf, danach nur zug-Merge (vorgaenger nennt den Vorkopf)
{
  const k = kandidat(wf({ kommentare: [urteil(KOPF), freigabe(VORKOPF)], vorgaenger: [VORKOPF] }))
  pruefe('Freigabe am Vorkopf, Kopf nur zug-Merge: Kandidat', k.kandidat === true, k)
}

// 4. Freigabe am Vorkopf, danach eigener Commit (kein Vorgänger)
{
  const k = kandidat(wf({ kommentare: [urteil(KOPF), freigabe(VORKOPF)], vorgaenger: [] }))
  pruefe('Freigabe am Vorkopf, eigener Commit danach: übersprungen', k.kandidat === false && k.grund.includes('Workflow-PR nur von Hand'), k)
  const erst = kandidat(wf({ kommentare: [urteil(KOPF), freigabe(VORKOPF)] }))
  pruefe('erster Durchgang (Vorgänger noch nicht gelesen): freigabeFehlt, der Läufer liest die Vorgänger-Köpfe', erst.kandidat === false && erst.freigabeFehlt === true, erst)
  pruefe('zweiter Durchgang ohne Treffer: kein weiteres freigabeFehlt', k.freigabeFehlt === false, k)
  const k2 = kandidat(wf({ kommentare: [urteil(KOPF), freigabe(VORKOPF)], vorgaenger: [FREMD] }))
  pruefe('Freigabe nennt keinen Kopf der Vorgänger-Kette: übersprungen', k2.kandidat === false, k2)
}

// 5. Kommentar mit anderer Kopfzeile
{
  const anders = { login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-10T09:00:00Z', body: `## Nachtrag (Abnahme Dirigent) — Kopf ${kurz(KOPF)}\nAuflagen erfüllt` }
  const k = kandidat(wf({ kommentare: [urteil(KOPF), anders] }))
  pruefe('Nachtrag (Abnahme Dirigent) ist keine Workflow-Freigabe: übersprungen', k.kandidat === false && k.grund.includes('Workflow-PR nur von Hand'), k)
  const mitte = { login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-10T09:00:00Z', body: `Hinweis\n## Workflow-Freigabe (Dirigent) — Kopf ${kurz(KOPF)}` }
  pruefe('Freigabe-Zeile nicht als erste Zeile: übersprungen', kandidat(wf({ kommentare: [urteil(KOPF), mitte] })).kandidat === false)
}

{
  const eingebettet = { login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-10T09:00:00Z', body: `Siehe: ## Workflow-Freigabe (Dirigent) — Kopf ${kurz(KOPF)}` }
  pruefe('Freigabe-Text mitten in der ersten Zeile: übersprungen', kandidat(wf({ kommentare: [urteil(KOPF), eingebettet] })).kandidat === false)
  pruefe('Freigabe mit Kopf, der nur die ersten 5 Zeichen teilt: übersprungen', kandidat(wf({ kommentare: [urteil(KOPF), freigabe(KOPF, { body: `## Workflow-Freigabe (Dirigent) — Kopf ${KOPF.slice(0, 5)}00000` })] })).kandidat === false)
}

// 6. nur der Inhaber gibt frei
pruefe('Freigabe eines anderen Nutzers zählt nicht', kandidat(wf({ kommentare: [urteil(KOPF), freigabe(KOPF, { login: 'jemand-anders' })] })).kandidat === false)
pruefe('Freigabe des Inhabers ohne OWNER-Rolle zählt nicht', kandidat(wf({ kommentare: [urteil(KOPF), freigabe(KOPF, { assoc: 'NONE' })] })).kandidat === false)
pruefe('Freigabe nennt anderen Kopf (kein Präfix): übersprungen', kandidat(wf({ kommentare: [urteil(KOPF), freigabe(FREMD)] })).kandidat === false)
pruefe('Freigabe mit zu kurzem Kopf-Präfix (8 Zeichen) zählt nicht', kandidat(wf({ kommentare: [urteil(KOPF), freigabe(KOPF, { body: `## Workflow-Freigabe (Dirigent) — Kopf ${KOPF.slice(0, 8)}` })] })).kandidat === false)

// 7. Tor-Regel bleibt: Prüfer-ok und Kette
pruefe('Freigabe ersetzt nicht das Prüfer-ok (Urteil nur zu altem Kopf)', kandidat(wf({ kommentare: [urteil(VORKOPF), freigabe(KOPF)] })).kandidat === false)
pruefe('Freigabe ersetzt nicht das Prüfer-ok („aendern“)', kandidat(wf({ kommentare: [urteil(KOPF, 'aendern'), freigabe(KOPF)] })).kandidat === false)
pruefe('Freigabe ersetzt nicht die grüne Kette', kandidat(wf({ checks: [{ __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'FAILURE' }], kommentare: [urteil(KOPF), freigabe(KOPF)] })).kandidat === false)
pruefe('Freigabe ersetzt nicht Entwurf/Review-Stand', kandidat(wf({ reviewDecision: 'REVIEW_REQUIRED', kommentare: [urteil(KOPF), freigabe(KOPF)] })).kandidat === false)
pruefe('Prüfstufe 3 bleibt Handarbeit auch mit Freigabe', kandidat(wf({ stufe: 3, kommentare: [urteil(KOPF), freigabe(KOPF)] })).kandidat === false)

// 8. PR ohne Workflow-Pfad: Freigabe-Kommentar ändert nichts
pruefe('PR ohne Workflow-Pfad bleibt Kandidat wie bisher', kandidat(wf({ pfade: ['tools/y.mjs'] })).kandidat === true)

// 9. DIRTY-Nachzug per Union bleibt für Workflow-PRs gesperrt (Konflikte in Workflow-Dateien nie automatisch)
pruefe('Union-Nachzug: Workflow-PR auch mit Freigabe nur von Hand', String(nachzugGrund(wf({ mergeStateStatus: 'DIRTY', kommentare: [urteil(KOPF), freigabe(KOPF)] }))).includes('Workflow-PR nur von Hand'))

if (fehler > 0) {
  console.error(`nacht-merger-wffreigabe.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-wffreigabe.test: ${anzahl} Fälle grün (Workflow-Freigabe des Dirigenten)`)
