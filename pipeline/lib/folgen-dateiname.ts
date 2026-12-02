/**
 * Detaildatei `public/data/folgen/<Kennung>.json`, auch mit negativer Kennung (Cartoons, The Mighty Nein -219080 seit 02.12.2026);
 * nicht `index.json` und `zaehlung.json`. Ein Ort für alle Bestandsleser des Ordners.
 */
export const istFolgenDatei = (name: string): boolean => /^-?\d+\.json$/.test(name)
