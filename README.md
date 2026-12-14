# Pinhead Leaderboard

Static site for https://pinheadleaderboard.github.io/ served from main at the repository root.
Run locally using python3 -m http.server 8080.

The pilot reads public personal bests from https://pinhead-leaderboard-api.onrender.com/api/v1/boards. Supabase Auth handles email registration and sign-in. Only public configuration belongs here. Keep database and player credentials out of the repository. Registration does not enable uploads. Players must pair a cabinet and confirm P1 sharing in the desktop app.

The latest-five feed and mode rankings need the API from 5c72d6e or later. The table search and CSV exports use existing public bests and authenticated personal history. Timestamps shown in the browser use local time. Personal CSV dates use UTC. Table and mode CSVs contain ranks. Personal history includes all games or just the selected variant. Public title mappings in titles.js derive from Tom Collins and contributors' pinball-memory-maps (ODbL 1.0, pinned source linked in the file).

The current site uses API commit 1a04273 for optional player-selected countries, timestamps and mode points. The browser stores only the time display and refresh preferences. Public player exports cover personal bests. Owners can export all games or filter by table. Table exports append independently ranked mode records after the table standings. A blank mode field means no mode was shared for that submission.

Competition pilot uses server commit aba7715 or later. Verify both periods, worldwide and country ranks, no games, and UTC closing dates. Android home screen support uses the web manifest and the existing Pinhead desktop icon. It requires connectivity and is not a native Android package. Test Chrome installation on a physical device before distribution.

## Community update
Use the API from d4e1d41 or later. Friends require a paired profile, an explicit request and acceptance. Friend lists and requests are private to the participants. Achievements describe current public standings and are recalculated on refresh. Named competitions use the exact table, version and rules. Administrators are configured by Supabase Auth user UUID through CompetitionAdmins on Render. Decisions are private and reversible except tournament cancellation. No administrative credentials belong on GitHub Pages.
