/**
 * Gattung einer RTL+-Programmseite. Die Sitemap kennt nur den Slug; gleichnamige
 * Hörbücher und Hörspiele (Tom Sawyer, Peter Pan …) stehen dort neben den Serien.
 * Gemessen am 15.11.2026 an allen 110 Katalog-Einträgen: 52 Seiten tragen als
 * Beschreibung „Jetzt <Titel> von <Autor> hören ► Weitere Hörbücher und Hörspiele
 * auf RTL+ entdecken!“ (Ronja: „Weitere Kinder-Hörbücher …“), die übrigen 58 sind
 * Serien (24 mit schema.org `TVSeries`) und Filme (nur `WebPage`, ohne Hörmarke).
 */
export type RtlGattung = 'video' | 'nicht-video'

export type KatalogEintrag = { url: string; gattung?: RtlGattung; [feld: string]: unknown }

const HOER_MARKE = /hören ►/

export function rtlGattung(html: string): RtlGattung {
  const beschreibung = /<meta[^>]+name="description"[^>]+content="([^"]*)"/.exec(html)?.[1] ?? ''
  return HOER_MARKE.test(beschreibung) ? 'nicht-video' : 'video'
}

export type GattungsLauf = {
  bestand: Record<string, KatalogEintrag>
  verworfen: string[]
  unklar: string[]
  geprueft: number
}

/**
 * Prüft jeden Eintrag ohne Gattung gegen seine Seite. Hörbücher fallen heraus; ein Abruffehler ist keine
 * Auskunft: der Eintrag bleibt ungeprüft stehen (und wird beim nächsten Lauf neu gefragt), `unklar` nennt ihn.
 */
export async function pruefeGattungen(
  bestand: Record<string, KatalogEintrag>,
  hole: (url: string) => Promise<string>,
  pause: () => Promise<void>,
  melde: (zeile: string) => void,
): Promise<GattungsLauf> {
  const neu: Record<string, KatalogEintrag> = {}
  const verworfen: string[] = []
  const unklar: string[] = []
  let geprueft = 0
  for (const [id, eintrag] of Object.entries(bestand)) {
    if (eintrag.gattung === 'video') {
      neu[id] = eintrag
      continue
    }
    geprueft++
    try {
      const gattung = rtlGattung(await hole(eintrag.url))
      if (gattung === 'nicht-video') {
        verworfen.push(id)
        melde(`[rtlplus] verworfen (Hörbuch/Hörspiel): ${id} ${eintrag.url}`)
      } else neu[id] = { ...eintrag, gattung }
    } catch (err) {
      unklar.push(id)
      neu[id] = eintrag
      melde(`[rtlplus] Gattung offen (${id}): ${err instanceof Error ? err.message : String(err)}`)
    }
    await pause()
  }
  return { bestand: neu, verworfen, unklar, geprueft }
}

/** Jahre, in denen die RTL+-Seite eines Titels liegen darf (unser Erstjahr minus 1 bis Jahr der deutschen Erstausgabe plus 1). */
export type JahrFenster = { von: number; bis: number }

export type JahrUrteil = 'passt' | 'widerspruch' | 'ohne-angabe'

const JAHR = /^(?:19|20)\d{2}/

/**
 * Das Erstausstrahlungsjahr einer RTL+-Seite: aus den JSON-LD-Blöcken (`TVSeries`/`Movie`: datePublished, dateCreated,
 * startDate, copyrightYear), sonst aus dem Seitentext „Erstausstrahlung … <Jahr>“. Ohne beides `undefined`.
 * Achtung: die Feldnamen sind nach schema.org und dem Befund vom 15.12. angesetzt, nicht an einem gespeicherten Abruf
 * belegt (plus.rtl.de war beim Bau gesperrt); fehlt die Angabe, ist das Urteil `ohne-angabe`, nie `passt`.
 */
export function rtlJahr(html: string): number | undefined {
  for (const m of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]!) as Record<string, unknown>
      for (const block of (Array.isArray(j) ? j : [j]) as Record<string, unknown>[]) {
        if (block?.['@type'] !== 'TVSeries' && block?.['@type'] !== 'Movie') continue
        for (const feld of ['datePublished', 'dateCreated', 'startDate', 'copyrightYear']) {
          const wert = String(block[feld] ?? '')
          if (JAHR.test(wert)) return Number(wert.slice(0, 4))
        }
      }
    } catch {
      /* kaputter Block: kein Jahr daraus */
    }
  }
  const text = /Erstausstrahlung[^0-9<]{0,40}((?:19|20)\d{2})/.exec(html)
  return text ? Number(text[1]) : undefined
}

/** Seitenjahr gegen das Fenster des Titels: außerhalb = Widerspruch (gleichnamiges Remake), fehlend = ohne Angabe. */
export function jahrUrteil(seitenJahr: number | undefined, fenster: JahrFenster): JahrUrteil {
  if (seitenJahr === undefined) return 'ohne-angabe'
  return seitenJahr >= fenster.von && seitenJahr <= fenster.bis ? 'passt' : 'widerspruch'
}

/** Fenster aus Titeldaten (`jpYear`, `deErstausgabe.von`); ohne Erstjahr `undefined` (dann bleibt der Treffer ungeprüft). */
export function jahrFensterVon(t: { jpYear?: number | null; deErstausgabe?: { von?: string | null } | null }): JahrFenster | undefined {
  if (typeof t.jpYear !== 'number') return undefined
  const de = Number(t.deErstausgabe?.von?.slice(0, 4))
  return { von: t.jpYear - 1, bis: Math.max(t.jpYear, Number.isFinite(de) ? de : t.jpYear) + 1 }
}

export type Kandidat = { url: string; slug: string; titel: string | null; fenster?: JahrFenster }

/** Bekannte Hörbuch-Adressen (Adresse → Tag der Feststellung) werden so lange nicht erneut gelesen. */
export const HOERBUCH_NEU_LESEN_NACH_TAGEN = 90

/** Seiten, die kein Erstausstrahlungsjahr nennen (Adresse → Tag des Lesens), werden so lange nicht erneut gelesen. */
export const OHNE_JAHR_NEU_LESEN_NACH_TAGEN = 90

const tageZwischen = (von: string, bis: string): number => Math.round((Date.parse(bis) - Date.parse(von)) / 86_400_000)

export type KandidatenLauf = {
  bestand: Record<string, KatalogEintrag>
  neu: string[]
  verworfen: string[]
  unklar: string[]
  hoerbuecher: Record<string, string>
  uebersprungen: number
  /** Adressen ohne Jahresangabe, die innerhalb der Wiedervorlagefrist nicht erneut gelesen wurden. */
  jahrUebersprungen: number
  /** Prüfstempel „Seite ohne Jahresangabe gelesen“ (Adresse → Tag); beim nächsten Lauf als `ohneJahrBekannt` übergeben. */
  ohneJahr: Record<string, string>
  /** Treffer, deren Seitenjahr dem Titel widerspricht (`<id> <Adresse> Jahr <n>`): nicht zugeordnet, ein vorhandener Eintrag fällt weg. */
  jahrWiderspruch: string[]
  /** Treffer ohne Jahresangabe auf der Seite (`<id> <Adresse>`): neu nicht zugeordnet, ein alter Eintrag bleibt ungeprüft. */
  jahrOhneAngabe: string[]
}

/**
 * Sitemap-Treffer je Titel-Kennung (in Sitemap-Reihenfolge) in den Bestand übernehmen. Ein gestempelter Video-Eintrag,
 * dessen Adresse unter den Treffern steht, bleibt unberührt (kein Abruf, kein Überschreiben durch ein gleichnamiges Hörbuch).
 * Sonst gilt der erste Treffer mit Gattung `video`; Hörbücher werden verworfen, ein Abruffehler ist keine Auskunft.
 */
export async function uebernimmKandidaten(
  bestand: Record<string, KatalogEintrag>,
  kandidaten: Map<string, Kandidat[]>,
  hole: (url: string) => Promise<string>,
  pause: () => Promise<void>,
  melde: (zeile: string) => void,
  heute: string,
  bekannt: Record<string, string>,
  ohneJahrBekannt: Record<string, string> = {},
): Promise<KandidatenLauf> {
  const neu: string[] = []
  const verworfen: string[] = []
  const unklar: string[] = []
  const ergebnis = { ...bestand }
  const hoerbuecher = { ...bekannt }
  const ohneJahr = { ...ohneJahrBekannt }
  const jahrWiderspruch: string[] = []
  const jahrOhneAngabe: string[] = []
  let uebersprungen = 0
  let jahrUebersprungen = 0
  for (const [id, liste] of kandidaten) {
    const alt = ergebnis[id]
    // Ein gezielt geprüfter Fund (mit beleg) steht über dem Slug-Abgleich.
    if (typeof alt?.beleg === 'string') continue
    const jahrGeprueft = alt?.jahr !== undefined || !liste.some((k) => k.fenster)
    if (alt?.gattung === 'video' && jahrGeprueft && liste.some((k) => k.url === alt.url)) continue
    for (const k of liste) {
      const seit = bekannt[k.url]
      if (seit !== undefined && tageZwischen(seit, heute) < HOERBUCH_NEU_LESEN_NACH_TAGEN) {
        uebersprungen++
        continue
      }
      const gelesen = ohneJahr[k.url]
      if (k.fenster && gelesen !== undefined && tageZwischen(gelesen, heute) < OHNE_JAHR_NEU_LESEN_NACH_TAGEN) {
        jahrUebersprungen++
        continue
      }
      try {
        const html = await hole(k.url)
        const gattung = rtlGattung(html)
        await pause()
        if (gattung === 'nicht-video') {
          verworfen.push(k.url)
          hoerbuecher[k.url] = heute
          melde(`[rtlplus] verworfen (Hörbuch/Hörspiel): ${id} ${k.url}`)
          continue
        }
        const seitenJahr = rtlJahr(html)
        const urteil = k.fenster ? jahrUrteil(seitenJahr, k.fenster) : 'passt'
        if (urteil !== 'ohne-angabe') delete ohneJahr[k.url]
        if (urteil === 'widerspruch') {
          jahrWiderspruch.push(`${id} ${k.url} Jahr ${seitenJahr}`)
          melde(`[rtlplus] Jahr widerspricht (${id}): ${k.url} nennt ${seitenJahr}, erwartet ${k.fenster!.von}-${k.fenster!.bis}`)
          if (alt?.url === k.url) delete ergebnis[id]
          continue
        }
        if (urteil === 'ohne-angabe') {
          jahrOhneAngabe.push(`${id} ${k.url}`)
          ohneJahr[k.url] = heute
          melde(`[rtlplus] Jahr fehlt auf der Seite (${id}): ${k.url}`)
          continue
        }
        const bestaetigt = alt?.url === k.url
        const gefundenAm = bestaetigt ? (alt.gefundenAm ?? heute) : heute
        ergebnis[id] = { url: k.url, slug: k.slug, titel: k.titel, gefundenAm, gattung, ...(seitenJahr === undefined ? {} : { jahr: seitenJahr }) }
        if (!bestaetigt) neu.push(id)
        melde(`[rtlplus]   ${k.titel} → ${k.url}`)
        break
      } catch (err) {
        unklar.push(k.url)
        melde(`[rtlplus] Gattung offen (${id}): ${err instanceof Error ? err.message : String(err)}`)
        await pause()
      }
    }
  }
  return { bestand: ergebnis, neu, verworfen, unklar, hoerbuecher, uebersprungen, jahrUebersprungen, ohneJahr, jahrWiderspruch, jahrOhneAngabe }
}
