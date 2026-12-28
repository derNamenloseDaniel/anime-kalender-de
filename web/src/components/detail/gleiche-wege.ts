import type { StreamLink } from '@shared/types.ts'

type Weg = StreamLink & { teilBereich?: unknown }

/** Die deutschen Folgen als Text; deckt ein Weg lückenlos alle Folgen, sagt er dasselbe wie einer ohne Bereiche. */
function umfang(s: Weg, folgen: number | undefined): string {
  const teile = (s.dubRanges ?? []).filter((r) => r.dub).sort((a, b) => a.from - b.from)
  let bis = 0
  for (const r of teile) if (r.from <= bis + 1) bis = Math.max(bis, r.to)
  return teile.length && !(folgen && bis >= folgen) ? JSON.stringify(teile.map((r) => [r.from, r.to])) : 'ganz'
}

/**
 * **Zwei gleiche Wege sind eine Angabe** (18.09.2026; 22.12.2026 auch „Fg. 1–167“ neben „167 Fg.“, InuYasha). Amazon führt manchen Titel unter
 * zwei Kennungen mit demselben Angebot. Gleich heißt: Anbieter, Zugang, Kanal, Sprachurteil und Folgen stimmen überein. Es bleibt der Weg mit
 * eigenem Beleg vor dem abgeleiteten, sonst der erste. Im Datensatz stehen weiter beide.
 */
export function ohneGleicheWege<T extends Weg>(wege: T[], folgen: number | undefined): T[] {
  const schluessel = (s: T): string =>
    [s.platform, s.zugang ?? '', s.kanal?.toLowerCase() ?? '', s.dub, umfang(s, folgen), JSON.stringify(s.teilBereich ?? null)].join('|')
  const bester = new Map<string, T>()
  for (const s of wege) {
    const bisher = bester.get(schluessel(s))
    if (!bisher || (bisher.dubAbgeleitet && !s.dubAbgeleitet)) bester.set(schluessel(s), s)
  }
  return wege.filter((s) => bester.get(schluessel(s)) === s)
}

/**
 * **Jeder Bezugsweg ist eine eigene Angabe** (23.12.2026, Der Junge und das Biest): `gruppiereKaufwege` zieht Wege eines Hosts zusammen, die Pille
 * verlinkt aber nur den ersten, Kanäle und Adressen der übrigen fielen weg. Ein Weg mit Zusatz heißt „Shop (Zusatz)“, einer aus einer Gruppe ohne
 * gemeinsamen Namen wie er selbst („ZDF Select“ stand sonst als „Die Biene Maja & Friends“, beide auf watch.amazon.de); zusammengefasst wird erst je
 * Anbieter in der Sammel-Pille. Nur ganz gleiche Wege (Name und Adresse) stehen einmal. `gebuendelt` merkt die Herkunft aus einer Gruppe: für sie
 * gilt der Kanalabgleich nicht (`wege-sichtbar.ts`), sonst fiele eine Adresse weg, die bisher erreichbar war.
 */
export function einzelneWege<E extends { url: string; label?: string; name?: string }>(gruppen: { shop: string; eintraege: E[] }[]): { shop: string; eintraege: E[]; gebuendelt?: boolean }[] {
  const einzeln = gruppen.flatMap((g) => g.eintraege.map((e) => ({ shop: e.name ?? (e.label ? `${g.shop} (${e.label})` : g.shop), eintraege: [e], gebuendelt: g.eintraege.length > 1 })))
  return [...new Map(einzeln.map((w) => [`${w.shop}|${w.eintraege[0]!.url}`, w])).values()]
}
