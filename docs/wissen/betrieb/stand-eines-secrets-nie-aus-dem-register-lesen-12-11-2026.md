## Stand eines Secrets nie aus dem Register lesen (12.11.2026, PR 3602)

Ein Bauer schloss aus `data/zugangs-register.json` „NACHT_MERGER_TOKEN noch nicht angelegt“, das Secret besteht aber seit 01.11. Den Stand mit `gh secret list` oder der API prüfen; das Register wird danach nachgeführt.
