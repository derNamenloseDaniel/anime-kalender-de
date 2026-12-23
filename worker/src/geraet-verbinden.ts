import { type Env } from './env.ts'
import { json } from './antwort.ts'
import { geraetCode } from './geraet-code.ts'
import { versuchSchluessel } from './geraet-versuche.ts'
import { PREF_FRIST_TAGE, sichereSchluessel } from './abo-routen.ts'

/** Versuche je Code; bei acht Ziffern bleibt Raten damit aussichtslos. */
const VERSUCHE_JE_CODE = 5
const VERSUCHE_JE_IP = 20
const FENSTER_MINUTEN = 60

/** Zählt in **einer** Anweisung: Parallele Anfragen kämen an Lesen-dann-Schreiben (`imRahmen`) vorbei. */
async function zaehleVersuch(env: Env, key: string): Promise<number> {
  const jetzt = Date.now()
  const zeile = await env.DB.prepare(
    `INSERT INTO rate_limit (key, count, window_start) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN window_start < ?3 THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN window_start < ?3 THEN excluded.window_start ELSE window_start END
     RETURNING count`,
  )
    .bind(key, new Date(jetzt).toISOString(), new Date(jetzt - FENSTER_MINUTEN * 60_000).toISOString())
    .first<{ count: number }>()
  return zeile?.count ?? Number.POSITIVE_INFINITY
}

/**
 * **Verbindet ein Gerät mit dem Abo** — der einzige Weg dafür, auf jedem System derselbe (Daniel, 22.12.2026).
 *
 * Ein Link aus der Mail öffnet den Browser; die App vom Home-Bildschirm des iPhones hat einen eigenen Speicher und blieb unverbunden. Der Code
 * wird dort eingegeben, wo er gelten soll. Jeder Fehlschlag gibt dieselbe Antwort, sonst verriete sie, welche Adresse ein Abo hat.
 */
export async function handleGeraetCode(request: Request, env: Env): Promise<Response> {
  const falsch = (): Response => json(env, { error: 'Der Code stimmt nicht oder ist abgelaufen. Fordere einen neuen an.' }, 400)
  let daten: { email?: unknown; code?: unknown }
  try {
    daten = ((await request.json()) ?? {}) as typeof daten
  } catch {
    return json(env, { error: 'Ungültige Anfrage' }, 400)
  }
  const email = String(daten.email ?? '').trim().toLowerCase()
  const code = String(daten.code ?? '').replace(/\D/g, '')
  const ip = request.headers.get('cf-connecting-ip') ?? 'unbekannt'
  if ((await zaehleVersuch(env, `geraet-code-ip:${ip}`)) > VERSUCHE_JE_IP) return falsch()

  const abo = await env.DB.prepare(
    "SELECT id, pref_token, restore_token, restore_expires FROM subscribers WHERE email = ?1 AND status = 'active'",
  )
    .bind(email)
    .first<{ id: string; pref_token: string | null; restore_token: string | null; restore_expires: string | null }>()
  if (!abo?.restore_token || !abo.restore_expires || Date.parse(abo.restore_expires) < Date.now()) return falsch()
  if ((await zaehleVersuch(env, versuchSchluessel(abo.id))) > VERSUCHE_JE_CODE) return falsch()
  if (code !== (await geraetCode(abo.restore_token))) return falsch()

  /* Einmal gültig: Nur wer den Token noch vorfindet, bekommt den Schlüssel. Der Zugriff aufs Postfach ist belegt, also lebt auch die Frist wieder auf. */
  const eingeloest = await env.DB.prepare(
    'UPDATE subscribers SET restore_token = NULL, restore_expires = NULL, pref_expires = ?1 WHERE id = ?2 AND restore_token = ?3',
  )
    .bind(new Date(Date.now() + PREF_FRIST_TAGE * 86_400_000).toISOString(), abo.id, abo.restore_token)
    .run()
  if (!eingeloest.meta?.changes) return falsch()
  return json(env, { ok: true, token: await sichereSchluessel(env, abo.id, abo.pref_token) })
}
