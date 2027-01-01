import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { applyDocumentLanguage } from './lib/i18n.tsx'
import { registerServiceWorker } from './lib/pwa.ts'
import { akUmleitung } from './lib/ak-umleitung.ts'
import { speicherLesen } from './lib/speicher.ts'
import { TippzieleSchalter } from './components/tippziele.tsx'
import { pruefeVersionBeimLaden } from './lib/aktualisierung.ts'
import './lib/preact-bildquelle.ts'
import './styles.css'

// Theme-Wahl vor dem ersten Rendern anwenden, damit es nicht kurz aufblitzt.
const stored = speicherLesen('theme') // gesperrter Speicher: undefined statt weißer Seite
const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches
const dark = stored ? stored === 'dark' : !prefersLight
document.documentElement.classList.toggle('dark', dark)
document.documentElement.style.colorScheme = dark ? 'dark' : 'light'

// Offline-Fähigkeit anmelden. Schlägt das fehl, läuft die Seite normal weiter.
registerServiceWorker()
pruefeVersionBeimLaden() // Neue Fassung nach einem Deploy: über version.json erkannt (Laden, Rückkehr zum Tab, Takt im sichtbaren Tab), der Hinweis im Kopf bietet das Neuladen an — die Seite lädt nie selbst neu

// Sprache, Titel und Beschreibung im Dokument setzen. Früher machte das der
// LanguageProvider bei jedem Sprachwechsel — es gibt nur noch Deutsch.
applyDocumentLanguage()

/* Zusammengeführte Titel ziehen vor dem ersten Rendern auf ihren Nachfolger um (`ak-umleitung.json`). */
void akUmleitung().then(() => {
  const wurzel = document.getElementById('root')!
  wurzel.textContent = '' // den Rohbau wegräumen: Preact übernähme sonst dessen Knoten samt fremder Attribute
  createRoot(wurzel).render(
    <StrictMode>
      <App />
      <TippzieleSchalter />
    </StrictMode>,
  )
  ladeschirmEntfernen()
})

/**
 * **Der Ladeschirm geht weg, wenn wirklich etwas dasteht.**
 *
 * `render()` kehrt sofort zurück — React zeichnet danach. Ihn hier direkt zu
 * entfernen zeigte für einen Bildaufbau wieder den Rohbau aus `#root`, also
 * genau das, wogegen er gebaut ist. `requestAnimationFrame` verschiebt es auf
 * den ersten Rahmen nach dem Zeichnen.
 *
 * Die Klasse fällt **vor** dem Entfernen: `#root` wird damit sichtbar,
 * während der Schirm noch darüberliegt — sonst blitzt für einen Rahmen der
 * leere Grund durch.
 */
function ladeschirmEntfernen() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.documentElement.classList.remove('ak-laedt')
      try {
        sessionStorage.removeItem('ak-ladefehler') // Start gelungen: der Riegel des Inline-Skripts in index.html fällt
      } catch {
        /* ohne Speicher gab es keinen Riegel */
      }
      document.getElementById('ak-ladeschirm')?.remove()
    })
  })
}
