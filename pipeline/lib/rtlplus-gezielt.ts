/**
 * **Gezielte RTL+-Suche für einen neuen Termin ohne Adresse** (17.12.2026, Heidi und Wickie: Anime2You meldete beide ab 15.12. bei RTL+,
 * der Tiefendurchlauf über alle 236 Teilkarten läuft wöchentlich und verglich nur den ganzen Slug — „heidi-classics“ fand er nie).
 * Reine Logik; Abruf und Schreiben in `pipeline/fetch-rtlplus-gezielt.ts`.
 *
 * Zuordnen heißt: Der Slug beginnt mit dem Namen des Titels (Zusätze wie „-classics“ sind erlaubt), die Seite ist ein Video und hält
 * gegen den Titel stand — über die Folgentitel, sonst über Jahr und Folgenlänge der Kopfzeile („Serie • Kinder • 1975 • 23 Min.“).
 * Gleichnamige Neuauflagen (Heidi 2015, Wickie 2013) fallen so heraus.
 */
import { rtlGattung } from './rtlplus-gattung.ts'

/** Vergleichskern: klein, nur Buchstaben und Ziffern (NFD zerlegt „ä“ in „a“ und Akzent, der Akzent fällt mit den Zeichen weg). */
export function kern(text: string | undefined | null): string {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')
}

/** Ein offener Titel: Kennung, Namen und was die Seite bestätigen muss. */
export type OffenerTitel = {
  id: number
  namen: string[]
  jpYear?: number
  deVon?: string
  runtimeMin?: number
  /** Deutsche Folgentitel (TMDB, Wikipedia); leer, wenn keine Liste da ist. */
  folgen: string[]
}

/** Kürzere Namenskerne treffen zu viel (Hörbücher, Talkshows); fünf Zeichen tragen noch „Heidi“. */
const MIN_KERN = 5

/** Programmseiten einer Teilkarte, deren Slug-Kern mit einem Namenskern eines offenen Titels beginnt. */
export function sitemapKandidaten(xml: string, offen: readonly OffenerTitel[]): Map<number, string[]> {
  const kerne = offen.map((t) => ({ id: t.id, kerne: [...new Set(t.namen.map(kern))].filter((k) => k.length >= MIN_KERN) }))
  const treffer = new Map<number, string[]>()
  for (const m of xml.matchAll(/<loc>https:\/\/plus\.rtl\.de\/([^<]+)-p_(\d+)<\/loc>/g)) {
    const slugKern = kern(m[1])
    for (const t of kerne) {
      if (!t.kerne.some((k) => slugKern.startsWith(k))) continue
      const liste = treffer.get(t.id) ?? []
      liste.push(`https://plus.rtl.de/${m[1]}-p_${m[2]}`)
      treffer.set(t.id, liste)
    }
  }
  return treffer
}

/** Kopfzeile der Seite: Erscheinungsjahr und Folgenlänge („Serie • Kinder • 1975 • 23 Min.“). */
export function rtlKopfzeile(html: string): { jahr?: number; minuten?: number } {
  const m = /(?:Serie|Film) • [^•<"]{1,40} • ((?:19|20)\d{2}) • (\d{1,3}) Min\./.exec(html)
  return m ? { jahr: Number(m[1]), minuten: Number(m[2]) } : {}
}

/** Die Folgentitel, die die Seite im eingebetteten Zustand nennt (`clip_title`). */
export function rtlFolgentitel(html: string): string[] {
  return [...new Set([...html.matchAll(/clip_title\\?":\\?"([^"\\]{2,120})/g)].map((m) => m[1]!))]
}

export type SeitenUrteil = { passt: true; beleg: string; jahr?: number } | { passt: false; grund: string }

/** Ab so vielen Folgentiteln auf der Seite und so einem Anteil Treffern gilt die Seite als dieselbe Serie. */
const MIN_FOLGEN_TREFFER = 3
const MIN_FOLGEN_ANTEIL = 0.5
/** Folgenlänge darf so weit von unserer abweichen (Abspann, Vorschau). */
const MINUTEN_SPIEL = 6

/** Hält die Seite gegen den Titel stand? Folgentitel entscheiden, wenn beide Seiten welche haben; sonst Jahr und Folgenlänge. */
export function pruefeSeite(html: string, t: OffenerTitel): SeitenUrteil {
  if (rtlGattung(html) !== 'video') return { passt: false, grund: 'Hörbuch/Hörspiel' }
  const { jahr, minuten } = rtlKopfzeile(html)
  const seite = rtlFolgentitel(html)
  const unsere = new Set(t.folgen.map(kern))
  if (seite.length && unsere.size) {
    const treffer = seite.filter((f) => unsere.has(kern(f))).length
    const genug = treffer >= Math.min(MIN_FOLGEN_TREFFER, seite.length) && treffer / seite.length >= MIN_FOLGEN_ANTEIL
    const angabe = `Folgentitel ${treffer} von ${seite.length} in unserer Liste (${t.folgen.length} Folgen)`
    return genug ? { passt: true, beleg: angabe, ...(jahr ? { jahr } : {}) } : { passt: false, grund: angabe }
  }
  if (!jahr || !t.jpYear) return { passt: false, grund: 'weder Folgentitel noch Jahr zum Vergleich' }
  const bis = Math.max(t.jpYear, Number(t.deVon?.slice(0, 4)) || t.jpYear) + 1
  if (jahr < t.jpYear - 2 || jahr > bis) return { passt: false, grund: `Seitenjahr ${jahr}, erwartet ${t.jpYear - 2}–${bis}` }
  if (minuten && t.runtimeMin && Math.abs(minuten - t.runtimeMin) > MINUTEN_SPIEL) return { passt: false, grund: `Folgenlänge ${minuten} Min., unsere ${t.runtimeMin}` }
  return { passt: true, beleg: `Seitenjahr ${jahr} im Fenster ${t.jpYear - 2}–${bis}${minuten ? `, ${minuten} Min. je Folge` : ''}`, jahr }
}

/** Ein bestandener Fund, wie er in `data/rtlplus-katalog.json` steht (`beleg` macht ihn für den Bau gültig, `13-1-weg-adresse-katalog.ts`). */
export type GezielterFund = { url: string; slug: string; titel: string; gefundenAm: string; gattung: 'video'; beleg: string; jahr?: number }

export type SuchAblauf = {
  hole: (url: string) => Promise<string>
  pause: () => Promise<void>
  melde: (zeile: string) => void
  heute: string
  /** So viele Teilkarten von hinten (neueste Programme zuerst); neue RTL+-Programme bekommen die höchsten Kennungen. */
  maxKarten: number
  /** So viele Seiten je Titel höchstens lesen. */
  maxSeiten: number
}

/** Liest die Teilkarten von hinten, bis jeder offene Titel eine bestandene Seite hat oder das Kartenbudget verbraucht ist. */
export async function gezielteSuche(offen: readonly OffenerTitel[], a: SuchAblauf): Promise<Map<number, GezielterFund>> {
  const funde = new Map<number, GezielterFund>()
  const gelesen = new Map<number, number>()
  const index = await a.hole('https://plus.rtl.de/programs.sitemap.xml')
  const karten = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!).reverse().slice(0, a.maxKarten)
  for (const karte of karten) {
    const rest = offen.filter((t) => !funde.has(t.id) && (gelesen.get(t.id) ?? 0) < a.maxSeiten)
    if (!rest.length) break
    const kandidaten = sitemapKandidaten(await a.hole(karte), rest)
    await a.pause()
    for (const t of rest) {
      for (const url of kandidaten.get(t.id) ?? []) {
        if (funde.has(t.id) || (gelesen.get(t.id) ?? 0) >= a.maxSeiten) break
        gelesen.set(t.id, (gelesen.get(t.id) ?? 0) + 1)
        let html: string
        try {
          html = await a.hole(url)
        } catch (e) {
          a.melde(`[rtlplus-gezielt] Abruf gescheitert (${t.id}): ${url} — ${(e as Error).message}; nächster Lauf fragt erneut`)
          continue
        } finally {
          await a.pause()
        }
        const urteil = pruefeSeite(html, t)
        if (!urteil.passt) {
          a.melde(`[rtlplus-gezielt] verworfen (${t.id} ${t.namen[0]}): ${url} — ${urteil.grund}`)
          continue
        }
        const slug = url.slice('https://plus.rtl.de/'.length)
        funde.set(t.id, { url, slug, titel: t.namen[0]!, gefundenAm: a.heute, gattung: 'video', beleg: urteil.beleg, ...(urteil.jahr ? { jahr: urteil.jahr } : {}) })
        a.melde(`[rtlplus-gezielt] ${t.namen[0]} (${t.id}) → ${url} — ${urteil.beleg}`)
      }
    }
  }
  for (const t of offen) if (!funde.has(t.id)) a.melde(`[rtlplus-gezielt] ohne Seite (${t.id} ${t.namen[0]}): ${gelesen.get(t.id) ?? 0} Seiten gelesen in ${karten.length} Teilkarten`)
  return funde
}

/** Was das Skript aus den Dateien liest, auf das Nötige verkürzt. */
export type TitelZeile = {
  id: number
  titleDe?: string
  titleEn?: string
  titleRomaji?: string
  jpYear?: number
  runtimeMin?: number
  deErstausgabe?: { von?: string }
  streams?: { platform: string; url: string }[]
}

/**
 * Offen ist ein Titel mit RTL+-Weg ohne Adresse (Termin-Weg, `11-7`) oder mit RTL+-Handbeleg ohne Adresse (Anime2You-Automatik, schon vor
 * dem nächsten Bau), solange kein RTL+-Weg eine Adresse hat, kein Handverweis und kein geprüfter Katalogeintrag ihn abdeckt.
 */
export function offeneTitel(
  titel: readonly TitelZeile[],
  belegtOhneAdresse: ReadonlySet<number>,
  abgedeckt: ReadonlySet<number>,
  folgenVon: (id: number) => string[],
): OffenerTitel[] {
  const offen: OffenerTitel[] = []
  for (const t of titel) {
    const rtl = (t.streams ?? []).filter((s) => s.platform === 'rtlplus')
    if (rtl.some((s) => s.url) || abgedeckt.has(t.id)) continue
    if (!rtl.length && !belegtOhneAdresse.has(t.id)) continue
    const namen = [t.titleDe, t.titleEn, t.titleRomaji].filter((n): n is string => Boolean(n))
    offen.push({ id: t.id, namen, jpYear: t.jpYear, deVon: t.deErstausgabe?.von, runtimeMin: t.runtimeMin, folgen: folgenVon(t.id) })
  }
  return offen
}
