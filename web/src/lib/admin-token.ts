import { speicherLesen, speicherSchreiben } from './speicher.ts'

const STORAGE_KEY = 'adminToken'

/**
 * Liest den Schlüssel aus `#/newsletter?admin=<token>` und merkt ihn für die
 * Sitzung. Danach genügt der Aufruf ohne Parameter — nach dem Schließen des
 * Browsers ist er wieder weg. Bei gesperrtem Speicher gilt er nur für diesen
 * Aufruf (die Adresse trägt ihn dann noch).
 *
 * Der Schutz liegt beim Worker, nicht hier: Ohne den richtigen Schlüssel lehnt
 * er jeden Aufruf mit 403 ab. Die Oberfläche ist nur die Fernbedienung.
 * (Eigene Datei, damit die Prüfung sie ohne Oberfläche und Build-Umgebung laden kann.)
 */
export function readAdminToken(): string | undefined {
  const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('admin')
  if (fromUrl) speicherSchreiben(STORAGE_KEY, fromUrl, 'sitzung')
  return speicherLesen(STORAGE_KEY, 'sitzung') ?? fromUrl ?? undefined
}
