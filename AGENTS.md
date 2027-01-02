## PinHead website design rules

- Get explicit approval before changing an established design. A content update, bug fix or promotion between environments does not authorize a redesign. Keep changes within the approved scope.
- Reuse existing markup, CSS classes and theme variables. Keep Production and Test branding distinct. Never copy a whole stylesheet between environments.
- For paired panels, follow Live & upcoming (#challenges-rounds). Use one .pair grid with one article per panel in row order. Adjacent panels share equal widths and matching top and bottom edges. Let content set each row's height. Keep the existing gap and responsive breakpoint. Avoid separate stacks, fixed heights and spacer elements.
- Keep headings, padding and related controls aligned. Profile settings uses .settingsGrid.pair with notifications beside browser preferences, profile beside country, then Export scores beside Delete online scores.
- Keep choices, warnings, confirmation, cancellation and feedback inline using the site's controls. Avoid native alert, prompt and confirm dialogs.
- Before publishing UI changes, inspect rendered screenshots against the approved reference at desktop and phone widths. Exercise signed-in and guest states where applicable using representative fixture data. Check long text, expanded controls, keyboard access and horizontal overflow. Measure paired edges and action alignment. A passing build or a column count alone is insufficient.
- Verify equivalent changes separately in each requested environment. Report any unverified states. Never delete real player data for a UI check.
