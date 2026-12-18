# Pinhead Leaderboard · 0.8.7.1

Competitions and tournament management are paused until 0.8.8. Existing trophy history remains visible. OG recipients can use the OG profile picture. The achievement appears only in their own cabinet.
0.8.7.1 uses the existing API. The browser remembers outgoing requests and unread acceptances by handle. Test acceptance with two disposable players. Review submissions independently of moderation privileges.

Static GitHub Pages site. Serve locally with `python3 -m http.server 8080`. The deployed API allows the production Pages origin. Use a disposable database and mocked authentication for local integration tests.

## Deployment

Deploy the matching ASP.NET API first. Existing CompetitionAdmins continue to work. Set CompetitionOwner in the Render service to one trusted Supabase Auth UUID to enable appointments in My Profile → Administration. It can be the same UUID as an existing administrator. Render-managed roles must be removed in Render. New appointments made through Administration take effect without redeployment. The server enforces permissions. Never put administrator credentials, service keys or database secrets here.

The API creates profile fields and the competition results view at startup. Leave pinhead_private outside Supabase's exposed schemas. Account deletion requires the API database role to be able to remove the requesting user's auth.users row. Failure rolls back local changes. Never grant anonymous users access to auth.users. Test with a disposable Supabase user before offering deletion broadly. Remove Render roles before deleting a staff account. Configure the Supabase Auth site URL and redirect allowlist for https://pinheadleaderboard.github.io/ for recovery links. Only the optional stay-signed-in setting persists a refresh token in local storage.

After deployment verify the Windows download and SHA-256 links. The downloads section points to the published Windows 0.8.5 bundle. No desktop or plugin source belongs in this repository.

## Player features

Paired players manage display names, badge avatars, country, friend requests and cabinet names. Hiding a card hides the bio, statistics and trophy cabinet. The handle, shared country, public score history on the leaderboard and achievement badges remain public. Exports are for the logged-in account, use regional dates, and reflect available telemetry.

My Profile → Administration supports scheduling, editing upcoming events, cancellation, exclusion, reinstatement, manual OG awards and exact-handle review. The most recent 100 submissions can be reviewed for a player. Suspension stops cabinet uploads. Invalidation permanently removes one submission and blocks its ID from being replayed. The last 100 staff decisions are available to administrators. Moderation history is retained through account deletion.

Trophies reflect current valid results of ended, named tournaments. Tied first places qualify. Cancellation, score deletion and moderation can change awards. A player's consecutive wins follow the closing order of competitions entered. Rolling weekly and monthly standings do not grant trophies. Table versions are ranked separately but trophies group by table. Comeback and flawless badges need 0.8.5 desktop data with mode sharing enabled. Flawless uses Matrix tilt observations only. Existing trace-free games cannot earn these awards. Scores remain unverified.

Title mappings in titles.js derive from Tom Collins and contributors' pinball-memory-maps (ODbL 1.0, pinned source linked in the file).

## Community update 0.8.6

Deploy the matching API before this site. Check that the authenticated management response includes participantReview and a boolean owner field. The header shows the website version only. The public OG endpoint returns awarded handles only. Previous tournaments, active events and cancellations have distinct views. Edit is limited to upcoming events, and moderation lists eligible submissions by exact variant and server receipt window. Deleting a tournament removes it from all public views and trophy calculations while keeping submissions and the administrator audit record. Test with disposable accounts before publishing.
