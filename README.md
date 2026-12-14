# Pinhead Leaderboard

Static site for https://pinheadleaderboard.github.io/ served from main at the repository root.
Run locally using python3 -m http.server 8080.

Online standings are disabled until a public HTTPS API is configured. Set api in app.js to its origin without a trailing slash and allow this site's origin on GET /api/v1/boards. The endpoint returns public personal bests ordered by table, version, rules and descending score, with player handles and decimal-string scores. Never add private keys or database credentials here.
