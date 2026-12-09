/**
 * **Akibapass-Dub-Vorschau** (Daniel, 09.12.2026, Banana Fish): Seiten unter `www.akibapass.tv/exklusive-dub-previews/`
 * sind einzelne Folgen mit deutscher Synchro, „Exklusive Dub-Previews – Jetzt kostenlos schauen!“, ohne Login spielbar.
 * Die Seite trägt keine Zeile „Sprache: … / Untertitel: …“ wie die Produktseiten; Deutsch steht im Titel („… (DE)“) und am Adressende (`-de`).
 */

/** Die Adresse führt auf eine Dub-Vorschau von Akibapass (Bereich `/exklusive-dub-previews/`). */
export function istAkibapassDubVorschau(url: string | undefined): boolean {
  try {
    const { host, pathname } = new URL(url ?? '')
    return /(^|\.)akibapass\.tv$/i.test(host) && pathname.toLowerCase().startsWith('/exklusive-dub-previews/')
  } catch {
    return false
  }
}

/** Trägt `<title>` oder eine `<h1>` der Seite „(DE)“? Fließtext zählt nicht. */
function titelSagtDeutsch(html: string): boolean {
  return (html.match(/<(title|h1)\b[^>]*>[\s\S]*?<\/\1>/gi) ?? []).some((teil) => teil.includes('(DE)'))
}

/**
 * Belegt die Dub-Vorschau selbst die deutsche Fassung? Nur, was Adresse oder Seite sagen: Adresse endet auf `-de`
 * oder der Seitentitel trägt „(DE)“. Andere Akibapass-Adressen: nie (dort gilt die Produktseite).
 */
export function dubVorschauDeutsch(url: string, html = ''): boolean {
  if (!istAkibapassDubVorschau(url)) return false
  const pfad = new URL(url).pathname.replace(/\/+$/, '')
  return /-de$/i.test(pfad) || titelSagtDeutsch(html)
}
