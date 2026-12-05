/**
 * **Die Pille „Suchadressen“ zählt nur, was die Erweiterung auch vorlegt** (05.12.2026).
 *
 * Daniel (24.10.): „Hauptzahl ist, was der Erweiterungsknopf zählt“, „eine Zahl, eine Quelle“. Der Prüfstand las
 * `data/suchadressen-offen.json` ungefiltert; `tools/extension-offene-amazon.mjs` lässt daraus jeden Titel aus, der einen
 * Prime-Handbeleg hat (geprüft, Torregel, Staffel-Fortsetzung …). Heute: 19 Einträge, alle geprüft — Pille 20, Erweiterung 0.
 *
 * Statt den Auslass nachzubauen, gilt die Liste, die die Erweiterung wirklich vorlegt (`AK_PRIME_SUCHE`, vom Amazon-Erzeuger
 * geschrieben): Eine Prime-Suche zählt als Arbeit, wenn ihre Adresse dort steht. Andere Plattformen bleiben unverändert.
 * Die ausgelassenen bleiben in der Datei (Datenlücke, eigener Auftrag) und erscheinen als `ungeklaert`.
 */

/**
 * @param {Array<{ url: string, titel?: string | null, plattform?: string }>} abgelegt Einträge aus `data/suchadressen-offen.json`
 * @param {Iterable<string>} vorgelegt Adressen der Erweiterungsliste (Schlüssel von `AK_PRIME_SUCHE`)
 * @returns {{ ziele: Array<{ url: string, titel: string | null }>, ungeklaert: number }}
 */
export function suchadressenFuerPille(abgelegt, vorgelegt) {
  const vorgelegtSet = new Set(vorgelegt)
  const ziele = []
  let ungeklaert = 0
  for (const e of abgelegt) {
    if (e.plattform === 'primevideo' && !vorgelegtSet.has(e.url)) {
      ungeklaert++
      continue
    }
    ziele.push({ url: e.url, titel: e.titel ?? null })
  }
  return { ziele, ungeklaert }
}
