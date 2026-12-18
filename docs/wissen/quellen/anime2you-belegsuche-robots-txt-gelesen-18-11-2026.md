## Anime2You Belegsuche (robots.txt gelesen 18.11.2026)

`https://www.anime2you.de/robots.txt` (HTTP 200, 18.11.2026): `User-agent: *` sperrt nur `/wp-admin/`, `/wp-includes/` und `/media/partner/`; gesperrt sind namentlich DotBot, AhrefsBot, SemrushBot, MJ12bot, BLEXBot. Der Suchpfad `/?s=` und die Schnittstelle `/wp-json/wp/v2/posts` sind erlaubt (Abruf `?search=…&_fields=…` lieferte 200). `tools/anime2you-suche.mjs` nutzt die Schnittstelle mit Pause 1,5 s und generischem User-Agent (Synchro-Belegsuche, [maengel.md](../maengel.md)).
