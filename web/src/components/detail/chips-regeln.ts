import type { PlatformId, Release, StreamLink, Title } from '@shared/types.ts'
import { seitenKern } from '@shared/adresse-kern.ts'
import { verlagIstAnbieter } from '@shared/verlag-anbieter.ts'
import { anbieterWegMitJa } from '@shared/kanal-anbieter.ts'

/* `seitenKern` wohnt seit dem 19.12.2026 in `shared/adresse-kern.ts` (Bau und Panel vergleichen gleich); die Importe der Oberfläche bleiben. */
export { seitenKern }

type OhneDe = NonNullable<Title['ausgabenOhneDe']>[number]

/**
 * **Die Ausgabe ohne Deutsch, die ein anderer Chip schon trägt, steht nicht noch einmal da** (Daniel, 14.10.2026, Snowball Earth:
 * durchgestrichenes „Crunchyroll“ neben dem normalen, beide auf dieselbe Serie). Verglichen wird mit jedem Verweis und
 * Bezugsweg des Titels; eine andere Adresse (Digimon, andere Prime-Kennung) bleibt.
 */
export function ausgabenOhneDeSichtbar(title: Pick<Title, 'ausgabenOhneDe' | 'streams' | 'watchLinks'>): OhneDe[] {
  const schon = new Set([...(title.streams ?? []).map((s) => s.url), ...(title.watchLinks ?? []).map((w) => w.url)].map(seitenKern))
  return (title.ausgabenOhneDe ?? []).filter((a) => !schon.has(seitenKern(a.url)))
}

/**
 * Gleich beschriftete Ausgaben sind eine Zeile (Naruto Shippuden, 28.12.2026: fünfmal „Nur OmU · andere Ausgabe“): je Anbieter
 * und Kanal die erste Adresse und die Anzahl.
 */
export function ausgabenJeKanal(title: Parameters<typeof ausgabenOhneDeSichtbar>[0]): { a: OhneDe; zahl: number }[] {
  const je = new Map<string, { a: OhneDe; zahl: number }>()
  for (const a of ausgabenOhneDeSichtbar(title)) {
    const schluessel = `${a.platform}|${a.kanal ?? ''}`
    const da = je.get(schluessel)
    if (da) da.zahl++
    else je.set(schluessel, { a, zahl: 1 })
  }
  return [...je.values()]
}

/**
 * **Der Anbieter-Weg, dessen deutsches Ja ein Prime-Kanal-Termin erbt** (Daniel, 13.10.2026: „Prime Video (Crunchyroll)“ ist so
 * deutsch wie Crunchyroll — der Bau erbt es für Verweise, `kanalErbtVomAnbieter`). Ein Termin hat keinen Verweis, den der Bau erben
 * lassen könnte; ohne Ja des Anbieters, bei einer ausdrücklichen Ausgabe ohne Deutsch über diesen Kanal und bei einem Termin, dessen
 * Quelle nur OmU nennt, bleibt er ohne Urteil.
 */
export function kanalTerminQuelle(release: Pick<Release, 'platform' | 'kanal' | 'sprache'>, title: Pick<Title, 'streams' | 'ausgabenOhneDe'>): StreamLink | undefined {
  if (!release.kanal || release.sprache === 'omu') return undefined
  const kanalNein = (title.ausgabenOhneDe ?? []).some((a) => a.platform === release.platform && a.kanal?.toLowerCase() === release.kanal!.toLowerCase())
  return kanalNein ? undefined : anbieterWegMitJa(release, title.streams ?? [])
}

/**
 * Der früheste belegte Beginn dieses Anbieters aus den Terminen des Titels; ohne belegten Termin `undefined`. Discs zählen nicht,
 * ein abgeleitetes Datum (`estimated`) auch nicht (Snowball Earth trug bei Crunchyroll „seit 20.07.2026“, Deutsch gab es erst im
 * Herbst), und ein Termin, dessen Quelle nur OmU nennt, ist kein Beginn auf Deutsch.
 */
export function seitDatumVon(platform: string, releases: Release[], kanal?: string): string | undefined {
  return releases
    .filter((r) => r.platform === platform && (r.kanal ?? '').toLowerCase() === (kanal ?? '').toLowerCase() && r.releaseType !== 'disc' && !r.schedule?.estimated && r.sprache !== 'omu' && r.sprache !== 'erwartet')
    .map((r) => r.schedule?.firstEpisodeDate)
    .filter((d): d is string => Boolean(d))
    .sort()[0]
}

/**
 * Die Termine, deren Folgen der Weg führt (Berserk: der Weg mit Folgen 14–25 beginnt am 24.12., nicht mit Teil 1 am 01.10.). Ohne
 * belegte Bereiche zählen alle; ein Termin ohne Folgenzahl ist nach oben offen. Beginnt ein Termin hinter der Folgenzahl des Titels,
 * zählt der Anbieter die Reihe durch (Wistoria Staffel 2 ab Folge 13): nicht vergleichbar, er bleibt.
 */
export function termineDerFolgen(bereiche: StreamLink['dubRanges'], releases: Release[], folgen?: number): Release[] {
  if (!bereiche?.length) return releases
  return releases.filter((r) => {
    const von = r.schedule?.firstEpisodeNumber ?? 1
    if (folgen && von > folgen) return true
    const bis = r.schedule?.episodeCount ? von + r.schedule.episodeCount - 1 : Infinity
    return bereiche.some((b) => von <= b.to && bis >= b.from)
  })
}

/**
 * Nennt der Kasten über den Pillen dasselbe Datum für denselben Anbieter schon? „Bei Prime Video im Angebot seit X“ (`angebotSeit`)
 * oder „Auf Deutsch seit X · <Verlag>“ (`deErstausgabe`, der Verlag ist der Anbieter: `verlagIstAnbieter`). Keine Information zweimal.
 */
export function kastenNenntSeit(title: Pick<Title, 'angebotSeit' | 'deErstausgabe'>, platform: string, datum: string): boolean {
  if (title.angebotSeit?.platform === platform && title.angebotSeit.date === datum) return true
  return title.deErstausgabe?.von === datum && verlagIstAnbieter(title.deErstausgabe.publisher, platform as PlatformId)
}

/** Das „seit“ einer Stream-Pille: der belegte Beginn des Anbieters, sofern der Kasten ihn nicht schon nennt. */
export function seitDatumFuerPille(title: Pick<Title, 'angebotSeit' | 'deErstausgabe'>, platform: string, releases: Release[], kanal?: string): string | undefined {
  const datum = seitDatumVon(platform, releases, kanal)
  return datum && !kastenNenntSeit(title, platform, datum) ? datum : undefined
}
