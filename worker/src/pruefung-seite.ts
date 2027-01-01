/**
 * **Wurde auf dieser Amazon-Seite je gemeldet?** Antwort von `?seite=<Kennung>`, ohne Zeitgrenze und ohne Inhalte (kein Token nötig).
 *
 * Die Erweiterung fragt das, bevor sie eine Seite „kennen wir nicht“ nennt: `gemeldeteSeiten` zählt nur Meldungen seit dem Prüfstand, und von
 * 259 gemeldeten Seiten standen 12 in keiner unserer Dateien (gemessen 01.01.2027). Ohne diese Antwort lüde die Erweiterung zur Doppelmeldung ein.
 *
 * D1: je Teil eine Indexsuche (`pruefung_seite`, `prime_folge_seite`, `pruefung_folge`), gelesen werden nur die Zeilen dieser einen Seite.
 * Meldungen vor Migration 020 tragen keine Seitenkennung; bei ihnen steht die Seite in `url`.
 */
import { type Env } from './env.ts'

/** ASIN, lange Kennung oder gti, wie die Erweiterung sie aus der Adresse liest. */
const KENNUNG = /^(?:[A-Z0-9]{10,32}|amzn1\.dv\.gti\.[0-9a-f-]{36})$/

export const SEITE_SEKUNDEN = 300

export const SEITE_SQL = `SELECT MAX(am) AS am FROM (
  SELECT gemeldet_am AS am FROM pruefung WHERE seiten_kennung = ?1
  UNION ALL SELECT gemeldet_am FROM prime_folge WHERE seiten_kennung = ?1
  UNION ALL SELECT gemeldet_am FROM pruefung WHERE url IN (?2, ?3))`

/** `{ seite, gemeldet, am }`; `null` für eine Kennung, die keine ist. */
export async function leseSeite(env: Env, kennung: string): Promise<{ seite: string; gemeldet: boolean; am: string | null } | null> {
  if (!KENNUNG.test(kennung)) return null
  const zeile = await env.DB.prepare(SEITE_SQL)
    .bind(kennung, `https://www.amazon.de/dp/${kennung}`, `https://www.amazon.de/gp/video/detail/${kennung}`)
    .first<{ am: string | null }>()
  const am = zeile?.am ?? null
  return { seite: kennung, gemeldet: am !== null, am }
}
