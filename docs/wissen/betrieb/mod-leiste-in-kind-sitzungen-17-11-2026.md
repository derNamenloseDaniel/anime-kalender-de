## Mod-Leiste in Kind-Sitzungen (17.11.2026)
Kind-Sitzungen (Resume, Kompaktieren) starten mit leerem `CLAUDE_CODE_PLUGIN_DIRS`; der SessionStart-Hook `.claude/hooks/mod-leiste-pruefen.js` (Test `mod-leiste-pruefen-test.mjs`) legt dann die Junction `~/.claude/dev-mods/<session_id>/arbeitsliste` an, berührt `plugin.json` und meldet, den Skill `plugin-authoring` zu laden.
