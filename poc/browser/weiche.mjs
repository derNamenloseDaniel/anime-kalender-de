// Vorspann für `node --import`: Mit BROWSER_PFAD startet jedes `chromium.launch()` diesen Browser, die Prüfskripte bleiben unverändert.
import { chromium } from 'playwright'

const pfad = process.env.BROWSER_PFAD
if (pfad) {
  const starten = chromium.launch.bind(chromium)
  chromium.launch = (optionen = {}) => starten({ ...optionen, executablePath: pfad })
}
