/**
 * Ohne gültiges Zugangspaket wird gar nicht erst abgerufen.
 *
 * Der Lauf bricht dann ab, statt still auf den US-Katalog auszuweichen: Ein
 * Lauf, der unbemerkt die falsche Region liest, ist schlimmer als keiner — er
 * schreibt Befunde in den Datensatz, die für Deutschland nichts belegen, und
 * niemand sieht es der Datei an.
 */
export class ZugangspaketFehlt extends Error {}

/**
 * Das Zugangspaket, wie `tools/cr-zugang-holen.mjs` es ablegt.
 *
 * `bucket` ist der signierte Pfad (`/DE/M2/-`) — Land, Altersfreigabe, Kanal.
 * Er ist die eigentliche Auskunft über die Region: `land` steht daneben, aber
 * unterschrieben ist der Bucket.
 */
export interface CrZugang {
  land: string
  bucket: string
  policy: string
  signature: string
  key_pair_id: string
  /** ISO-Zeitpunkt in UTC; die Signatur gilt 24 Stunden. */
  gueltig_bis: string
}

/** Das Land aus dem signierten Bucket-Pfad, etwa `DE` aus `/DE/M2/-`. */
export function bucketLand(bucket: string): string | undefined {
  return /^\/([A-Za-z]{2})\//.exec(bucket)?.[1]?.toUpperCase()
}

/**
 * Liest das Zugangspaket aus der Umgebung — oder bricht mit klarer Ansage ab.
 *
 * Geprüft wird auch das Ablaufdatum, und zwar **vor** dem ersten Abruf. Sonst
 * liefe der Lauf in eine Reihe von 403ern, die aussehen wie eine Bot-Sperre und
 * eine abgelaufene Unterschrift sind — dieselbe Auskunft, zwei völlig
 * verschiedene Gegenmaßnahmen.
 */
export function ladeZugang(roh = process.env.CR_ZUGANG): CrZugang {
  const erneuern = 'mit `node tools/cr-zugang-holen.mjs --secret` erneuern (muss in Deutschland laufen).'
  if (!roh?.trim()) {
    throw new ZugangspaketFehlt(`Kein Zugangspaket in CR_ZUGANG — ${erneuern}`)
  }
  let paket: Partial<CrZugang>
  try {
    paket = JSON.parse(roh) as Partial<CrZugang>
  } catch {
    throw new ZugangspaketFehlt(`CR_ZUGANG ist kein JSON — ${erneuern}`)
  }
  const felder = ['land', 'bucket', 'policy', 'signature', 'key_pair_id', 'gueltig_bis'] as const
  const fehlend = felder.filter((f) => !paket[f])
  if (fehlend.length) {
    throw new ZugangspaketFehlt(`CR_ZUGANG unvollständig, es fehlt ${fehlend.join(', ')} — ${erneuern}`)
  }
  const bis = Date.parse(paket.gueltig_bis as string)
  if (!Number.isFinite(bis)) {
    throw new ZugangspaketFehlt(`CR_ZUGANG trägt kein lesbares gueltig_bis („${paket.gueltig_bis}") — ${erneuern}`)
  }
  if (bis <= Date.now()) {
    throw new ZugangspaketFehlt(`Zugangspaket abgelaufen (galt bis ${paket.gueltig_bis}), ${erneuern}`)
  }
  return paket as CrZugang
}

/**
 * Das Zugangspaket beschaffen: erst aus der Umgebung, sonst beim Worker.
 *
 * Ein Paket gilt 24 Stunden. Ein Repo-Secret von Hand nachzulegen hieße, dass
 * jeder Wochenlauf an einem abgelaufenen Paket scheitert, sobald niemand daran
 * denkt — deshalb hält der Worker eines vor.
 *
 * **Wie er zu einem deutschen kommt, ohne dass jemand etwas tut:** Cloudflare
 * führt einen Worker dort aus, wo die eingehende Anfrage ankommt. Daniels
 * Statusanzeige startet mit seinem Rechner und fragt den Worker im
 * Sekundentakt ab; bei jeder dieser Anfragen prüft er, ob sein Paket älter als
 * sechs Stunden ist, und holt sonst ein neues — mit deutscher Sicht, weil die
 * Anfrage aus Deutschland kam. Gemessen am 22.08.2026: von dort aus antwortet
 * er aus London mit `country: DE`, von einem GitHub-Runner aufgerufen aus San
 * Jose mit `US`. Gespeichert wird nur `DE`.
 */
export async function beschaffeZugang(): Promise<CrZugang> {
  // 1. Was in der Umgebung steht, hat Vorrang — es ist das schnellste und
  //    erlaubt, einen Lauf gezielt mit einem bestimmten Paket zu fahren.
  try {
    return ladeZugang()
  } catch (err) {
    if (!(err instanceof ZugangspaketFehlt)) throw err
    const grund = err.message
    const token = process.env.LAUF_TOKEN
    if (!token) throw new ZugangspaketFehlt(`${grund} Und ohne LAUF_TOKEN ist auch der Worker nicht zu fragen.`)

    const worker = process.env.LAUF_WORKER ?? 'https://newsletter.animekalender.workers.dev'
    let antwort: Response
    try {
      antwort = await fetch(`${worker}/cr-zugang`, { headers: { Authorization: `Bearer ${token}` } })
    } catch (netz) {
      throw new ZugangspaketFehlt(`${grund} Der Worker ist nicht erreichbar: ${(netz as Error).message}`)
    }
    if (antwort.status === 410) {
      throw new ZugangspaketFehlt(
        'Das Paket im Worker ist abgelaufen. Es frischt sich auf, sobald Daniels Statusanzeige läuft — ' +
          'sie startet mit seinem Rechner.',
      )
    }
    if (!antwort.ok) {
      throw new ZugangspaketFehlt(`${grund} Der Worker antwortet mit HTTP ${antwort.status}.`)
    }
    const paket = (await antwort.json()) as Record<string, string>
    // Der Worker nennt das Ablaufdatum `gilt_bis`, die Umgebung `gueltig_bis`.
    return ladeZugang(JSON.stringify({ ...paket, gueltig_bis: paket.gilt_bis ?? paket.gueltig_bis }))
  }
}
