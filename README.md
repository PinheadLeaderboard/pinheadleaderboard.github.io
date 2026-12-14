# Pinhead Leaderboard

Static site for https://pinheadleaderboard.github.io/ served from main at the repository root.
Run locally using python3 -m http.server 8080.

The pilot reads public personal bests from https://pinhead-leaderboard-api.onrender.com/api/v1/boards. Supabase Auth handles email registration and sign-in. Only public configuration belongs here. Keep database and player credentials out of the repository. Registration does not enable uploads. Players must pair a cabinet and confirm P1 sharing in the desktop app.
