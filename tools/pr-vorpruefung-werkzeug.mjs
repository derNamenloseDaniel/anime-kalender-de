/**
 * Vorprüfung „neues Werkzeug ohne Test“ (Q7u, 04.12.2026): PR 5968 wurde in der Kette rot (tools/werkzeug-ohne-test-wache.mjs), die lokale
 * Vorprüfung schwieg. Hier gilt dieselbe Regel in derselben Stärke (rot): Ein im Diff neu angelegtes Werkzeug unter tools/ braucht einen Test,
 * der seinen Namen nennt, oder einen Eintrag mit Grund in tools/werkzeug-ohne-test-freigabe.txt (bzw. der Altbestandsliste).
 * Die Regel selbst (istWerkzeug, ohneTest, eintraege) kommt aus dem Wächter; geprüft wird nur, was der Diff NEU anlegt (Status A).
 */
import { eintraege, FREIGABE, istWerkzeug, ohneTest } from './werkzeug-ohne-test-wache.mjs'

/** Neu angelegte Werkzeuge (`A`) im Ausgang von `git diff --name-status`. */
export function neueWerkzeuge(nameStatus) {
  return nameStatus
    .split('\n')
    .map((z) => z.split('\t'))
    .filter(([status, pfad]) => status === 'A' && istWerkzeug(pfad ?? ''))
    .map(([, pfad]) => pfad)
}

/**
 * Rote Meldungen für neue Werkzeuge ohne Test und ohne Eintrag. `dateien` = Map Pfad → Text wie beim Wächter (leseDateien),
 * `freigabeText` = Inhalt der Freigabeliste oder null (die Altbestandsliste zählt für NEUE Werkzeuge nie).
 */
export function werkzeugOhneTestRot({ nameStatus, dateien, freigabeText }) {
  const neu = neueWerkzeuge(nameStatus)
  if (!neu.length) return []
  const ohne = new Set(ohneTest(dateien))
  const erlaubt = new Set(eintraege(freigabeText ?? '').keys())
  return neu
    .filter((pfad) => ohne.has(pfad) && !erlaubt.has(pfad))
    .map((pfad) => `${pfad} hat keinen Test (neues Werkzeug): Test schreiben (Dateiname im Quelltext einer *.test.*-Datei) oder mit Grund in ${FREIGABE} eintragen; die Kette (werkzeug-ohne-test-wache) wäre sonst rot.`)
}
