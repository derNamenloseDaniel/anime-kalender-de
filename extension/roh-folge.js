/**
 * **Die Rohfolge im gemeinsamen Format** (Prime, Disney+, ADN; Daniel 20.12.2026: „alles, was der Anbieter zeigt,
 * gehört 1:1 in unseren Bestand — erst roh sammeln, dann umwandeln").
 *
 * Je Folge: Anbieter-Staffel (`staffelNr` = Kennung, `staffelText` = Name), Anbieter-Nummer (`nummer`), `titel`,
 * Ton (`sprachen`), `untertitel` — die Spalten von `prime_folge` heißen schon so, der Worker legt sie ab.
 * Neu ist **je Folge, was gemessen und was angenommen ist**, in `roh.gemessen` (Ton gemessen: ja/nein),
 * `roh.angenommen` (Gegenstück, wie bei Netflix) und `roh.felder` (je Feld).
 *
 * `untertitel: null` heißt „nicht gelesen", `[]` heißt „gelesen, keine". Der Unterschied ist die Lückenliste je Anbieter.
 */
;
(() => {
  const FELDER = ['staffel', 'nummer', 'titel', 'ton', 'untertitel']

  /** Ein Wert zählt als gelesen, wenn er nicht `null`/`undefined` ist; `[]` und `''` sind Antworten. */
  const gelesen = (wert) => wert !== null && wert !== undefined

  /**
   * @param {{
   *   gti?: string|null, asin?: string|null,
   *   nummer?: number|null, titel?: string|null,
   *   staffelNr?: number|null, staffelText?: string|null,
   *   sprachen?: string[]|null, untertitel?: string[]|null,
   *   erschienen?: string|null, dauerSek?: number|null,
   *   vorhanden?: 'ja'|'nein', ton_de?: 'ja'|'nein'|'unbekannt',
   *   roh?: Record<string, unknown>,
   *   gemessen?: Partial<Record<'staffel'|'nummer'|'titel'|'ton'|'untertitel', boolean>>,
   * }} f
   */
  function rohFolge(f) {
    const felder = {}
    for (const name of FELDER) felder[name] = Boolean(f.gemessen?.[name])
    /* Ohne gelesenen Wert gibt es nichts Gemessenes, was immer der Aufrufer behauptet. */
    if (!gelesen(f.nummer)) felder.nummer = false
    if (!gelesen(f.titel)) felder.titel = false
    if (!gelesen(f.staffelNr) && !gelesen(f.staffelText)) felder.staffel = false
    if (!gelesen(f.sprachen)) felder.ton = false
    if (!gelesen(f.untertitel)) felder.untertitel = false
    const gemessen = felder.ton
    const { gemessen: _g, ...rest } = f
    return {
      ...rest,
      nummer: f.nummer ?? null,
      titel: f.titel ?? null,
      staffelNr: Number.isFinite(f.staffelNr) ? f.staffelNr : null,
      staffelText: f.staffelText ?? null,
      sprachen: f.sprachen ?? [],
      untertitel: f.untertitel ?? null,
      roh: { ...(f.roh ?? {}), gemessen, angenommen: !gemessen, felder },
    }
  }

  globalThis.AK_ROH_FOLGE = { rohFolge, FELDER }
})()
