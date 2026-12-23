/**
 * Wecker: Ereignisläufe (`workflow_run`) von Nacht-Merger (11.12.2026) und Zug-Fahrt (23.12.2026) zählen nicht für Sperre und Abstand. Die Merger-Fälle stehen auch in `pipeline/check-logic.ts`;
 * diese Datei ist der schnelle Test für die Mutationsliste `tools/mutationen/wecker-ereignislaeufe.json`.
 */
import { WECKPLAN, startErlaubt } from '../shared/weckplan.ts'

let rot = 0
function pruefe(name: string, bedingung: boolean): void {
  console.log(`${bedingung ? '✓' : '✖'} ${name}`)
  if (!bedingung) rot++
}

// Wecker 11.12.2026: Ereignisläufe (workflow_run) des Mergers standen bei Runner-Stau auf queued und sperrten den Wecker-Start über eine Stunde.
{
  const m = 'nacht-merger.yml'
  const jetzt = new Date('2026-12-11T00:20:00Z')
  const ev = (event: string, created_at: string, status: string, conclusion = '') => ({ event, created_at, status, conclusion })
  const dispatchVor30 = ev('workflow_dispatch', '2026-12-10T23:50:00Z', 'completed', 'success')
  pruefe('Merger: queued workflow_run-Lauf sperrt nicht, letzter Dispatch vor 30 min', startErlaubt(m, [ev('workflow_run', '2026-12-11T00:15:00Z', 'queued'), dispatchVor30], jetzt))
  pruefe('Merger: pending und in_progress workflow_run-Läufe sperren nicht', startErlaubt(m, [ev('workflow_run', '2026-12-11T00:18:00Z', 'pending'), ev('workflow_run', '2026-12-11T00:17:00Z', 'in_progress'), dispatchVor30], jetzt))
  pruefe('Merger: queued workflow_dispatch-Lauf sperrt weiter', !startErlaubt(m, [ev('workflow_dispatch', '2026-12-11T00:10:00Z', 'queued'), dispatchVor30], jetzt))
  pruefe('Merger: in_progress schedule-Lauf sperrt weiter', !startErlaubt(m, [ev('schedule', '2026-12-11T00:10:00Z', 'in_progress'), dispatchVor30], jetzt))
  pruefe('Merger: queued Lauf ohne Ereignisangabe sperrt weiter (unbekannte Art zählt)', !startErlaubt(m, [{ created_at: '2026-12-11T00:10:00Z', status: 'queued' }, dispatchVor30], jetzt))
  pruefe('Merger: workflow_run-Lauf vor 2 min setzt den 15-min-Abstand nicht neu', startErlaubt(m, [ev('workflow_run', '2026-12-11T00:18:00Z', 'completed', 'success'), dispatchVor30], jetzt))
  pruefe('Merger: Dispatch vor 14 min sperrt (Abstand), vor 15 min nicht, auch hinter einem workflow_run-Lauf', !startErlaubt(m, [ev('workflow_run', '2026-12-11T00:19:00Z', 'completed', 'success'), ev('workflow_dispatch', '2026-12-11T00:06:00Z', 'completed', 'success')], jetzt) && startErlaubt(m, [ev('workflow_run', '2026-12-11T00:19:00Z', 'completed', 'success'), ev('workflow_dispatch', '2026-12-11T00:05:00Z', 'completed', 'success')], jetzt))
  pruefe('Merger: nur workflow_run-Läufe, kein Dispatch im Fenster -> Start', startErlaubt(m, [ev('workflow_run', '2026-12-11T00:19:00Z', 'queued'), ev('workflow_run', '2026-12-11T00:10:00Z', 'completed', 'success')], jetzt))
  // Andere Workflows: Verhalten unverändert, ein wartender Ereignislauf sperrt.
  pruefe('Andere Workflows: queued workflow_run-Lauf sperrt weiter', !startErlaubt('refresh-hourly.yml', [ev('workflow_run', '2026-12-11T00:15:00Z', 'pending')], jetzt))
  pruefe('Plan: nur nacht-merger.yml und zug-fahrt.yml tragen ereignisseOhneSperre, beide nur workflow_run', WECKPLAN.filter((p) => p.ereignisseOhneSperre).map((p) => `${p.workflow}=${p.ereignisseOhneSperre?.join()}`).join(' ') === 'nacht-merger.yml=workflow_run zug-fahrt.yml=workflow_run')
}

// Zug 23.12.2026: Die Auswertungsläufe (workflow_run) von 23:51:04 und 01:50:35 UTC verschluckten die Fahrten um 00:00 und 02:00 (Abstand 10 min).
{
  const z = 'zug-fahrt.yml'
  const ev = (event: string, created_at: string, status: string, conclusion = '') => ({ event, created_at, status, conclusion })
  const dispatch22 = ev('workflow_dispatch', '2026-12-22T22:00:07Z', 'completed', 'success')
  pruefe('Zug: Auswertungslauf 9 min vor 00:00 sperrt nicht', startErlaubt(z, [ev('workflow_run', '2026-12-22T23:51:04Z', 'completed', 'success'), dispatch22], new Date('2026-12-23T00:00:07Z')))
  pruefe('Zug: Auswertungslauf 10 min vor 02:00 sperrt nicht', startErlaubt(z, [ev('workflow_run', '2026-12-23T01:50:35Z', 'completed', 'success'), dispatch22], new Date('2026-12-23T02:00:07Z')))
  pruefe('Zug: laufender Auswertungslauf sperrt nicht (concurrency reiht den Start ein)', startErlaubt(z, [ev('workflow_run', '2026-12-19T05:54:18Z', 'in_progress'), dispatch22], new Date('2026-12-23T06:00:07Z')))
  pruefe('Zug: Start von Hand vor 9 min sperrt weiter (Abstand), vor 10 min nicht', !startErlaubt(z, [ev('workflow_dispatch', '2026-12-22T23:51:07Z', 'completed', 'success'), dispatch22], new Date('2026-12-23T00:00:07Z')) && startErlaubt(z, [ev('workflow_dispatch', '2026-12-22T23:50:07Z', 'completed', 'success')], new Date('2026-12-23T00:00:07Z')))
  pruefe('Zug: laufender Start (workflow_dispatch) sperrt weiter, auch hinter einem Auswertungslauf', !startErlaubt(z, [ev('workflow_run', '2026-12-22T23:51:04Z', 'completed', 'success'), ev('workflow_dispatch', '2026-12-22T23:00:00Z', 'in_progress')], new Date('2026-12-23T00:00:07Z')))
}

if (rot > 0) {
  console.error(`${rot} Fälle rot`)
  process.exit(1)
}
