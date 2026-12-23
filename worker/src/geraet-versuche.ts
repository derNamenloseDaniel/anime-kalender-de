import { type Env } from './env.ts'

/** Unter diesem Schlüssel zählen die Versuche eines Abos (`rate_limit`). */
export const versuchSchluessel = (id: string): string => `geraet-code:${id}`

/** Ein neuer Code bekommt seine eigenen Versuche. */
export const versucheZuruecksetzen = async (env: Env, id: string): Promise<void> =>
  void (await env.DB.prepare('DELETE FROM rate_limit WHERE key = ?1').bind(versuchSchluessel(id)).run())
