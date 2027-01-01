/**
 * Ausgeliefert wird Preact statt React (kleineres Start-Bündel). Der Code importiert weiter `react`; Typen, Tests und der
 * Rohbau (`pipeline/lib/ansicht-rohbau.ts`) bleiben bei React. Die genaueren Namen stehen vorn: Der erste Treffer gewinnt.
 */
export const PREACT_ALIAS = {
  'react-dom/client': 'preact/compat/client',
  'react/jsx-runtime': 'preact/jsx-runtime',
  'react/jsx-dev-runtime': 'preact/jsx-runtime',
  'react-dom': 'preact/compat',
  react: 'preact/compat',
}
