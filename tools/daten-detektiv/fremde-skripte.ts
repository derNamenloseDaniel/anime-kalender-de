/**
 * Fremde Hosts, von denen die Live-Seite ein Skript laden darf (DD-65, `regeln-seite-skripte.ts`). Neuer Host: erst den Abschnitt in
 * `web/src/components/Datenschutz.tsx` schreiben, dann hier eintragen. `nennung` steht wörtlich im Datenschutztext und nennt Anbieter samt Dienst:
 * „Cloudflare“ allein steht dort schon als Hoster und belegte nichts.
 */
export interface FremdesSkript { host: string; nennung: string }

export const FREMDE_SKRIPTE: readonly FremdesSkript[] = [
  { host: 'static.cloudflareinsights.com', nennung: 'Cloudflare Web Analytics' },
]
