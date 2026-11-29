// Vorlauf jedes Node-Prozesses im Coverage-Lauf von diff-mutanten-coverage.mjs (--require über NODE_OPTIONS): trägt die Prozess-ID ein.
// Ein Prozess, der später keine Coverage-Datei schreibt (Frist, kill), macht den Lauf unsicher.
const ordner = process.env.NODE_V8_COVERAGE
if (ordner) require('node:fs').appendFileSync(require('node:path').join(ordner, 'gestartet.txt'), `${process.pid}\n`)
