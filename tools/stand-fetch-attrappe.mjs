/** Attrappe für `node --import`: ersetzt `fetch`, schreibt die Anfrage nach ATTRAPPE_LOG und antwortet mit ATTRAPPE_STATUS/TEXT/KOPF. */
import { writeFileSync } from 'node:fs'

globalThis.fetch = async (adresse, optionen = {}) => {
  const body = optionen.body ? Buffer.from(optionen.body).toString('utf8') : null
  writeFileSync(process.env.ATTRAPPE_LOG, JSON.stringify({ adresse: String(adresse), methode: optionen.method ?? 'GET', kopf: optionen.headers ?? {}, body }))
  return new Response(process.env.ATTRAPPE_TEXT ?? '', { status: Number(process.env.ATTRAPPE_STATUS ?? 200), headers: JSON.parse(process.env.ATTRAPPE_KOPF ?? '{}') })
}
