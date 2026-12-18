## Routinen-Quellen-Sperre (22.11.2026, Lehre 220)

`.claude/hooks/routine-quellen-sperre.js` (im Dispatcher, Matcher `RemoteTrigger`; Test `routine-quellen-sperre-test.mjs`, Verdrahtung in `tools/dispatch-pretooluse.test.mjs`) weist `RemoteTrigger` `create`/`update` mit `job_config.ccr` ab, wenn `session_context.model` oder `session_context.sources` (mit `git_repository.url`) fehlt: sonst scheitert der Push der Cloud-Sitzung mit 403 und die Arbeit ist verloren. `update` ohne `job_config`, `run`, `list`, `get` bleiben frei. Mutationsprobe 22.11.2026: 10 von 10 rot.
