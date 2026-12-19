## Titel ohne Streaming-Weg: `ohne-weg.json` nennt den belegten Grund (18.11.2026)

„Ohne Streaming-Weg“ heißt wie in `tools/streaming-weg-zaehlen.mjs` (`hatStreamingWeg`): kein `streams`-Eintrag und kein `watchLinks`-Eintrag mit `kind: 'stream'`; `shared/ohne-weg.ts` führt dieselbe Aussage fürs Web, ein Test hält beide gleich. Der Bau (`pipeline/bau/13-13-ohne-weg.ts`, Regeln `pipeline/lib/ohne-weg.ts`) schreibt aus den fertigen Dateien `public/data/ohne-weg.json`: Kennung → `{ reason, checkedAt?, ab?, source? }`. Das Panel lädt die Datei erst, wenn ein Titel ohne Weg offen ist (`web/src/components/detail/ohne-weg.tsx`); Start-Chunk gemessen ±0 Byte (index-Chunk 452.436 B vor und nach dem Bau, `node tools/start-budget.mjs` 184,3 KB). Datei 51 KB, gzip 5,5 KB.

Gründe nur mit Beleg, in dieser Reihenfolge; jeder Titel hat genau einen:
