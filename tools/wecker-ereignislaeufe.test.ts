/**
 * Wecker: Ereignisläufe des Nacht-Mergers (`workflow_run`) zählen nicht für Sperre und Abstand (11.12.2026). Dieselben Fälle stehen in `pipeline/check-logic.ts`;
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
  pruefe('Andere Workflows: queued workflow_run-Lauf sperrt weiter', !startErlaubt('zug-fahrt.yml', [ev('workflow_run', '2026-12-11T00:15:00Z', 'queued'), ev('workflow_dispatch', '2026-12-10T23:50:00Z', 'completed', 'success')], jetzt) && !startErlaubt('refresh-hourly.yml', [ev('workflow_run', '2026-12-11T00:15:00Z', 'pending')], jetzt))
  pruefe('Andere Workflows: workflow_run-Lauf vor 5 min setzt den Abstand weiter', !startErlaubt('zug-fahrt.yml', [ev('workflow_run', '2026-12-11T00:15:00Z', 'completed', 'success'), ev('workflow_dispatch', '2026-12-10T23:00:00Z', 'completed', 'success')], jetzt))
  pruefe('Plan: nur nacht-merger.yml trägt ereignisseOhneSperre', WECKPLAN.filter((p) => p.ereignisseOhneSperre).map((p) => p.workflow).join() === 'nacht-merger.yml' && WECKPLAN.find((p) => p.workflow === m)?.ereignisseOhneSperre?.join() === 'workflow_run')
}

if (rot > 0) {
  console.error(`${rot} Fälle rot`)
  process.exit(1)
}
